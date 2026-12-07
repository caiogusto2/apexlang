# SQL Workbench

Aplicação Oracle APEX para explorar objetos de múltiplos schemas Oracle, inspecionar colunas e executar consultas de leitura. Aplicação 105 (Release 1.0), exportada do Oracle APEX 26.2.1.

## Arquivos

- [sql-workbench.sql](sql-workbench.sql) para importar pelo App Builder.
- [sql-workbench.zip](sql-workbench.zip) para instalar pela Galeria de Aplicativos.
- [apexlang/](apexlang/) contém o código-fonte APEXlang, os recursos da interface e os [objetos de suporte](apexlang/supporting-objects/).

## Como restaurar a aplicação

1. Prepare um workspace no Oracle APEX 26.2.1 ou posterior, em Oracle AI Database 26ai. O schema de parsing precisa do privilégio `CREATE PROCEDURE` para instalar o pacote PL/SQL.
2. Baixe o [arquivo SQL](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/sql-workbench/sql-workbench.sql) e abra **App Builder → Import** no workspace de destino. Importe como **Application, Page or Component Export** com codificação UTF-8.
3. Selecione o schema de parsing. Use o ID `105` se estiver disponível ou escolha **Auto Assign New Application ID**. Reutilizar um ID já existente substitui a aplicação instalada com esse ID.
4. Após importar, clique em **Install Supporting Objects**. O instalador cria a especificação e o corpo do pacote [`SD_WORKBENCH`](apexlang/supporting-objects/install-scripts/workbench.sql) no schema de parsing.
5. Execute a aplicação e entre com uma conta administradora do workspace de destino. Abra **Object explorer** e execute a consulta de exemplo para verificar o acesso.

Também é possível instalar a aplicação em **App Gallery → Custom Apps**, conforme o [README do repositório](../README.md).

## Objetos de suporte e acesso aos dados

O pacote `SD_WORKBENCH` atende a busca de objetos, a consulta de colunas e DDL e a execução das consultas da worksheet. O script de desinstalação remove o pacote. O backup contém a definição da aplicação e o código de instalação. As contas, os grants e os dados dos schemas pertencem ao ambiente de destino.

O **Object explorer** lista o schema de parsing e os schemas que concederam a ele acesso direto de leitura. Os grants podem ser por objeto (`READ` ou `SELECT`) ou por schema (`READ ANY TABLE` ou `SELECT ANY TABLE`). Para objetos externos, o explorador exibe as colunas e permite a prévia dos dados. O DDL está disponível para os objetos do próprio schema.

[Documentação de importação do Oracle APEX 26.2](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html)
