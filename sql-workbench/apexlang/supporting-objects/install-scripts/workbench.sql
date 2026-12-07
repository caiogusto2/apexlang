create or replace package sd_workbench authid definer as
    function allowed return boolean;
    function respond(
        p_action varchar2, p_name varchar2, p_type varchar2, p_owner varchar2 default null
    ) return clob;
end sd_workbench;
/

create or replace package body sd_workbench as
    c_row_limit constant pls_integer := 100;
    c_column_limit constant pls_integer := 40;
    c_cell_limit constant pls_integer := 500;

    cursor browsable_objects(
        p_schema varchar2, p_owner varchar2, p_name varchar2, p_type varchar2, p_exact_name varchar2
    ) is
        select o.object_name, o.object_type, o.status
          from all_objects o
         where o.owner = p_owner
           and o.generated = 'N'
           and o.subobject_name is null
           and (p_type is null or o.object_type = p_type)
           and (p_name is null or instr(upper(o.object_name), upper(p_name)) > 0)
           and (p_exact_name is null or o.object_name = p_exact_name)
           and (
               (o.owner = p_schema and o.object_type in (
                   'TABLE','VIEW','MATERIALIZED VIEW','INDEX','SEQUENCE',
                   'PACKAGE','PROCEDURE','FUNCTION','TRIGGER','TYPE','SYNONYM'
               )) or
               (o.owner <> p_schema and o.object_type in ('TABLE','VIEW','MATERIALIZED VIEW')
                and (
                    exists (
                        select 1 from all_tab_privs g
                         where g.grantee = p_schema
                           and g.table_schema = o.owner
                           and g.table_name = o.object_name
                           and g.type in ('TABLE','VIEW','MATERIALIZED VIEW')
                           and g.privilege in ('SELECT','READ')
                    ) or exists (
                        select 1 from user_schema_privs g
                         where g.username = p_schema and g.schema = o.owner
                           and g.privilege in ('SELECT ANY TABLE','READ ANY TABLE')
                    )
                )
                and (o.object_type <> 'TABLE' or not exists (
                    select 1 from all_mviews m
                     where m.owner = o.owner and m.mview_name = o.object_name
                )))
           )
         order by o.object_type, o.object_name
         fetch first 1001 rows only;

    function allowed return boolean is
    begin
        return apex_authentication.is_authenticated
            and instr(':' || apex_util.get_user_roles(apex_application.g_user) || ':', ':ADMIN:') > 0;
    end allowed;

    function problem(p_message varchar2) return clob is
        l_response json_object_t := json_object_t();
    begin
        l_response.put('ok', false);
        l_response.put('message', p_message);
        return l_response.to_clob;
    end problem;

    function run_query(p_statement varchar2) return clob is
        pragma autonomous_transaction;
        l_sql varchar2(32767) := regexp_replace(p_statement, '(^[[:space:]]+|[[:space:]]+$)');
        l_cursor integer;
        l_count integer;
        l_columns dbms_sql.desc_tab3;
        l_run integer;
        l_headers json_array_t := json_array_t();
        l_rows json_array_t := json_array_t();
        l_row json_array_t;
        l_response json_object_t := json_object_t();
        l_text varchar2(32767);
        l_number number;
        l_date date;
        l_timestamp timestamp;
        l_timestamp_tz timestamp with time zone;
        l_timestamp_local timestamp with local time zone;
        l_clob clob;
        l_blob blob;
        l_raw raw(32767);
        l_truncated boolean := false;
        l_start timestamp with time zone := systimestamp;
        l_elapsed interval day to second;
    begin
        l_sql := regexp_replace(l_sql, ';[[:space:]]*$');
        if l_sql is null or length(l_sql) > 8000
           or not regexp_like(l_sql, '^(select|with)([^[:alnum:]_$#]|$)', 'i')
           or (regexp_like(l_sql, '^with([^[:alnum:]_$#]|$)', 'i')
               and regexp_like(l_sql, '(^|[^[:alnum:]_$#])(function|procedure)([^[:alnum:]_$#]|$)', 'i')) then
            return problem('Enter a SELECT or a SQL-only WITH query of up to 8,000 characters.');
        end if;

        set transaction read only;
        l_cursor := dbms_sql.open_cursor(security_level => 2);
        dbms_sql.parse(l_cursor, l_sql, dbms_sql.native);
        dbms_sql.describe_columns3(l_cursor, l_count, l_columns);

        if l_count < 1 or l_count > c_column_limit then
            raise_application_error(-20001, 'Select between 1 and 40 columns.');
        end if;

        for i in 1 .. l_count loop
            l_headers.append(l_columns(i).col_name);
            case l_columns(i).col_type
                when 1 then dbms_sql.define_column(l_cursor, i, l_text, 32767);
                when 96 then dbms_sql.define_column(l_cursor, i, l_text, 32767);
                when 2 then dbms_sql.define_column(l_cursor, i, l_number);
                when 12 then dbms_sql.define_column(l_cursor, i, l_date);
                when 180 then dbms_sql.define_column(l_cursor, i, l_timestamp);
                when 181 then dbms_sql.define_column(l_cursor, i, l_timestamp_tz);
                when 231 then dbms_sql.define_column(l_cursor, i, l_timestamp_local);
                when 112 then dbms_sql.define_column(l_cursor, i, l_clob);
                when 113 then dbms_sql.define_column(l_cursor, i, l_blob);
                when 23 then dbms_sql.define_column_raw(l_cursor, i, l_raw, 32767);
                else raise_application_error(-20002,
                    'Cast unsupported column "' || l_columns(i).col_name || '" to VARCHAR2 before running the query.');
            end case;
        end loop;

        l_run := dbms_sql.execute(l_cursor);
        while dbms_sql.fetch_rows(l_cursor) > 0 loop
            if l_rows.get_size = c_row_limit then
                l_truncated := true;
                exit;
            end if;
            l_row := json_array_t();
            for i in 1 .. l_count loop
                case l_columns(i).col_type
                    when 2 then
                        dbms_sql.column_value(l_cursor, i, l_number);
                        l_text := to_char(l_number, 'TM9', 'NLS_NUMERIC_CHARACTERS=''.,''');
                    when 12 then
                        dbms_sql.column_value(l_cursor, i, l_date);
                        l_text := to_char(l_date, 'YYYY-MM-DD HH24:MI:SS');
                    when 180 then
                        dbms_sql.column_value(l_cursor, i, l_timestamp);
                        l_text := to_char(l_timestamp, 'YYYY-MM-DD HH24:MI:SS.FF6');
                    when 181 then
                        dbms_sql.column_value(l_cursor, i, l_timestamp_tz);
                        l_text := to_char(l_timestamp_tz, 'YYYY-MM-DD HH24:MI:SS.FF6 TZH:TZM');
                    when 231 then
                        dbms_sql.column_value(l_cursor, i, l_timestamp_local);
                        l_text := to_char(l_timestamp_local, 'YYYY-MM-DD HH24:MI:SS.FF6');
                    when 112 then
                        dbms_sql.column_value(l_cursor, i, l_clob);
                        l_text := dbms_lob.substr(l_clob, c_cell_limit + 1, 1);
                    when 113 then
                        dbms_sql.column_value(l_cursor, i, l_blob);
                        l_text := case when l_blob is not null then '[BLOB: ' || dbms_lob.getlength(l_blob) || ' bytes]' end;
                    when 23 then
                        dbms_sql.column_value_raw(l_cursor, i, l_raw);
                        l_text := case when utl_raw.length(l_raw) > (c_cell_limit / 2) + 1
                            then rawtohex(utl_raw.substr(l_raw, 1, (c_cell_limit / 2) + 1))
                            else rawtohex(l_raw) end;
                    else
                        dbms_sql.column_value(l_cursor, i, l_text);
                end case;
                if l_text is null then
                    l_row.append_null;
                else
                    l_row.append(case when length(l_text) > c_cell_limit
                        then substr(l_text, 1, c_cell_limit) || '…' else l_text end);
                end if;
            end loop;
            l_rows.append(l_row);
        end loop;

        dbms_sql.close_cursor(l_cursor);
        rollback;
        l_elapsed := systimestamp - l_start;
        l_response.put('ok', true);
        l_response.put('columns', l_headers);
        l_response.put('rows', l_rows);
        l_response.put('limited', l_truncated);
        l_response.put('milliseconds', round(1000 * (extract(day from l_elapsed) * 86400 +
            extract(hour from l_elapsed) * 3600 + extract(minute from l_elapsed) * 60 + extract(second from l_elapsed))));
        return l_response.to_clob;
    exception
        when others then
            if l_cursor is not null and dbms_sql.is_open(l_cursor) then
                dbms_sql.close_cursor(l_cursor);
            end if;
            rollback;
            return problem(sqlerrm);
    end run_query;

    function list_objects(
        p_schema varchar2, p_owner varchar2, p_name varchar2, p_type varchar2
    ) return clob is
        l_owner varchar2(128) := p_schema;
        l_schemas json_array_t := json_array_t();
        l_objects json_array_t := json_array_t();
        l_response json_object_t := json_object_t();
        l_item json_object_t;
        l_limited boolean := false;
    begin
        l_schemas.append(p_schema);
        for entry in (
            select table_schema as owner from all_tab_privs
             where grantee = p_schema and table_schema <> p_schema
               and type in ('TABLE','VIEW','MATERIALIZED VIEW')
               and privilege in ('SELECT','READ')
            union
            select schema from user_schema_privs
             where username = p_schema and schema <> p_schema
               and privilege in ('SELECT ANY TABLE','READ ANY TABLE')
            order by 1
        ) loop
            l_schemas.append(entry.owner);
            if entry.owner = p_owner then
                l_owner := entry.owner;
            end if;
        end loop;

        for entry in browsable_objects(p_schema, l_owner, p_name, p_type, null) loop
            if l_objects.get_size = 1000 then
                l_limited := true;
                exit;
            end if;
            l_item := json_object_t();
            l_item.put('owner', l_owner);
            l_item.put('name', entry.object_name);
            l_item.put('type', entry.object_type);
            l_item.put('status', entry.status);
            l_objects.append(l_item);
        end loop;

        l_response.put('ok', true);
        l_response.put('schema', p_schema);
        l_response.put('schemas', l_schemas);
        l_response.put('owner', l_owner);
        l_response.put('objects', l_objects);
        l_response.put('limited', l_limited);
        return l_response.to_clob;
    end list_objects;

    function inspect_object(
        p_schema varchar2, p_owner varchar2, p_name varchar2, p_type varchar2
    ) return clob is
        l_item browsable_objects%rowtype;
        l_response clob;
        l_ddl clob;
    begin
        if p_name is null or p_type is null then
            return problem('Select an object to inspect.');
        end if;

        open browsable_objects(p_schema, p_owner, null, p_type, p_name);
        fetch browsable_objects into l_item;
        if browsable_objects%notfound then
            close browsable_objects;
            return problem('The object is no longer available in this schema.');
        end if;
        close browsable_objects;

        if p_owner = p_schema then
            l_ddl := dbms_metadata.get_ddl(replace(l_item.object_type, ' ', '_'), p_name, p_owner);
        end if;

        select json_object(
            'ok' value 'true' format json,
            'ddl' value l_ddl,
            'columns' value coalesce(json_arrayagg(json_object(
                'name' value column_name,
                'type' value data_type,
                'length' value data_length,
                'nullable' value nullable
                returning clob
            ) order by column_id returning clob), to_clob('[]')) format json returning clob
        ) into l_response
          from all_tab_columns
         where owner = p_owner and table_name = p_name
           and l_item.object_type in ('TABLE','VIEW','MATERIALIZED VIEW');
        return l_response;
    exception
        when others then
            if browsable_objects%isopen then
                close browsable_objects;
            end if;
            raise;
    end inspect_object;

    function respond(
        p_action varchar2, p_name varchar2, p_type varchar2, p_owner varchar2 default null
    ) return clob is
        l_schema constant varchar2(128) := sys_context('USERENV', 'CURRENT_USER');
    begin
        if not allowed then
            return problem('Workspace administrator access is required.');
        end if;

        case p_action
            when 'run' then return run_query(p_name);
            when 'objects' then return list_objects(l_schema, p_owner, p_name, p_type);
            when 'inspect' then return inspect_object(l_schema, coalesce(p_owner, l_schema), p_name, p_type);
            else return problem('Unknown workbench action.');
        end case;
    exception
        when others then return problem(sqlerrm);
    end respond;
end sd_workbench;
/
