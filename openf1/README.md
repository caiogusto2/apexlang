# OpenF1 APEXLANG

Aplicação Oracle APEX para consultar o calendário de Fórmula 1, as estatísticas de corrida e piloto e as condições meteorológicas. Aplicação 118 (Release 1.0), exportada do Oracle APEX 26.2.1.

## Arquivos

- [openf1.sql](openf1.sql) para importar pelo App Builder.
- [openf1.zip](openf1.zip) para instalar pela Galeria de Aplicativos.
- [apexlang/](apexlang/) contém o código-fonte APEXlang e o [script revisado dos objetos de suporte](apexlang/supporting-objects/install-scripts/dbinstall.sql).

## Como restaurar a aplicação

1. Prepare um workspace no Oracle APEX 26.2.1 ou posterior. Use um esquema novo, com espaço para as tabelas e privilégios `CREATE TABLE` e `CREATE VIEW`. O mapa usa Oracle Spatial (`MDSYS.SDO_GEOMETRY` e `SDO_UTIL.TO_GEOJSON`).
2. Baixe o [arquivo SQL](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/openf1/openf1.sql), entre no workspace de destino e abra **App Builder → Import**. Selecione o arquivo como **Application, Page or Component Export**, confirme a codificação UTF-8 e clique em **Next**.
3. Em **Parsing Schema**, selecione o esquema de destino. Use o ID `118` se estiver disponível ou escolha **Auto Assign New Application ID**. Reutilizar um ID já existente no mesmo workspace substitui a aplicação que usa esse ID. Avance e clique em **Import Application**.
4. Clique em **Install Supporting Objects**. O instalador cria oito tabelas e a view `VOLTA_MAIS_RAPIDA`. Se você pulou essa etapa, abra **Supporting Objects → Install Supporting Objects** na aplicação. Para um esquema que já contém esses objetos, faça a migração dos dados separadamente. O script é de instalação inicial.
5. Restaure os dados do OpenF1 e os catálogos de autódromos e bandeiras a partir de um backup do banco ou da carga original. O pacote cria as tabelas vazias e não inclui a ingestão. A carga deve preservar as chaves de encontro, sessão e piloto usadas nos cruzamentos.
6. Habilite uma conta no workspace para o esquema de autenticação **Oracle APEX Accounts**, clique em **Run Application** e confirme que o calendário exibe as corridas e que uma corrida com dados abre a página **Estatísticas da corrida**.

Com a galeria personalizada configurada, também é possível instalar o OpenF1 em **App Gallery → Custom Apps**. As instruções da galeria estão no [README do repositório](../README.md).

## Objetos de suporte revisados

O DDL das oito tabelas segue as colunas e os tipos do esquema de origem. Isso inclui `AUTODROMOS.HISTORIA_CURIOSIDADES`, `PILOTOS."headshot_url"` e `VOLTA_ENCONTROS."date_start"` como `TIMESTAMP(6)`. A coluna de identidade de `AUTODROMOS` deixa o Oracle gerar sua própria sequência. A view `VOLTA_MAIS_RAPIDA` associa o piloto ao encontro e à sessão da volta, e é criada sem `FORCE` para que erros apareçam durante a instalação.

[Documentação de importação do Oracle APEX 26.2](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html).
