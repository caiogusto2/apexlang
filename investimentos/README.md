# Controle Investimentos

Aplicação Oracle APEX para registrar investimentos em CDBs, acompanhar vencimentos e documentos, consultar bancos e grupos acionários e simular rendimentos.

## Arquivos da aplicação

- [invest.sql](invest.sql) — exportação SQL completa da aplicação 117 (Release 1.0), gerada no Oracle APEX 26.2.1.
- [invest.zip](invest.zip) — exportação SQL em arquivos separados para a Galeria de Aplicativos.
- [invest.png](invest.png) — ícone da aplicação.

## Configuração após a importação

1. Use o Oracle APEX 26.2.1 ou uma versão posterior. Instale os objetos de suporte durante a importação. O esquema precisa dos privilégios `CREATE TABLE`, `CREATE SEQUENCE`, `CREATE PROCEDURE`, `CREATE VIEW` e `CREATE JOB`.
2. Configure os usuários e as permissões para o esquema de autenticação Oracle APEX Accounts.
3. Para atualizar os indicadores de mercado, configure o acesso HTTPS do esquema a `investidor10.com.br`.
4. Para usar o resumo mensal, configure o envio de e-mail do Oracle APEX e substitua os endereços `example.invalid` no pacote `CI_RESUMO_MENSAL` e na restrição `CI_RESUMO_DEST_V2_CK`. Os novos agendamentos são criados desativados. Habilite os que desejar após configurar o ambiente.

A exportação inclui a estrutura do banco e o catálogo de referência de bancos. Restaure separadamente os registros de investimentos, os documentos e o histórico de notificações.
