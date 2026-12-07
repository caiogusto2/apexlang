begin
    dbms_scheduler.drop_job('FINOPS_COLETA_JOB');
end;
/
drop view finops_rateio;
drop view finops_armazenamento_app;
drop procedure finops_coletar;
drop table finops_cpu;
drop table finops_armazenamento;
drop table finops_fatura;
