# Cine.Pass

Plataforma web para criação de sessões de cinema, gerenciamento de assentos e compra/validação de ingressos. O projeto foi desenvolvido como um MVP full stack, com áreas diferentes para clientes, organizadores e portaria.

| Modo claro | Modo escuro |
| --- | --- |
| ![Catálogo no modo claro, com letreiro azul sobre creme e fileira 3D de cartazes](docs/img/catalogo-claro.webp) | ![Catálogo no modo escuro, com letreiro prateado sobre preto e fileira 3D de cartazes](docs/img/catalogo-escuro.webp) |

## Índice

- [Visão geral](#visão-geral)
- [Demo](#demo)
- [Stack](#stack)
- [Funcionalidades implementadas](#funcionalidades-implementadas)
- [Pré-requisitos](#pré-requisitos)
- [Configuração](#configuração)
- [Executando com Docker Compose](#executando-com-docker-compose)
- [Usuários de demonstração](#usuários-de-demonstração)
- [Executando localmente](#executando-localmente)
- [Scripts do frontend](#scripts-do-frontend)
- [Rotas principais da API](#rotas-principais-da-api)
- [Fluxo de compra](#fluxo-de-compra)
- [Organização do projeto](#organização-do-projeto)
- [Boas práticas demonstradas](#boas-práticas-demonstradas)
- [Estado do MVP](#estado-do-mvp)
- [O que pretendo adicionar no futuro](#o-que-pretendo-adicionar-no-futuro)
- [Desenvolvimento, CI e publicação](#desenvolvimento-ci-e-publicação)
- [Licença](#licença)

O visual, os temas e as animações estão em [docs/frontend.md](docs/frontend.md).

## Visão geral

O Cine.Pass permite que:

- clientes consultem sessões disponíveis;
- clientes escolham um ou mais assentos e confirmem a compra;
- clientes visualizem seus ingressos e QR Codes;
- organizadores consultem filmes em cartaz do TMDB;
- organizadores criem, editem e cancelem sessões;
- organizadores acompanhem seus eventos;
- organizadores e contas de portaria validem ingressos pela câmera ou por código manual;
- o sistema controle assentos disponíveis, reservados temporariamente e vendidos.

A compra não possui integração de pagamento neste MVP. Ao confirmar, o sistema reserva os assentos, cria os ingressos e informa o sucesso da operação.

## Demo

A aplicação está disponível em ambiente de produção:

- **Frontend (Web):** [Cine.Pass na Vercel](https://event-ticket-platform-flax.vercel.app)
- **Backend (API & Documentação Swagger):** [Documentação OpenAPI no Render](https://cinepass-api.onrender.com/docs)
- **Healthcheck da API:** [Status do Serviço](https://cinepass-api.onrender.com/health) e [conexão com o banco](https://cinepass-api.onrender.com/ready)

> **Nota:** Em decorrência do plano gratuito de hospedagem do backend no Render, a instância pode entrar em repouso após períodos de inatividade. A primeira requisição pode levar aproximadamente 45 segundos para inicializar o contêiner (*cold start*).

## Stack

### Backend

- Python 3.12+
- FastAPI
- Uvicorn
- Pydantic
- MySQL 8
- aiomysql
- JWT com PyJWT
- bcrypt e Passlib para autenticação
- Integração com a API do TMDB

### Frontend

- React 19
- TypeScript
- Vite
- React Router
- Material UI
- Three.js na fileira 3D de cartazes
- jsQR para ler ingressos pela câmera e qrcode.react para gerá-los
- CSS responsivo
- Oxlint
- Playwright

### Infraestrutura

- Docker
- Docker Compose
- Volumes persistentes para o MySQL
- Healthchecks para banco e API
- GitHub Actions para CI e verificação do deploy
- Vercel (frontend) e Render (API)

## Funcionalidades implementadas

### Autenticação e autorização

- Cadastro público como cliente. Contas de organizador são provisionadas pela operação.
- Login com token JWT.
- Persistência do token no navegador.
- Verificação do usuário autenticado em `/auth/me`.
- Proteção de rotas privadas.
- Diferenciação de telas conforme o papel do usuário.
- Proteção de operações administrativas no backend.

### Cliente

- Catálogo de sessões publicadas.
- Busca por filme ou local.
- Letreiro com fileira 3D de cartazes, que abre a compra ao clicar. Mostra as 15 primeiras sessões.
- Lista completa das sessões abaixo da fileira.
- Cartaz desenhado para sessões sem imagem.
- Visualização do grid de assentos.
- Seleção de múltiplos assentos.
- Reserva temporária dos assentos.
- Confirmação de compra sem pagamento.
- Consulta dos próprios ingressos.
- QR Code individual para cada ingresso.
- Cópia do código do ingresso.

### Organizador

- Catálogo de filmes em cartaz e busca via TMDB.
- Criação de sessões a partir de filmes.
- Geração automática dos assentos conforme a capacidade.
- Listagem das sessões próprias.
- Busca de sessões.
- Edição de dados da sessão.
- Cancelamento de sessões, com o histórico preservado.
- Leitura de QR Code pela câmera ou validação manual por código.

### Portaria

- Conta dedicada, criada pela operação, que valida ingressos só das sessões vinculadas a ela. Veja [Contas de portaria](#contas-de-portaria).

### Aparência e acessibilidade

- Modos claro e escuro. Sem escolha salva, vale a preferência do sistema.
- Animações reduzidas quando o sistema pede menos movimento e vidro opaco quando pede menos transparência.
- Navegação por teclado, inclusive na galeria.

## Pré-requisitos

Para executar com Docker:

- Docker Desktop instalado e em execução;
- portas `3306`, `8000` e `5173` disponíveis.

Para executar sem Docker:

- Python 3.12 ou superior;
- Node.js 22.12 ou superior (o CI usa o 24);
- MySQL 8;
- npm.

## Configuração

Copie o arquivo de exemplo para criar sua configuração local:

```powershell
Copy-Item .env.example .env
```

Edite o `.env` e configure, principalmente:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=devuser
DB_PASSWORD=devpassword
DB_NAME=cinema_db
TMDB_API_KEY=sua-chave-do-tmdb
JWT_SECRET_KEY=cole-aqui-a-chave-gerada
VITE_API_URL=http://localhost:8000
```

A API não inicia com o valor de exemplo de `JWT_SECRET_KEY` nem com uma chave de menos de 32 bytes. Gere a sua com:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Sem `TMDB_API_KEY`, o catálogo de filmes do organizador não carrega. O restante funciona.

O arquivo [.env.example](.env.example) traz também as opções de CORS, fuso e conexão TLS com o banco. Fora do Docker, o Vite lê variáveis `VITE_*` de `frontend/.env`, não do `.env` da raiz. Só é preciso criar esse arquivo se a API não estiver em `http://localhost:8000`.

Não versionar o arquivo `.env`. As chaves e senhas devem permanecer apenas no ambiente local ou no gerenciador de secrets da infraestrutura.

## Executando com Docker Compose

Na raiz do projeto, execute:

```powershell
docker compose up --build
```

Aguarde os healthchecks do MySQL e da API. Depois acesse:

- Frontend: <http://localhost:5173>
- API: <http://localhost:8000>
- Documentação Swagger: <http://localhost:8000/docs>
- Healthcheck da API: <http://localhost:8000/health>

Para executar em segundo plano:

```powershell
docker compose up --build -d
```

Para acompanhar os logs:

```powershell
docker compose logs -f
```

Para encerrar os containers:

```powershell
docker compose down
```

Para encerrar e apagar também os dados persistidos do banco:

```powershell
docker compose down -v
```

O último comando remove o volume do MySQL e deve ser usado apenas quando for desejado reiniciar o banco do zero.

## Usuários de demonstração

Depois de iniciar os serviços, crie usuários prontos para teste com:

```powershell
docker compose run --rm seed
```

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Cliente | `cliente.demo@cinepass.com` | `Cliente@123` |
| Organizador | `organizador.demo@cinepass.com` | `Organizador@123` |

O comando é idempotente: se os usuários já existirem, eles não serão duplicados.

## Executando localmente

### Banco de dados

Suba somente o MySQL pelo Compose:

```powershell
docker compose up -d mysql
```

### Backend

Crie e ative um ambiente virtual, se necessário:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Com o MySQL disponível e o `.env` configurado:

```powershell
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

Em outro terminal:

```powershell
cd frontend
npm install
npm run dev
```

Acesse <http://localhost:5173>.

## Scripts do frontend

Execute os comandos dentro de `frontend`:

```powershell
npm run dev
npm run build
npm run lint
npm run preview
npm run test:e2e
```

- `dev`: inicia o servidor de desenvolvimento;
- `build`: executa o TypeScript e gera a versão de produção;
- `lint`: verifica padrões e possíveis problemas no código;
- `preview`: serve o build localmente;
- `test:e2e`: roda os testes Playwright, que exigem o [banco descartável](#migrações-testes-e-integridade).

## Rotas principais da API

### Autenticação

| Método | Rota | Finalidade |
| --- | --- | --- |
| POST | `/auth/register` | Cria uma conta |
| POST | `/auth/login` | Autentica o usuário |
| GET | `/auth/me` | Retorna o usuário autenticado |

### Eventos

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/events` | Lista eventos publicados |
| GET | `/events/organizer/{organizer_id}` | Lista sessões públicas ativas do organizador |
| GET | `/events/mine` | Lista as sessões do organizador autenticado, incluindo as canceladas |
| GET | `/events/{event_id}` | Consulta um evento |
| POST | `/events` | Cria um evento |
| PUT | `/events/{event_id}` | Edita um evento |
| DELETE | `/events/{event_id}` | Cancela uma sessão preservando o histórico |

### Assentos e ingressos

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/events/{event_id}/seats` | Lista os assentos do evento |
| POST | `/seats/hold` | Reserva temporariamente um assento |
| POST | `/seats/release` | Libera uma reserva |
| POST | `/tickets/checkout` | Confirma a compra de um assento (compatibilidade) |
| POST | `/tickets/checkout/batch` | Confirma até seis reservas da mesma sessão em uma transação |
| GET | `/tickets/me` | Lista os ingressos do usuário |
| GET | `/tickets/{ticket_id}` | Consulta um ingresso |
| GET | `/tickets/share/{ticket_code}` | Consulta dados compartilháveis |
| POST | `/tickets/validate` | Valida um ingresso |

### Pedidos simulados

Respondem 404 fora do [checkout simulado local](#checkout-simulado-local).

| Método | Rota | Finalidade |
| --- | --- | --- |
| POST | `/simulated-orders` | Cria um pedido de teste |
| POST | `/simulated-orders/{order_id}/simulate` | Simula aprovação ou recusa |

### Estado do serviço

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/health` | Confirma que o processo está no ar |
| GET | `/ready` | Testa o banco e informa a revisão publicada |

### TMDB

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/tmdb/now-playing` | Lista filmes em cartaz |
| GET | `/tmdb/search` | Pesquisa filmes |

A documentação interativa completa fica disponível em `/docs` quando a API estiver rodando.

## Fluxo de compra

1. O cliente abre uma sessão no catálogo.
2. O frontend consulta `/events/{event_id}/seats`.
3. O cliente seleciona um ou mais assentos disponíveis.
4. Cada assento é reservado via `/seats/hold`.
5. As reservas são confirmadas juntas via `/tickets/checkout/batch`, informando o preço exibido.
6. O assento muda para `SOLD` e um ingresso com QR Code é criado.
7. Em caso de falha, as reservas temporárias ainda não finalizadas são liberadas.

Os estados de assento são `AVAILABLE`, `HELD` e `SOLD`. Reservas temporárias expiram após 10 minutos.
Cada cliente pode manter até seis reservas ativas por sessão. Se uma reserva ou o preço mudar, a compra inteira é recusada. Se a confirmação não chegar por falha de comunicação, consulte Meus Ingressos antes de tentar novamente.

## Organização do projeto

```text
.
├── backend/
│   ├── auth/                 # autenticação, autorização e repositório de usuários
│   ├── scr/
│   │   ├── routes/           # endpoints da API
│   │   ├── schemas/          # contratos de entrada e saída
│   │   ├── services/         # regras de negócio
│   │   ├── repository/       # acesso ao banco
│   │   └── models/           # modelos de domínio
│   ├── tests/                # testes da API e das migrações
│   ├── db.py
│   ├── main.py
│   ├── manage_gatekeeper.py  # contas de portaria
│   ├── migrate.py            # migrações do banco
│   ├── seed.py
│   ├── schemas.sql
│   └── Dockerfile
├── frontend/
│   ├── app/                  # roteamento
│   ├── components/           # fileira 3D, cartazes, animações, vidro e botão de tema
│   ├── contexts/             # autenticação e modo claro/escuro
│   ├── e2e/                  # testes Playwright
│   ├── layouts/              # estrutura compartilhada da aplicação
│   ├── pages/                # telas de cliente, organizador e autenticação
│   ├── src/                  # entrada do React, tokens.js e estilos globais
│   ├── vercel.json           # entrega as rotas do React na Vercel
│   └── Dockerfile
├── docs/                     # documentação do frontend e imagens
├── scripts/                  # verificação do deploy
├── .github/workflows/        # CI e verificação de produção
├── AGENTS.md                 # regras para agentes de código
├── docker-compose.yml
├── .dockerignore
├── .env.example
├── LICENSE
├── requirements.txt
└── README.md
```

## Boas práticas demonstradas

- separação de responsabilidades entre rotas, serviços, repositórios e schemas;
- contratos tipados no frontend com TypeScript;
- validação de dados no backend com Pydantic;
- autenticação baseada em JWT;
- autorização por função, distinguindo cliente, organizador e portaria;
- proteção de operações sensíveis no servidor, sem confiar apenas no frontend;
- tratamento de estados de carregamento, erro e sucesso na interface;
- controle de concorrência básico para reserva de assentos com atualização condicional;
- persistência relacional com chaves estrangeiras e restrições de unicidade;
- integração com serviço externo usando uma camada de serviço própria;
- configuração por variáveis de ambiente;
- CORS configurado para os ambientes locais;
- interface responsiva e componentes reutilizáveis do Material UI;
- documentação automática da API com OpenAPI/Swagger;
- lint, build, auditorias e testes automatizados no CI;
- ambiente reproduzível com Docker Compose;
- commits e alterações mantidos em escopo funcional, evitando misturar responsabilidades.

## Estado do MVP

O projeto está em fase de MVP funcional. O fluxo principal de autenticação, criação de sessões, assentos, compra e validação de ingressos está implementado.

Limites conhecidos: a API ainda aceita a compra de uma sessão que já começou e não limita tentativas de login (veja [Sessões e proteção de login](#sessões-e-proteção-de-login)).

### Checkout simulado local

Use um banco MySQL descartável em `127.0.0.1` com o nome `cinepass_sandbox` ou `cinepass_test`. Crie sessões fictícias e use as contas de demonstração do `backend/seed.py`. Com a API local apontando para esse banco, habilite `CINEPASS_SIMULATED_PAYMENTS=true` no backend e `VITE_SIMULATED_PAYMENTS=true` no frontend local.

Ao selecionar os assentos, crie um pedido de teste. O pedido fica **pendente** até você escolher **Simular aprovação** ou **Simular recusa**. Se os assentos ou o preço mudarem, o pedido passa para **expirado**. A aprovação gera os ingressos fictícios em uma única transação. A simulação não solicita dados de pagamento, não se conecta a um provedor e não registra valor pago nos ingressos.

## O que pretendo adicionar no futuro

- Compartilhamento e envio de comprovantes de ingresso via e-mail;
- Visualização de catálogo e sessões em formato de calendário interativo para o cliente.

## Desenvolvimento, CI e publicação

Abra um pull request para `main`. O CI roda lint, build, auditorias npm/Python, testes de API e testes Playwright
em Chromium. Os testes usam um MySQL descartável e verificam autenticação,
catálogo, migração de dados antigos, reservas, compra, validação, ajuste de
capacidade e cancelamento. A navegação móvel e o histórico do comprador também
são exercitados no navegador, assim como a fileira 3D, o modo escuro e o
movimento reduzido.
As auditorias também rodam semanalmente. O merge em `main` exige autorização
explícita do André.

Em **Settings → Branches** do GitHub, a proteção de `main` deve exigir pull
request, branch atualizada e os checks **Frontend**, **API e MySQL** e
**Auditoria Python**. Habilite a resolução de conversas, aplique a regra a
administradores e mantenha force push e exclusão desabilitados.

O workflow publica o build do frontend como artefato após um push em `main`.
Para usar o job de deploy após o CI, configure `CINEPASS_DEPLOY_HOOKS=true` nas
variáveis do repositório e cadastre `RENDER_DEPLOY_HOOK` e `VERCEL_DEPLOY_HOOK`
nos segredos do ambiente GitHub `production`. Se migrar para esse job, desligue
os deploys automáticos por Git nas duas plataformas para evitar duplicidade.
O job confirma a aceitação dos hooks. O progresso do deploy fica em cada
plataforma.

Após um CI bem-sucedido em `main`, o workflow **Verificar produção** aguarda
até 10 minutos pelo frontend e pela API. Ele exige que ambos informem o SHA do
commit que passou no CI e que `/ready` consiga consultar o banco. O workflow
falha se não puder confirmar a versão; isso não efetua rollback. A Vercel deve
expor `VERCEL_GIT_COMMIT_SHA` no build e o Render deve fornecer
`RENDER_GIT_COMMIT`. Caso as variáveis não estejam disponíveis, ou o deploy
automático esteja desligado, confira as configurações das plataformas. Um
deploy disparado por outro mecanismo precisa preservar essas informações de
versão. O endpoint `/health` continua sendo apenas uma verificação de processo;
`/ready` também testa a conexão com o banco, sem incluir credenciais.

As plataformas podem fazer deploy diretamente pelo Git, independentemente do
job opcional de hooks. Enquanto isso estiver ativo, um merge pode iniciar o
deploy antes da conclusão do CI da `main`; a verificação posterior não impede
essa publicação. Para publicar somente após o CI, configure os hooks e desligue
os deploys automáticos por Git nas duas plataformas.

### Contas de portaria

Uma conta de portaria valida por QR ou código manual apenas nas sessões às quais foi vinculada. A revogação vale para a próxima validação, inclusive se a conta ainda estiver conectada. O organizador continua validando os ingressos das próprias sessões.

Com o ambiente administrativo configurado para o banco correto e a migração 4 aplicada, execute:

```sh
python backend/manage_gatekeeper.py create --name "Portaria" --email portaria@example.com
python backend/manage_gatekeeper.py grant --email portaria@example.com --event 42
python backend/manage_gatekeeper.py revoke --email portaria@example.com --event 42
```

Use o ID da sessão exibido em **Gerenciar Eventos**. A senha é solicitada no terminal e deve ser entregue à pessoa por um canal seguro. A criação usa uma conta dedicada com e-mail próprio. O cadastro público continua criando contas de cliente.

### Sessões e proteção de login

O JWT atual expira após 24 horas e é armazenado no `localStorage`. Não existe
revogação no servidor ou limite de tentativas no login. Uma próxima melhoria
de segurança deve usar uma limitação compartilhada entre instâncias e tratar
endereços de proxy confiáveis, além de definir a política de expiração e
revogação de sessão. Uma limitação apenas em memória não protege múltiplas
instâncias. Não há como esta verificação de deploy validar backup ou recuperar
dados: confirme o backup e as permissões de migração antes de publicar mudanças
de banco.

Use uma `JWT_SECRET_KEY` aleatória de pelo menos 32 bytes no backend.
`EVENT_TIMEZONE` indica o fuso das sessões gravadas como `DATETIME` no banco
(padrão `America/Sao_Paulo`). Configure o fuso que corresponde aos dados
existentes antes de publicar. A API devolve o offset e aceita datas com ou sem
offset. O banco mantém o horário local existente.

### Migrações, testes e integridade

O backend aplica as migrações antes de aceitar tráfego. Também é possível
executá-las separadamente com `python backend/migrate.py`. Faça backup antes de
atualizar um banco existente. A conta que executa a primeira migração precisa
das permissões de criação/alteração de tabelas e acesso à tabela
`schema_migrations`. MySQL 8 é o banco validado no CI.

`backend/schemas.sql` é a base histórica da versão 1. O histórico e as instruções
incrementais ficam em `backend/migrate.py`. A versão 2 cria
`events.cancelled_at` como coluna opcional e preserva os registros existentes.
A migração é repetível e usa um bloqueio por banco para coordenar inicializações.
Na versão 3, `tickets.price_paid` guarda o preço no momento da emissão. Ingressos anteriores permanecem com valor desconhecido (`NULL`), pois o preço histórico não pode ser recuperado com segurança.
A versão 4 cria `event_gatekeepers`, que vincula contas de portaria às sessões, e a versão 5 cria `simulated_orders`, usada só pelo checkout simulado.

No banco **descartável** `cinepass_test` em `127.0.0.1`, configure `DB_PORT`,
`DB_USER`, `DB_PASSWORD` e `JWT_SECRET_KEY` e use a mesma preparação do workflow
[CI](.github/workflows/ci.yml). Carregue a base e `backend/tests/legacy_data.sql`
em UTF-8 antes do primeiro teste, depois execute `python backend/seed.py`.
Com pytest instalado, rode `cd backend && python -m pytest -q`. No frontend,
instale o Chromium com `npx playwright install chromium` e rode `npm run test:e2e`
com o ambiente Python ativo.

Cancelar uma sessão a retira do catálogo, libera reservas temporárias e
invalida ingressos ainda válidos. Sessão, ingressos e registros de entrada
já efetuada permanecem no histórico. A capacidade pode aumentar até 100
assentos e pode diminuir quando houver assentos livres suficientes. Reservas
vigentes e assentos vinculados a ingressos são preservados.

Falhas 5xx geram registros JSON com rota, método, status e tipo do erro.
Os registros da aplicação usam o modelo da rota e omitem corpos, cabeçalhos
e valores de parâmetros.

## Licença

Este projeto está licenciado sob a [Licença MIT](LICENSE).
