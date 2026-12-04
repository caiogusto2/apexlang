# OpenF1 APEXLANG

Aplicação Oracle APEX para consultar o calendário de Fórmula 1, as estatísticas de corrida e piloto e as condições meteorológicas. Aplicação 118 (Release 1.0), exportada do Oracle APEX 26.2.1.

## Arquivos

- [openf1.sql](openf1.sql) para importar pelo App Builder.
- [openf1.zip](openf1.zip) para instalar pela Galeria de Aplicativos.
- [apexlang/](apexlang/) contém o código-fonte APEXlang, o [script de criação do esquema](apexlang/supporting-objects/install-scripts/dbinstall.sql) e a [carga dos dados de referência](apexlang/supporting-objects/install-scripts/reference-data.sql).
- [aidp/](aidp/) contém os seis notebooks de ingestão para o Oracle AI Data Platform.

## Como restaurar a aplicação

1. Prepare um workspace no Oracle APEX 26.2.1 ou posterior. Use um esquema novo, com espaço para as tabelas e privilégios `CREATE TABLE` e `CREATE VIEW`. O mapa usa Oracle Spatial (`MDSYS.SDO_GEOMETRY` e `SDO_UTIL.TO_GEOJSON`).
2. Baixe o [arquivo SQL](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/openf1/openf1.sql), entre no workspace de destino e abra **App Builder → Import**. Selecione o arquivo como **Application, Page or Component Export**, confirme a codificação UTF-8 e clique em **Next**.
3. Em **Parsing Schema**, selecione o esquema de destino. Use o ID `118` se estiver disponível ou escolha **Auto Assign New Application ID**. Reutilizar um ID já existente no mesmo workspace substitui a aplicação que usa esse ID. Avance e clique em **Import Application**.
4. Clique em **Install Supporting Objects**. O instalador cria oito tabelas e a view `VOLTA_MAIS_RAPIDA` e carrega 28 autódromos e 24 registros de bandeiras. Se você pulou essa etapa, abra **Supporting Objects → Install Supporting Objects** na aplicação. Use um esquema novo para a instalação inicial.
5. Carregue os dados de encontros, sessões, pilotos, posições, clima e voltas com os notebooks do AIDP ou restaure-os de um backup do banco. A carga deve preservar as chaves de encontro, sessão e piloto usadas nos cruzamentos. [Guia de carga diária no AIDP](#carga-diária-no-aidp)
6. Habilite uma conta no workspace para o esquema de autenticação **Oracle APEX Accounts**, clique em **Run Application** e confirme que o calendário exibe as corridas e que uma corrida com dados abre a página **Estatísticas da corrida**.

Com a galeria personalizada configurada, também é possível instalar o OpenF1 em **App Gallery → Custom Apps**. As instruções da galeria estão no [README do repositório](../README.md).

## Objetos de suporte revisados

O script `dbinstall` recria o esquema. Em seguida, `reference-data` executa um `INSERT INTO` por registro de `AUTODROMOS` e `BANDEIRAS`. Os autódromos mantêm os IDs, as chaves de circuito, as geometrias e os textos de história e curiosidades da origem. Ao final, a coluna de identidade volta a ser `GENERATED ALWAYS` e a geração de IDs continua após o maior ID carregado.

Em `BANDEIRAS`, a carga preserva os nomes dos países e as classes CSS. A coluna de imagem `BANDEIRA` fica nula, como na origem. O script exige que os dois catálogos estejam vazios antes da carga.

Para conferir a carga no esquema de destino, execute no SQL Workshop. O resultado esperado é `28` para `AUTODROMOS` e `24` para `BANDEIRAS`.

```sql
SELECT 'AUTODROMOS' AS tabela, COUNT(*) AS registros FROM autodromos
UNION ALL
SELECT 'BANDEIRAS', COUNT(*) FROM bandeiras;
```

[Documentação de importação do Oracle APEX 26.2](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html).

## Carga diária no AIDP

Os notebooks buscam dados da API OpenF1 e atualizam as tabelas usadas pela aplicação. Importe os seis arquivos `.ipynb` no mesmo workspace de uma instância do **Oracle AI Data Platform (AIDP)**. [Notebooks do OpenF1](aidp/) · [Documentação de notebooks](https://docs.oracle.com/en/cloud/paas/ai-data-platform/aidug/notebooks.html)

1. Prepare um cluster Spark com a biblioteca Python `requests` e acesso HTTPS a `api.openf1.org`. Configure no AIDP o catálogo `adb_freetier` com acesso de leitura e gravação ao schema `OPENF1` no Autonomous Database de destino. Se o catálogo ou schema tiver outro nome, ajuste `TARGET_TABLE` nos seis notebooks importados.
2. Abra **Workflow → Jobs → Create Job**, dê ao job o nome `OpenF1_Daily` e defina **Max Concurrent Runs** como `1`. Adicione uma tarefa **Notebook** por arquivo, com origem **Workspace** e o cluster preparado no passo anterior. [Configuração de tarefas](https://docs.oracle.com/en/cloud/paas/ai-data-platform/aidug/configure-tasks.html)
3. Para limitar chamadas simultâneas à API, configure as tarefas em sequência, com cada uma aguardando o sucesso da anterior. Use a ordem `encontros → sessoes → pilotos → clima → posicao → volta`.
4. Antes de ativar a rotina, rode o job sob demanda em um destino de teste e confira os volumes e as mensagens em **Job Runs**. Os notebooks sobrescrevem as tabelas de destino. Revise `ALLOW_PARTIAL_LOAD` em `posicao.ipynb` e `volta.ipynb`, pois ambos permitem sobrescrever a tabela mesmo quando alguns encontros são pulados.
5. Abra **Details → Schedule → Add** e selecione **Calendar → Daily**. Defina o horário e o fuso, por exemplo `06:00` em `America/Sao_Paulo`. Ative a programação depois de validar a primeira execução e confira o horário da próxima carga. [Configuração de agendamentos](https://docs.oracle.com/en/cloud/paas/ai-data-platform/aidug/configure-jobs.html)

| Notebook | Tabela no schema `OPENF1` |
| --- | --- |
| [encontros.ipynb](aidp/encontros.ipynb) | `ENCONTROS` |
| [sessoes.ipynb](aidp/sessoes.ipynb) | `SESSOES` |
| [pilotos.ipynb](aidp/pilotos.ipynb) | `PILOTOS` |
| [clima.ipynb](aidp/clima.ipynb) | `CLIMA_ENCONTROS` |
| [posicao.ipynb](aidp/posicao.ipynb) | `POSICAO_ENCONTROS` |
| [volta.ipynb](aidp/volta.ipynb) | `VOLTA_ENCONTROS` |
