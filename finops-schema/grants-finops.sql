-- Executar como ADMIN no Autonomous de destino.
-- Os grants devem ser diretos para o procedimento FINOPS.FINOPS_COLETAR.
grant select on sys.dba_segments      to finops;
grant select on sys.dba_users         to finops;
grant select on sys.dba_hist_snapshot to finops;
grant select on sys.dba_hist_sqlstat  to finops;
