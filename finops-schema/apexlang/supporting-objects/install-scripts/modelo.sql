create table if not exists finops_fatura (
    mes date primary key check (mes = trunc(mes, 'MM')),
    moeda varchar2(3) not null check (regexp_like(moeda, '^[A-Z]{3}$', 'c')),
    computacao number(18,2) not null check (computacao >= 0),
    armazenamento number(18,2) not null check (armazenamento >= 0),
    outros number(18,2) default 0 not null check (outros >= 0),
    atualizado_em timestamp with time zone default systimestamp not null,
    atualizado_por varchar2(255) not null
);

create table if not exists finops_armazenamento (
    dia date not null check (dia = trunc(dia)),
    escopo varchar2(8) not null check (escopo in ('LOCAL', 'BANCO')),
    categoria varchar2(12) not null check (categoria in ('SCHEMA', 'ORACLE')),
    schema_name varchar2(128) not null,
    bytes_alocados number not null check (bytes_alocados >= 0),
    coletado_em timestamp with time zone default systimestamp not null,
    primary key (dia, escopo, categoria, schema_name)
);

declare
    l_column_count number;
begin
    select count(*) into l_column_count
      from user_tab_columns
     where table_name = 'FINOPS_ARMAZENAMENTO'
       and column_name = 'SEM_DADOS_EXEMPLO';
    if l_column_count = 0 then
        execute immediate q'[
            alter table finops_armazenamento add (
                sem_dados_exemplo char(1) default 'N' not null
                    check (sem_dados_exemplo in ('S', 'N'))
            )
        ]';
    end if;
end;
/

create or replace view finops_armazenamento_app as
select dia, escopo, categoria, schema_name, bytes_alocados, coletado_em
  from finops_armazenamento
 where escopo = 'LOCAL' or sem_dados_exemplo = 'S';

create table if not exists finops_cpu (
    inicio_utc date not null,
    fim_utc date not null,
    dbid number not null,
    instance_number number not null,
    snap_id number not null,
    categoria varchar2(12) not null check (categoria in ('SCHEMA', 'ORACLE')),
    schema_name varchar2(128) not null,
    cpu_us number not null check (cpu_us > 0),
    check (fim_utc > inicio_utc),
    primary key (dbid, instance_number, snap_id, categoria, schema_name)
);

create index if not exists finops_cpu_periodo_ix on finops_cpu (inicio_utc, fim_utc);

create or replace procedure finops_coletar authid definer as
    l_dia date := trunc(cast(sys_extract_utc(systimestamp) as date));
    e_view_indisponivel exception;
    e_sem_privilegio exception;
    pragma exception_init(e_view_indisponivel, -942);
    pragma exception_init(e_sem_privilegio, -1031);
begin
    merge /*+ disable_parallel_dml */ into finops_armazenamento destino
    using (
        select l_dia dia,
               nvl(sum(bytes), 0) bytes_alocados
          from user_segments
    ) origem
    on (destino.dia = origem.dia and destino.escopo = 'LOCAL'
        and destino.categoria = 'SCHEMA' and destino.schema_name = 'FINOPS')
    when matched then update
        set destino.bytes_alocados = origem.bytes_alocados, destino.coletado_em = systimestamp
    when not matched then insert (dia, escopo, categoria, schema_name, bytes_alocados)
        values (origem.dia, 'LOCAL', 'SCHEMA', 'FINOPS', origem.bytes_alocados);

    -- O MERGE local mantém a linha do dia bloqueada até o fim da transação.
    savepoint antes_estoque;
    begin
        delete /*+ disable_parallel_dml */ from finops_armazenamento where dia = l_dia and escopo = 'BANCO';
        execute immediate q'[
            insert /*+ disable_parallel_dml */ into finops_armazenamento (
                dia, escopo, categoria, schema_name, bytes_alocados, sem_dados_exemplo
            )
            select :dia, 'BANCO',
                   case when u.oracle_maintained = 'N' then 'SCHEMA' else 'ORACLE' end,
                   case when u.oracle_maintained = 'N' then s.owner else 'Oracle / compartilhado' end,
                   sum(s.bytes), 'S'
              from sys.dba_segments s
              left join sys.dba_users u on u.username = s.owner
             where s.tablespace_name <> 'SAMPLESCHEMA'
             group by case when u.oracle_maintained = 'N' then 'SCHEMA' else 'ORACLE' end,
                      case when u.oracle_maintained = 'N' then s.owner else 'Oracle / compartilhado' end
        ]' using l_dia;
    exception
        when e_view_indisponivel or e_sem_privilegio then
            rollback to antes_estoque;
    end;

    begin
        execute immediate q'[
            insert /*+ disable_parallel_dml */ into finops_cpu (
                inicio_utc, fim_utc, dbid, instance_number, snap_id, categoria, schema_name, cpu_us
            )
            with snapshots as (
                select dbid, instance_number, snap_id,
                       cast(sys_extract_utc(begin_interval_time_tz) as date) inicio_utc,
                       cast(sys_extract_utc(end_interval_time_tz) as date) fim_utc
                  from sys.dba_hist_snapshot s
                 where s.end_interval_time_tz >= systimestamp - interval '30' day
                   and s.snap_flag in (0, 1)
                   and not exists (
                       select 1 from finops_cpu c
                        where c.dbid = s.dbid and c.instance_number = s.instance_number and c.snap_id = s.snap_id
                   )
            )
            select s.inicio_utc, s.fim_utc, s.dbid, s.instance_number, s.snap_id,
                   case when u.oracle_maintained = 'N' then 'SCHEMA' else 'ORACLE' end,
                   case when u.oracle_maintained = 'N' then u.username else 'Oracle / compartilhado' end,
                   sum(greatest(st.cpu_time_delta, 0))
              from snapshots s
              join sys.dba_hist_sqlstat st
                on st.dbid = s.dbid and st.instance_number = s.instance_number and st.snap_id = s.snap_id
              left join sys.dba_users u on u.username = st.parsing_schema_name
             where s.fim_utc > s.inicio_utc
             group by s.inicio_utc, s.fim_utc, s.dbid, s.instance_number, s.snap_id,
                      case when u.oracle_maintained = 'N' then 'SCHEMA' else 'ORACLE' end,
                      case when u.oracle_maintained = 'N' then u.username else 'Oracle / compartilhado' end
            having sum(greatest(st.cpu_time_delta, 0)) > 0
        ]';
    exception
        when e_view_indisponivel or e_sem_privilegio then
            null;
    end;
