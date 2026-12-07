create or replace package rdw_console authid definer as
    function respond(
        p_action varchar2, p_target varchar2, p_column varchar2,
        p_mask varchar2, p_revision varchar2,
        p_scope varchar2 default null, p_principal varchar2 default null
    ) return clob;
end rdw_console;
/

create or replace package body rdw_console as
    c_email_pattern constant varchar2(100) := '^[^@]+(@[^@]+)$|^.+$';
    c_email_replacement constant varchar2(20) := '***\1';
    c_last4_pattern constant varchar2(100) := '^(.*)([0-9]{4})$|^.+$';
    c_last4_replacement constant varchar2(20) := '****\2';

    function failure(p_message varchar2) return clob is
        l_result json_object_t := json_object_t();
    begin
        l_result.put('ok', false);
        l_result.put('message', p_message);
        return l_result.to_clob;
    end;

    function can_operate return boolean is
    begin
        return instr(':' || apex_util.get_user_roles(apex_application.g_user) || ':', ':ADMIN:') > 0;
    end;

    function can_administer(p_owner varchar2) return boolean is
        l_count number;
    begin
        select count(*) into l_count
          from (
              select 1 from session_privs
               where privilege = 'ADMINISTER REDACTION POLICY'
              union all
              select 1 from user_schema_privs
               where username = sys_context('USERENV','CURRENT_USER') and schema = p_owner
                 and privilege = 'ADMINISTER REDACTION POLICY'
          );
        return l_count > 0;
    end;

    function can_execute_redact return boolean is
    begin
        execute immediate 'declare n binary_integer := sys.dbms_redact.full; begin null; end;';
        return true;
    exception
        when others then
            if sqlcode in (-6550, -942, -1031) then return false; end if;
            raise;
    end;

    function read_policy(p_target rdw_targets%rowtype) return json_object_t is
        l_state clob;
    begin
        execute immediate q'~
            select json_object(
                'name' value p.policy_name,
                'enabled' value p.enable,
                'expression' value p.expression,
                'description' value p.policy_description,
                'columns' value (
                    select coalesce(json_arrayagg(json_object(
                        'name' value c.column_name,
                        'function' value c.function_type,
                        'parameters' value c.function_parameters,
                        'pattern' value c.regexp_pattern,
                        'replacement' value c.regexp_replace_string,
                        'position' value c.regexp_position,
                        'occurrence' value c.regexp_occurrence,
                        'matchParameter' value c.regexp_match_parameter,
                        'description' value c.column_description returning clob
                    ) order by c.column_name returning clob), to_clob('[]'))
                    from sys.redaction_columns c
                   where c.object_owner = p.object_owner and c.object_name = p.object_name
                ) format json returning clob
            )
              from sys.redaction_policies p
             where p.object_owner = :owner and p.object_name = :object_name
        ~' into l_state using p_target.object_owner, p_target.object_name;
        return json_object_t.parse(l_state);
    exception
        when no_data_found then
            return json_object_t();
    end;

    function policy_revision(p_state json_object_t) return varchar2 is
        l_json clob := p_state.to_clob;
        l_offset pls_integer := 1;
        l_parts apex_t_varchar2 := apex_t_varchar2();
    begin
        while l_offset <= dbms_lob.getlength(l_json) loop
            l_parts.extend;
            l_parts(l_parts.count) := dbms_lob.substr(l_json, 4000, l_offset);
            l_offset := l_offset + length(l_parts(l_parts.count));
        end loop;
        return apex_util.get_hash(l_parts, p_salted => false);
    end;

    function inspect_target(p_target rdw_targets%rowtype) return clob is
        l_response json_object_t := json_object_t();
        l_state json_object_t;
        l_columns clob;
        l_history clob;
        l_missing json_array_t := json_array_t();
    begin
        select coalesce(json_arrayagg(json_object(
            'name' value column_name, 'type' value data_type returning clob
        ) order by column_id returning clob), to_clob('[]'))
        into l_columns
        from all_tab_columns
        where owner = p_target.object_owner and table_name = p_target.object_name;

        select coalesce(json_arrayagg(json_object(
            'at' value to_char(changed_at, 'YYYY-MM-DD HH24:MI:SS TZH:TZM'),
            'actor' value actor, 'action' value operation, 'column' value column_name,
            'mask' value mask, 'status' value status, 'detail' value detail,
            'previous' value previous_policy format json,
            'resulting' value resulting_policy format json returning clob
        ) order by change_id desc returning clob), to_clob('[]'))
        into l_history
        from (
            select * from rdw_change_history where target_id = p_target.target_id
            order by change_id desc fetch first 15 rows only
        );

        begin
            l_state := read_policy(p_target);
            l_response.put('policy', l_state);
            l_response.put('revision', policy_revision(l_state));
        exception
            when others then
                if sqlcode not in (-942, -1031) then raise; end if;
                l_missing.append('Read access to the Oracle redaction policy and column catalog');
        end;
        if not can_administer(p_target.object_owner) then
            l_missing.append('ADMINISTER REDACTION POLICY on ' || p_target.object_owner);
        end if;
        if not can_execute_redact then
            l_missing.append('EXECUTE on SYS.DBMS_REDACT');
        end if;

        l_response.put('ok', true);
        l_response.put('operator', can_operate);
        l_response.put('registered', p_target.target_id is not null);
        l_response.put('canCreate', can_operate and l_missing.get_size = 0
            and l_state.get_string('name') is null);
        l_response.put('canApply', p_target.target_id is not null and can_operate and l_missing.get_size = 0);
        l_response.put('missing', l_missing);
        l_response.put('columns', json_array_t.parse(l_columns));
        l_response.put('history', json_array_t.parse(l_history));
        return l_response.to_clob;
    end;

    function journal_start(
        p_target number, p_action varchar2, p_column varchar2, p_mask varchar2, p_before clob
    ) return number is
        pragma autonomous_transaction;
        l_id number;
    begin
        insert into rdw_change_history
            (target_id, actor, operation, column_name, mask, previous_policy, status)
        values (p_target, apex_application.g_user, p_action, p_column, p_mask, p_before, 'PENDING')
        returning change_id into l_id;
        commit;
        return l_id;
    end;

    procedure journal_finish(p_id number, p_status varchar2, p_after clob, p_detail varchar2) is
        pragma autonomous_transaction;
    begin
        update rdw_change_history
           set status = p_status, resulting_policy = p_after, detail = substr(p_detail, 1, 1000)
         where change_id = p_id;
        commit;
    end;

    function preview_mask(p_mask varchar2) return clob is
        l_result json_object_t := json_object_t();
        l_input varchar2(80);
        l_output varchar2(80);
    begin
        case p_mask
            when 'EMAIL' then
                l_input := 'avery@example.test';
                l_output := regexp_replace(l_input, c_email_pattern, c_email_replacement);
            when 'LAST4' then
                l_input := '4155550189';
                l_output := regexp_replace(l_input, c_last4_pattern, c_last4_replacement);
            when 'FULL' then
                l_input := 'Example value';
                l_output := 'Full redaction (Oracle type default)';
            when 'NONE' then
                l_input := 'Example value';
                l_output := l_input;
            else return failure('Select a supported mask.');
        end case;
        l_result.put('ok', true);
        l_result.put('input', l_input);
        l_result.put('output', l_output);
        return l_result.to_clob;
    end;

    procedure register_for_creation(p_target in out rdw_targets%rowtype) is
        pragma autonomous_transaction;
    begin
        select 'RDW_' || substr(rawtohex(standard_hash(p_target.object_name, 'SHA256')), 1, 26)
        into p_target.policy_name
        from dual;

        begin
            insert into rdw_targets (object_owner, object_name, policy_name)
            values (p_target.object_owner, p_target.object_name, p_target.policy_name)
            returning target_id into p_target.target_id;
        exception
            when dup_val_on_index then
                select * into p_target from rdw_targets
                 where object_owner = p_target.object_owner and object_name = p_target.object_name;
        end;
        commit;
    exception
        when others then
            rollback;
            raise;
    end;

    function change_policy(
        p_target rdw_targets%rowtype, p_action varchar2, p_column varchar2,
        p_mask varchar2, p_expected varchar2,
        p_scope varchar2 default null, p_principal varchar2 default null
    ) return clob is
        l_target rdw_targets%rowtype := p_target;
        l_expression varchar2(4000) := '1=1';
        l_principal varchar2(32767) := trim(p_principal);
        l_before json_object_t;
        l_after json_object_t;
        l_result json_object_t := json_object_t();
        l_columns json_array_t;
        l_column json_object_t;
        l_name varchar2(128);
        l_type varchar2(128);
        l_pattern varchar2(100);
        l_replacement varchar2(20);
        l_api varchar2(30);
        l_change_id number;
        l_executed boolean := false;
        l_already_in_policy boolean := false;
    begin
        if not can_operate then return failure('Only workspace administrators can change policies.'); end if;
        if not can_administer(l_target.object_owner) or not can_execute_redact then
            return failure('The database connection lacks the privileges to apply redaction.');
        end if;
        l_before := read_policy(l_target);
        if p_expected is null or p_expected <> policy_revision(l_before) then
            return failure('The database policy changed. Reload the object and review it before applying.');
        end if;
        l_name := l_before.get_string('name');
        if p_action = 'create' then
            if l_name is not null then return failure('This object already has an Oracle policy. Reload it before editing.'); end if;
            if p_scope in ('DB_USER', 'APEX_USER') then
                if l_principal is null or not regexp_like(l_principal, '^[[:alnum:]_.@$#-]{1,128}$', 'c') then
                    return failure('Enter an exact user name of up to 128 characters.');
                end if;
                l_expression := case p_scope
                    when 'DB_USER' then 'SYS_CONTEXT(''USERENV'',''SESSION_USER'') = ' ||
                        dbms_assert.enquote_literal(upper(l_principal))
                    when 'APEX_USER' then 'V(''APP_USER'') = ' || dbms_assert.enquote_literal(l_principal)
                end;
            elsif coalesce(p_scope, 'ALL') <> 'ALL' then
                return failure('Select a supported session condition.');
            end if;
        end if;
        if p_action in ('apply', 'create') then
            select data_type into l_type
            from all_tab_cols
            where hidden_column = 'NO' and owner = l_target.object_owner and table_name = l_target.object_name
              and column_name = p_column and virtual_column = 'NO';
            if p_mask is null or p_mask not in ('FULL','EMAIL','LAST4') then
                return failure('Select a supported mask.');
            end if;
            if l_type not in ('VARCHAR2','CHAR','NVARCHAR2','NCHAR','NUMBER','DATE',
                'TIMESTAMP','BINARY_FLOAT','BINARY_DOUBLE') then
                return failure('This editor does not support the selected column datatype.');
            end if;
            if p_mask in ('EMAIL','LAST4') and l_type not in ('VARCHAR2','CHAR','NVARCHAR2','NCHAR') then
                return failure('Email and last-four masks require a character column.');
            end if;

            if p_mask = 'EMAIL' then
                l_pattern := c_email_pattern;
                l_replacement := c_email_replacement;
            elsif p_mask = 'LAST4' then
                l_pattern := c_last4_pattern;
                l_replacement := c_last4_replacement;
            end if;
        elsif l_name is null then
            return failure('This object has no policy to change.');
        end if;

        if l_name is not null and p_action in ('apply', 'remove') then
            l_columns := l_before.get_array('columns');
            for i in 0 .. l_columns.get_size - 1 loop
                l_column := treat(l_columns.get(i) as json_object_t);
                if l_column.get_string('name') = p_column then
                    l_already_in_policy := true;
                    exit;
                end if;
            end loop;
        end if;
        if p_action = 'remove' and not l_already_in_policy then
            return failure('The selected column has no mask to remove.');
        end if;

        if l_target.target_id is null then register_for_creation(l_target); end if;
        l_change_id := journal_start(l_target.target_id, p_action, p_column, p_mask, l_before.to_clob);
        if p_action in ('enable', 'disable', 'delete') then
            l_api := case p_action
                when 'enable' then 'enable_policy'
                when 'disable' then 'disable_policy'
                when 'delete' then 'drop_policy'
            end;
            execute immediate 'begin sys.dbms_redact.' || l_api ||
                '(object_schema => :owner, object_name => :object_name, policy_name => :policy); end;'
                using l_target.object_owner, l_target.object_name, l_name;
        elsif p_action = 'remove' then
            execute immediate q'[
                begin sys.dbms_redact.alter_policy(
                    object_schema => :owner, object_name => :object_name, policy_name => :policy,
                    column_name => :col, action => sys.dbms_redact.drop_column
                ); end;
            ]' using l_target.object_owner, l_target.object_name, l_name, p_column;
        elsif l_name is null and p_mask = 'FULL' then
            execute immediate q'[
                begin sys.dbms_redact.add_policy(
                    object_schema => :owner, object_name => :object_name, policy_name => :policy,
                    column_name => :col, expression => :condition, function_type => sys.dbms_redact.full
                ); end;
            ]' using l_target.object_owner, l_target.object_name, l_target.policy_name, p_column, l_expression;
        elsif l_name is null then
            execute immediate q'[
                begin sys.dbms_redact.add_policy(
                    object_schema => :owner, object_name => :object_name, policy_name => :policy,
                    column_name => :col, expression => :condition, function_type => sys.dbms_redact.regexp,
                    regexp_pattern => :pattern, regexp_replace_string => :replacement
                ); end;
            ]' using l_target.object_owner, l_target.object_name, l_target.policy_name, p_column,
                l_expression, l_pattern, l_replacement;
        elsif p_mask = 'FULL' then
            execute immediate q'[
                begin sys.dbms_redact.alter_policy(
                    object_schema => :owner, object_name => :object_name, policy_name => :policy,
                    column_name => :col,
                    action => case when :existing = 1 then sys.dbms_redact.modify_column else sys.dbms_redact.add_column end,
                    function_type => sys.dbms_redact.full
                ); end;
            ]' using l_target.object_owner, l_target.object_name, l_name, p_column,
                case when l_already_in_policy then 1 else 0 end;
        else
            execute immediate q'[
                begin sys.dbms_redact.alter_policy(
                    object_schema => :owner, object_name => :object_name, policy_name => :policy,
                    column_name => :col,
                    action => case when :existing = 1 then sys.dbms_redact.modify_column else sys.dbms_redact.add_column end,
                    function_type => sys.dbms_redact.regexp,
                    regexp_pattern => :pattern, regexp_replace_string => :replacement
                ); end;
            ]' using l_target.object_owner, l_target.object_name, l_name, p_column,
                case when l_already_in_policy then 1 else 0 end, l_pattern, l_replacement;
        end if;
        l_executed := true;
        l_after := read_policy(l_target);
        if p_action = 'delete' and l_after.get_string('name') is not null then
            raise_application_error(-20001, 'An Oracle policy still exists for the selected object.');
        end if;
        journal_finish(l_change_id, 'APPLIED', l_after.to_clob, null);
        l_result.put('ok', true);
        l_result.put('message', case p_action when 'create' then 'Policy created and verified in Oracle.'
            when 'remove' then 'Column mask removed and verified in Oracle.'
            when 'delete' then 'Policy deleted and verified in Oracle.'
            else 'Policy updated and read back from Oracle.' end);
        return l_result.to_clob;
    exception
        when others then
            if l_change_id is not null then
                journal_finish(l_change_id, case when l_executed then 'UNVERIFIED' else 'FAILED' end, null, sqlerrm);
            end if;
            if sqlcode = 100 and l_change_id is null then return failure('The selected column is unavailable.'); end if;
            return failure(case when l_executed then 'Oracle accepted the change. Readback failed. Reload before retrying. '
                else 'Oracle did not complete the change. ' end || sqlerrm);
    end;

    function list_targets(p_schema varchar2) return clob is
        l_response clob;
    begin
        select json_object(
            'ok' value 'true' format json,
            'targets' value coalesce(json_arrayagg(json_object(
                'id' value target_key, 'owner' value object_owner, 'name' value object_name
                returning clob
            ) order by object_owner, registered desc, object_name returning clob), to_clob('[]')) format json returning clob
        ) into l_response
        from (
            select to_char(target_id) target_key, object_owner, object_name, 1 registered
            from rdw_targets
            union all
            select 'name:' || o.object_name, o.owner, o.object_name, 0
            from all_objects o
            where o.owner = p_schema and o.object_type in ('TABLE', 'VIEW')
              and o.generated = 'N' and o.subobject_name is null
              and o.object_name not like 'BIN$%'
              and o.object_name not in ('RDW_TARGETS', 'RDW_CHANGE_HISTORY')
              and not exists (
                select 1 from rdw_targets t
                where t.object_owner = o.owner and t.object_name = o.object_name
              )
        );
        return l_response;
    end;

    function respond(
        p_action varchar2, p_target varchar2, p_column varchar2,
        p_mask varchar2, p_revision varchar2,
        p_scope varchar2 default null, p_principal varchar2 default null
    ) return clob is
        l_target rdw_targets%rowtype;
        l_schema constant varchar2(128) := sys_context('USERENV', 'CURRENT_USER');
    begin
        if not apex_authentication.is_authenticated then return failure('Sign in to continue.'); end if;
        if p_action = 'catalog' then return list_targets(l_schema); end if;
        if p_action = 'preview' then return preview_mask(p_mask); end if;
        if substr(p_target, 1, 5) = 'name:' then
            if p_action not in ('inspect', 'create') or p_action is null then
                return failure('This object must be registered before its policy can be changed.');
            end if;
            select owner, object_name into l_target.object_owner, l_target.object_name
              from all_objects
             where owner = l_schema and object_name = substr(p_target, 6)
               and object_type in ('TABLE', 'VIEW') and generated = 'N' and subobject_name is null
               and object_name not like 'BIN$%'
               and object_name not in ('RDW_TARGETS', 'RDW_CHANGE_HISTORY');
            if p_action = 'inspect' then return inspect_target(l_target); end if;
            return change_policy(l_target, p_action, p_column, p_mask, p_revision, p_scope, p_principal);
        end if;
        if p_target is null or not regexp_like(p_target, '^[0-9]{1,20}$') then
            return failure('Select an object from the catalog.');
        end if;
        select * into l_target from rdw_targets where target_id = to_number(p_target);
        case p_action
            when 'inspect' then return inspect_target(l_target);
            when 'create' then return change_policy(l_target, p_action, p_column, p_mask, p_revision, p_scope, p_principal);
            when 'apply' then return change_policy(l_target, p_action, p_column, p_mask, p_revision);
            when 'remove' then return change_policy(l_target, p_action, p_column, 'NONE', p_revision);
            when 'enable' then return change_policy(l_target, p_action, null, null, p_revision);
            when 'disable' then return change_policy(l_target, p_action, null, null, p_revision);
            when 'delete' then return change_policy(l_target, p_action, null, null, p_revision);
            else return failure('Unknown action.');
        end case;
    exception
        when no_data_found then return failure('The object is outside the approved catalog.');
        when others then return failure('Oracle returned an error. ' || sqlerrm);
    end;
end rdw_console;
/
