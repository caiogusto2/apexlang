# Controle Investimentos

Aplicação Oracle APEX para registrar investimentos em CDBs, acompanhar vencimentos e documentos, consultar bancos e grupos acionários e simular rendimentos.

## Arquivos da aplicação

- [invest.sql](invest.sql) — exportação SQL completa da aplicação 117 (Release 1.0), gerada no Oracle APEX 26.2.1.
- [invest.zip](invest.zip) — exportação SQL em arquivos separados para a Galeria de Aplicativos.
- [invest.png](invest.png) — ícone da aplicação.

## Como restaurar a aplicação

### Pré-requisitos

Use o Oracle APEX 26.2.1 ou posterior e um workspace de destino com acesso ao esquema da aplicação. O esquema precisa dos privilégios `CREATE TABLE`, `CREATE SEQUENCE`, `CREATE PROCEDURE`, `CREATE VIEW` e `CREATE JOB` para instalar os objetos de suporte.

### Importação no App Builder

1. Baixe [invest.sql](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/investimentos/invest.sql) e entre no workspace de destino.
2. Abra **App Builder → Import**, selecione o arquivo `invest.sql` como **Application, Page or Component Export**, confirme a codificação UTF-8 e clique em **Next**.
3. Em **Parsing Schema**, selecione o esquema de destino. Escolha **Run and Build Application** se quiser editar a aplicação após a importação. Use o ID `117` se estiver disponível ou escolha **Auto Assign New Application ID**. Reutilizar um ID que já existe no mesmo workspace substitui a aplicação existente.
4. Avance e clique em **Import Application**. Quando solicitado, clique em **Install Supporting Objects** para instalar as tabelas, funções, pacotes, o catálogo de bancos e os agendamentos. Se você pular essa etapa, poderá executá-la depois em **Supporting Objects → Install Supporting Objects**.
5. Crie ou habilite uma conta de usuário no workspace para a autenticação **Oracle APEX Accounts**. Clique em **Run Application**, entre com essa conta e confira se a **Visão geral** e a página **Simular rendimento** abrem.

Se a galeria personalizada já estiver configurada, também é possível instalar **Controle Investimentos** em **App Gallery → Custom Apps**. A configuração da galeria está no [README do repositório](../README.md).

### Depois da importação

- Para recuperar os registros de investimentos, os PDFs e o histórico de notificações, restaure esses dados de um backup separado do banco.
- Para atualizar os indicadores de mercado, configure o acesso HTTPS do esquema a `investidor10.com.br`.
- Para usar o resumo mensal, configure o envio de e-mail no Oracle APEX e substitua os endereços `example.invalid` no pacote `CI_RESUMO_MENSAL` e na restrição `CI_RESUMO_DEST_V2_CK`. Os novos agendamentos são criados desativados. Habilite os desejados após concluir a configuração.

Referência do Oracle APEX 26.2: [Importing Export Files](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html).