end;
/

create or replace view finops_rateio as
with estoque as (
    select trunc(dia, 'MM') mes, categoria, schema_name, sum(bytes_alocados) bytes_dia
      from finops_armazenamento_app
     where escopo = 'BANCO'
     group by trunc(dia, 'MM'), categoria, schema_name
), dias as (
    select trunc(dia, 'MM') mes, count(distinct dia) dias_coletados
      from finops_armazenamento_app
     where escopo = 'BANCO'
     group by trunc(dia, 'MM')
), cpu as (
    select trunc(inicio_utc, 'MM') mes, categoria, schema_name, sum(cpu_us) cpu_us
      from finops_cpu
     where fim_utc <= add_months(trunc(inicio_utc, 'MM'), 1)
     group by trunc(inicio_utc, 'MM'), categoria, schema_name
), atribuicao as (
    select coalesce(e.mes, c.mes) mes,
           coalesce(e.categoria, c.categoria) categoria,
           coalesce(e.schema_name, c.schema_name) schema_name,
           e.bytes_dia, c.cpu_us
      from estoque e
      full outer join cpu c
        on c.mes = e.mes and c.categoria = e.categoria and c.schema_name = e.schema_name
), pesos as (
    select a.*,
           bytes_dia / nullif(sum(bytes_dia) over (partition by mes), 0) peso_armazenamento,
           cpu_us / nullif(sum(cpu_us) over (partition by mes), 0) peso_cpu
      from atribuicao a
), distribuicao as (
    select p.*,
           sum(peso_armazenamento) over (
               partition by mes order by categoria, schema_name rows unbounded preceding
           ) acumulado_armazenamento,
           sum(peso_cpu) over (
               partition by mes order by categoria, schema_name rows unbounded preceding
           ) acumulado_cpu
      from pesos p
)
select p.mes, p.categoria, p.schema_name,
       p.bytes_dia / d.dias_coletados / power(1024, 3) gib_medio,
       p.cpu_us / 3600000000 cpu_horas,
       p.peso_armazenamento * 100 pct_armazenamento, p.peso_cpu * 100 pct_cpu,
       f.moeda,
       round(f.armazenamento * nvl(p.acumulado_armazenamento, 0), 2) -
           round(f.armazenamento * (nvl(p.acumulado_armazenamento, 0) - nvl(p.peso_armazenamento, 0)), 2)
           custo_armazenamento,
       round(f.computacao * nvl(p.acumulado_cpu, 0), 2) -
           round(f.computacao * (nvl(p.acumulado_cpu, 0) - nvl(p.peso_cpu, 0)), 2)
           custo_computacao,
       case when f.mes is not null then 0 end custo_outros
  from distribuicao p
  left join dias d on d.mes = p.mes
  left join finops_fatura f on f.mes = p.mes
union all
select f.mes, 'SALDO', 'Custo não atribuído',
       null, null, null, null, f.moeda,
       case when not exists (select 1 from pesos p where p.mes = f.mes and p.peso_armazenamento > 0)
            then f.armazenamento else 0 end,
       case when not exists (select 1 from pesos p where p.mes = f.mes and p.peso_cpu > 0)
            then f.computacao else 0 end,
       f.outros
  from finops_fatura f;
    
declare
    l_job_count number;
begin
    finops_coletar;
    commit;
    select count(*) into l_job_count
      from user_scheduler_jobs
     where job_name = 'FINOPS_COLETA_JOB';
    if l_job_count = 0 then
        dbms_scheduler.create_job(
            job_name        => 'FINOPS_COLETA_JOB',
            job_type        => 'STORED_PROCEDURE',
            job_action      => 'FINOPS_COLETAR',
            start_date      => systimestamp at time zone 'UTC',
            repeat_interval => 'FREQ=DAILY;BYHOUR=3;BYMINUTE=5;BYSECOND=0',
            enabled         => true,
            comments        => 'Coleta diária de armazenamento e CPU para o FinOps'
        );
    end if;
end;
/
