# Data Redaction Workbench

Aplicação Oracle APEX para criar e administrar políticas de Oracle Data Redaction em tabelas e views. A aplicação permite escolher as sessões afetadas, pré-visualizar máscaras com dados sintéticos, remover a máscara de uma coluna, habilitar ou desabilitar a política e excluí-la. O histórico registra as alterações feitas pela aplicação. Aplicação 106 (Release 1.0), exportada do Oracle APEX 26.2.1.

## Arquivos

- [data-redaction-workbench.sql](data-redaction-workbench.sql) para importar no App Builder.
- [data-redaction-workbench.zip](data-redaction-workbench.zip) para instalar pela Galeria de Aplicativos.
- [apexlang/](apexlang/) contém o código-fonte, os recursos da interface e os [scripts de instalação](apexlang/supporting-objects/install-scripts/).

## Instalação

1. Prepare um workspace no Oracle APEX 26.2.1 ou posterior, em Oracle AI Database 26ai com Oracle Data Redaction disponível. Associe um schema de parsing com os privilégios `CREATE TABLE` e `CREATE PROCEDURE` e quota para criar as tabelas de suporte.
2. Um administrador de banco deve conceder diretamente ao schema de parsing os privilégios abaixo. Substitua `RDW_APP` pelo nome do schema de destino. As permissões de catálogo são usadas para consultar o estado da política e das máscaras após cada alteração.

   ```sql
   GRANT EXECUTE ON SYS.DBMS_REDACT TO RDW_APP;
   GRANT READ ON SYS.REDACTION_POLICIES TO RDW_APP;
   GRANT READ ON SYS.REDACTION_COLUMNS TO RDW_APP;
   GRANT ADMINISTER REDACTION POLICY ON SCHEMA RDW_APP TO RDW_APP;
   ```

3. Em **App Builder → Import**, importe o [arquivo SQL](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/data-redaction-workbench/data-redaction-workbench.sql) como **Application, Page or Component Export**, com codificação UTF-8. Selecione o schema de parsing e use o ID 106 se estiver livre ou escolha **Auto Assign New Application ID**.
4. Na primeira instalação no schema, escolha **Install Supporting Objects**. Em um schema que já contém as tabelas do Workbench, preserve os registros existentes e atualize o pacote com [redaction-api.sql](apexlang/supporting-objects/install-scripts/redaction-api.sql).
5. Entre com uma conta administradora do workspace. No **Object explorer**, selecione `RDW_DEMO_CONTACTS`. Use **Preview mask** para conferir o exemplo sintético. Para testar a aplicação da máscara, selecione **Create policy**, escolha a coluna e as sessões afetadas, revise e confirme. Consulte a tabela em uma sessão abrangida pela condição, com acesso de leitura e sem `EXEMPT REDACTION POLICY`.

Também é possível instalar pela **App Gallery → Custom Apps**, conforme o [README do repositório](../README.md).

## Objetos de suporte

O instalador cria `RDW_CONSOLE`, `RDW_TARGETS`, `RDW_CHANGE_HISTORY` e `RDW_DEMO_CONTACTS`. A tabela de demonstração contém um registro sintético. O backup inclui a aplicação e os scripts de instalação. Contas, grants, políticas ativas, registros do catálogo e histórico do ambiente de origem devem ser migrados separadamente quando necessário.

[Importação de aplicações Oracle APEX](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html) · [Privilégios de Oracle Data Redaction](https://docs.oracle.com/en/database/oracle/oracle-database/26/dbred/privileges-managing-oracle-data-redaction-policies.html)
