# FinOps por Schema

Aplicação Oracle APEX para ratear custos de computação e armazenamento por schema no Oracle Autonomous AI Database. Exportação da aplicação 123 (Release 1.0) do Oracle APEX 26.2.1.

## Arquivos

- [finops-schema.sql](finops-schema.sql) para importar pelo App Builder.
- [finops-schema.zip](finops-schema.zip) para instalar pela Galeria de Aplicativos. O ZIP contém a exportação SQL dividida, com o ponto de entrada `f123/install.sql`.
- [apexlang/](apexlang/) contém a exportação APEXlang com o login em Three.js, o tema e os [objetos de suporte](apexlang/supporting-objects/).
- [grants-finops.sql](grants-finops.sql) contém os privilégios de leitura para a coleta no Autonomous.
- [finops-schema.png](finops-schema.png) é o ícone da aplicação.

## Grants necessários

Execute os comandos como `ADMIN` no Autonomous de destino, depois de criar o usuário de banco `FINOPS`.

### Instalação dos objetos de suporte

```sql
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE, CREATE JOB TO FINOPS;
```

O schema também precisa de quota no tablespace de dados para gravar faturas e coletas.

### Leitura do catálogo e do AWR

```sql
grant select on sys.dba_segments      to finops;
grant select on sys.dba_users         to finops;
grant select on sys.dba_hist_snapshot to finops;
grant select on sys.dba_hist_sqlstat  to finops;
```

Conceda estes quatro privilégios diretamente a `FINOPS`, pois o procedimento `FINOPS_COLETAR` usa os privilégios do seu proprietário. `DBA_SEGMENTS` fornece o tamanho dos segmentos, `DBA_USERS` identifica os schemas mantidos pela Oracle e as views `DBA_HIST_*` fornecem os snapshots e a CPU observada dos SQLs. Os mesmos comandos estão no [grants-finops.sql](grants-finops.sql).

## Como restaurar a aplicação

1. Prepare um Oracle Autonomous AI Database Serverless com Oracle AI Database 26ai e APEX 26.2.1 ou posterior. Crie o schema de parsing `FINOPS` com quota no tablespace de dados. Associe esse schema ao workspace de destino.
2. No mesmo Autonomous, conecte-se como `ADMIN` e aplique os [grants necessários](#grants-necessários).
3. No workspace de destino, crie ou habilite a **conta APEX** `FINOPS`. A autorização do app permite esse nome de usuário. Nesse workspace, abra **App Builder → Import** e selecione [finops-schema.sql](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/finops-schema/finops-schema.sql) como **Application, Page or Component Export**, em UTF-8.
4. Selecione `FINOPS` como schema de parsing. Use o ID `123` se estiver livre ou escolha **Auto Assign New Application ID**. Quando o assistente oferecer **Install Supporting Objects**, mantenha a instalação habilitada.
5. Abra o app com a conta APEX `FINOPS`. Na aba **Coletas**, confira a primeira leitura. Em **Custos OCI**, registre os valores do Autonomous para uma competência e consulte a mesma competência no **Painel**.

Para instalar pela galeria, prepare o workspace e o schema do mesmo modo. Depois, selecione **FinOps por Schema** em **App Gallery → Custom Apps**, conforme as [instruções do repositório](../README.md).

### Alternativa via SQLcl

Com SQLcl 26.3 conectado como `FINOPS` e o repositório aberto na pasta `finops-schema`, use o fluxo abaixo. Substitua `FINOPS` no argumento `-workspace` pelo nome do workspace escolhido. Use o ID indicado se estiver livre ou indique outro ID.

```sql
apex validate -input apexlang
exec apex_application_install.set_auto_install_sup_obj(p_auto_install_sup_obj => true)
apex import -input apexlang -workspace FINOPS -schema FINOPS -id 123
```

## Objetos de suporte

O [script de instalação](apexlang/supporting-objects/install-scripts/modelo.sql) cria as tabelas de faturas, armazenamento e CPU, as views de leitura e rateio, o procedimento `FINOPS_COLETAR` e o job `FINOPS_COLETA_JOB`. O job coleta diariamente às **03:05 UTC**. A instalação dispara a primeira coleta. Para coletar novamente, conecte-se como `FINOPS` e execute:

```sql
exec finops_coletar;
commit;
```

O rateio de armazenamento exclui o tablespace `SAMPLESCHEMA`, que contém os dados de exemplo `SH` e `SSB`. O rateio de computação usa a CPU observada dos SQLs capturados no AWR por schema de parsing. Os valores mensais cobrados pela OCI são registrados manualmente na aba **Custos OCI**.

Este backup reúne a definição do app, os arquivos estáticos e o código dos objetos de suporte. Use um backup de dados do banco para migrar faturas e coletas existentes. O [script de desinstalação](apexlang/supporting-objects/deinstall-script.sql) remove o job e as tabelas do FinOps com seus dados.

[Documentação de importação do Oracle APEX 26.2](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html)
