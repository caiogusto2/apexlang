# Assistente AIDP

Interface de chat Oracle APEX para um agente do Oracle AI Data Platform (AIDP). Aplicação `104` (Release 1.0), exportada do Oracle APEX `26.1.6`.

## Arquivos

- [assistente-aidp.sql](assistente-aidp.sql) para importar pelo App Builder.
- [assistente-aidp.zip](assistente-aidp.zip) para instalar pela Galeria de Aplicativos.
- [apexlang/](apexlang/) contém o código-fonte APEXlang e os arquivos estáticos.

## Como restaurar a aplicação

1. No workspace de destino, em uma instância Oracle APEX 26.1.6 ou posterior, abra **App Builder → Import** e carregue o [arquivo SQL](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/assistente-aidp/assistente-aidp.sql) com codificação UTF-8. Se a galeria personalizada já estiver configurada, use **App Gallery → Custom Apps → Assistente AIDP**. [Documentação de importação](https://docs.oracle.com/en/database/oracle/apex/26.1/htmdb/importing-export-files.html)
2. Selecione o **Parsing Schema**. Use o ID `104` se estiver disponível ou selecione **Auto Assign New Application ID**. Conclua a importação.
3. Em **Workspace Utilities → Web Credentials**, crie uma credencial do tipo **OCI Native Authentication** com o ID estático `AIDP_AGENT_OCI`. Restrinja **Valid for URLs** ao endpoint do seu agente. A identidade OCI da credencial precisa de permissão para invocar esse agente. [Configuração de Web Credentials](https://docs.oracle.com/en/database/oracle/apex/26.1/htmdb/creating-web-credentials.html)
4. Em **Shared Components → Application Settings**, preencha `AIDP_AGENT_ENDPOINT` com a URL HTTPS completa de chat do agente implantado. Se escolher outro ID para a credencial, informe-o em `AIDP_CREDENTIAL_STATIC_ID`. O ambiente APEX precisa conseguir acessar o host por HTTPS.
5. Acesse o aplicativo com uma conta autorizada do workspace (**Oracle APEX Accounts**), inicie uma conversa e envie uma mensagem de teste.

## Dependências

A página usa APIs e views nativas do APEX, incluindo `APEX_COLLECTIONS` para o estado da conversa e `APEX_WORKSPACE_CREDENTIALS` para localizar a credencial. A importação dispensa scripts de **Supporting Objects** e objetos de schema próprios, como tabelas, views ou pacotes. O endpoint e a autenticação OCI são configurados no ambiente de destino.
