# WhatsApp SaaS CRM 

Projeto SaaS de atendimento via WhatsApp, rodando em ambiente Node.js isolado com microsserviços.

## Arquitetura
O sistema possui dois componentes independentes:
- **`backend`**: API REST em Node.js gerenciando a regra de negócios (usuários, autenticação, conversas, integrações REST).
- **`whatsapp-service`**: Microsserviço que cria as conexões com o WhatsApp através do `Baileys` de forma descentralizada.

Toda comunicação entre o `backend` e o `whatsapp-service` é orientada a eventos, rodando inteiramente sobre Redis e BullMQ. O Backend também se comunica em real-time com o front através de WebSockets (Socket.io).

## Pré-requisitos
- [Docker](https://docs.docker.com/get-docker/) e [Docker Compose](https://docs.docker.com/compose/install/) instalados na sua máquina.
- Node.js caso queira rodar localmente sem os containers da API.

## Como Rodar (Docker)

1. Renomeie os arquivos de ambiente:
   - Na raiz do projeto: copie `.env.example` para `.env` e ajuste seu `JWT_SECRET`.
   - Na pasta `whatsapp-service`: copie `.env.example` para `.env`.

2. Inicie os containers com o Docker Compose:
   ```bash
   docker compose up -d --build
   ```
   > Esse comando irá subir 4 plataformas: Postgres, Redis, Backend (porta 3000) e o Whatsapp-Service.

## Como rodar as migrations (Banco de Dados)

O database é populado automaticamente ao dar build pelo volume `/docker-entrypoint-initdb.d` do Postgres (que mapeia a pasta `/migrations`).
Ou seja, quando você rodar o docker-compose pela **primeira vez**, se a pasta de dados do banco estiver limpa, o Postgres rodará em ordem os arquivos:
1. `001_create_tenants.sql`
2. `002_create_users.sql`
3. `003_create_numbers.sql`
4. `004_create_conversations.sql`
5. `005_create_messages.sql`

> Caso precise dropar todas as tabelas e rodar de novo, pare os containers, limpe a pasta `./data/postgres` e suba novamente.

## Estrutura do Projeto

```
/
├── backend/                # API REST Principal 
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── config/         # Configurações db/redis
│       ├── controllers/    # Controladores (CRUD)
│       ├── models/         # Abstrações do Postgres (pg)
│       ├── routes/         # Definição de Rotas Express
│       ├── queues/         # Filas (Producer + Event Consumer local)
│       └── sockets/        # Socket.io Real-time para o frontend
│
├── whatsapp-service/       # Microsserviço de WhatsApp Engine
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── providers/      # Lógica de conexão com Baileys / WhatsApp web
│       ├── queues/         # Filas (Consumer / Producer p/ backend)
│       └── events/         # Handlers repassados das filhas nativas
│
├── migrations/             # Arquivos SQL nativos do projeto
└── docker-compose.yml      # Manifesto de Infra
```
