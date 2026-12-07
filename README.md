
## **Procedimento de Instalação**

As demonstrações desse repositório foram todas feiras em autonomous database em OCI, porém podem ser facilmente adaptadas para ambientes rodando instalações Oracle APEX fora de bancos de dados autonomous

### 1. Criar um Banco de Dados Autonomous
Crie e configure um banco de dados autonomous no oracle cloud infrastructure (OCI) na **versão 23ai** (região de GRU por exemplo).

### 2. Criar Usuário `demo` e Conceder Permissões

O **FinOps por Schema** e o **Caiu no Golpe** usam schemas dedicados. Siga os [passos do FinOps](finops-schema/#como-restaurar-a-aplicação) ou os [passos do Caiu no Golpe](caiu-no-golpe/#como-restaurar-a-aplicação).
Conecte-se ao **SQL Developer Web** e execute os comandos abaixo:

```sql
CREATE USER demo IDENTIFIED BY "<sua_senha>";
GRANT dwrole TO demo;
GRANT unlimited tablespace TO demo;
GRANT READ, WRITE ON DIRECTORY data_pump_dir TO demo;
GRANT EXECUTE ON DBMS_CLOUD TO demo;
GRANT CREATE PROPERTY GRAPH TO demo;
GRANT EXECUTE ON DBMS_LOCK TO DEMO;
GRANT EXECUTE ON DBMS_CLOUD_AI TO DEMO;

BEGIN
  DBMS_NETWORK_ACL_ADMIN.APPEND_HOST_ACE(
    host => '*',
    ace => xs$ace_type(privilege_list => xs$name_list('connect'),
                       principal_name => 'DEMO',
                       principal_type => xs_acl.ptype_db));
END;
/ 

```

### 3. Configurar a Instância APEX
* Conecte-se ao oracle APEX no workspace internal e crie um workspace utilizando o schema demo configurado anteriormente.
* Configure a instância APEX para acessar o arquivo manifest.json no seguinte link (caminho - manage instance > instance settings > Application Gallery > colocar a url abaixo da url já existente):
```
https://raw.githubusercontent.com/caiogusto2/apexlang/refs/heads/main/manifest.json
```
* Habilitar upload de arquivos em páginas públicas: no workspace internal ir em manage instance > security > Allow Public File Upload = YES

### 4. Deploy da Aplicação
* Acesse a Galeria de Aplicativos em "Custom Apps".
* Realize o deploy da aplicação desejada e visite os links dos repositórios abaixo para mais informações

---

# Controle Investimentos

#### _App: Controle Investimentos_

**Descrição:** Aplicação desenvolvida para controle de investimentos em CDBs.

**Autor:** Caio Oliveira

**Oracle APEX:** Exportação da versão 26.2.1, aplicação 117 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](investimentos/)

# OpenF1 APEXLANG

**Descrição:** Calendário de Fórmula 1 e estatísticas por corrida e piloto com dados OpenF1.

**Autor:** Caio Oliveira

**Oracle APEX:** Exportação da versão 26.2.1, aplicação 118 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](openf1/)

# Assistente AIDP

**Descrição:** Interface de chat Oracle APEX para um agente do Oracle AI Data Platform.

**Oracle APEX:** Exportação da versão 26.1.6, aplicação 104 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](assistente-aidp/)

# SQL Workbench

**Descrição:** Explorador de objetos de múltiplos schemas Oracle e worksheet para consultas de leitura.

**Autor:** Caio Oliveira

**Oracle APEX:** Exportação da versão 26.2.1, aplicação 105 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](sql-workbench/)

# Data Redaction Workbench

**Descrição:** Administração de políticas Oracle Data Redaction para tabelas e views, com prévia de máscaras e histórico de alterações.

**Autor:** Caio Oliveira

**Oracle APEX:** Exportação da versão 26.2.1, aplicação 106 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](data-redaction-workbench/)

# FinOps por Schema

**Descrição:** Rateio mensal de computação e armazenamento por schema no Oracle Autonomous AI Database.

**Autor:** Caio Oliveira

**Oracle APEX:** Exportação da versão 26.2.1, aplicação 123 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](finops-schema/)

# Caiu no Golpe

**Descrição:** Consulta e cruzamento de vínculos financeiros e sociais por CPF com grafos Oracle.

**Autor:** Caio Oliveira

**Oracle APEX:** Exportação da versão 26.2.1, aplicação 122 (Release 1.0).

**Link:** [Arquivos e instruções de restauração](caiu-no-golpe/)
