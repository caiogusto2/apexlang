create table rdw_demo_contacts (
    contact_id number primary key,
    display_name varchar2(100) not null,
    email varchar2(254),
    phone varchar2(32)
);

insert into rdw_demo_contacts values (1, 'Demo Contact', 'avery@example.test', '4155550189');

create table rdw_targets (
    target_id number generated always as identity primary key,
    object_owner varchar2(128) not null,
    object_name varchar2(128) not null,
    policy_name varchar2(128) not null,
    constraint rdw_targets_object_uk unique (object_owner, object_name)
);

insert into rdw_targets (object_owner, object_name, policy_name)
values (sys_context('USERENV','CURRENT_SCHEMA'), 'RDW_DEMO_CONTACTS', 'RDW_DEMO_CONTACTS_MASK');

create table rdw_change_history (
    change_id number generated always as identity primary key,
    target_id number not null references rdw_targets(target_id),
    changed_at timestamp with time zone default systimestamp not null,
    actor varchar2(255) not null,
    operation varchar2(20) not null,
    column_name varchar2(128),
    mask varchar2(12),
    status varchar2(20) not null,
    previous_policy clob,
    resulting_policy clob,
    detail varchar2(1000)
);

commit;
