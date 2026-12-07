# Caiu no Golpe

Aplicação Oracle APEX para consultar vínculos financeiros e sociais por CPF. A página **Avaliação de usuários** reúne o grafo da pessoa consultada, transações, cadastro e publicações. **Cruzamento de bases** compara vínculos de vários CPFs. Aplicação 122 (Release 1.0), exportada do Oracle APEX 26.2.1.

## Arquivos

- [caiu-no-golpe.sql](caiu-no-golpe.sql) para importar pelo App Builder.
- [caiu-no-golpe.zip](caiu-no-golpe.zip) para instalar pela Galeria de Aplicativos. O ZIP também contém o export dividido, com `f122/install.sql` como ponto de entrada.
- [apexlang/](apexlang/) com o código-fonte APEXlang, os recursos da interface e o [script de instalação dos objetos de suporte](apexlang/supporting-objects/install-scripts/install-demo.sql).

## Como restaurar a aplicação

1. Prepare um workspace no Oracle APEX 26.2.1 ou posterior, com Oracle AI Database 26ai. Associe um schema de parsing dedicado e vazio, com os privilégios `CREATE TABLE`, `CREATE VIEW`, `CREATE PROCEDURE` e `CREATE PROPERTY GRAPH` e cota de armazenamento para as tabelas.
2. Baixe o [arquivo SQL](https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/caiu-no-golpe/caiu-no-golpe.sql). No workspace de destino, abra **App Builder → Import** e use o tipo **Application, Page or Component Export** com codificação UTF-8.
3. Selecione o schema de parsing. Use o ID `122` se estiver disponível ou escolha **Auto Assign New Application ID**. A importação sobre um ID já existente substitui a aplicação instalada com esse ID.
4. Depois de importar, execute **Install Supporting Objects**. O [dbinstall.sql](apexlang/supporting-objects/install-scripts/dbinstall.sql) instala as tabelas, os grafos SQL `BANK_GRAPH` e `OGB_SOCIAL_GRAPH` e os demais objetos de banco do script atual. Em seguida, o [install-demo.sql](apexlang/supporting-objects/install-scripts/install-demo.sql) carrega os registros fictícios. Faça essa etapa uma vez por schema.
5. Execute a aplicação. Em **Avaliação de usuários**, selecione **Exemplo Ana** para conferir transações e vínculos sociais. Na aba **Publicações**, clique nas contagens de visualizações, comentários e curtidas. Depois, abra **Cruzamento de bases** e carregue o exemplo para conferir os vínculos entre os CPFs fictícios.

Também é possível instalar a aplicação em **App Gallery → Custom Apps**, conforme o [README do repositório](../README.md).

## Objetos de suporte e dados da demonstração

O `dbinstall.sql` do repositório mantém o DDL atual, com os grafos criados no schema escolhido na importação. Os blocos de credencial, carga do Object Storage e criação da função RAG ficam comentados no export público, com parâmetros no lugar de credenciais e URLs pré-autenticadas. Para ativar esse fluxo em uma instalação privada, configure a sua credencial e os seus arquivos, carregue o modelo `DOC_MODEL` antes de criar a função RAG e execute a carga em um schema sem registros da demonstração.

O instalador inclui quatro perfis fictícios conectados por transferências, seguidores e interações com publicações. Os CPFs usados nesses exemplos têm dígitos verificadores inválidos. Esta edição é destinada à demonstração com os dados fornecidos pelo instalador, em um schema dedicado.

[Documentação de importação do Oracle APEX 26.2](https://docs.oracle.com/en/database/oracle/apex/26.2/htmdb/importing-export-files.html)
