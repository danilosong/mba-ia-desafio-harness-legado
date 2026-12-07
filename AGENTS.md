# Índice para agentes

## Ambiente e verificações
- Subir API, worker, front e banco: `npm run up` (a raiz usa apenas Node; Docker Compose inicia o Postgres).
- Derrubar esta cópia: `npm run down`; apagar também volume e anexos: `npm run down -- --purge`.
- Rodar todos os gates: `npm run gates`; somente tipos e lint: `npm run gates -- --only G1,G2`.
- Testar todas as regras com o kit: `bash kit-gates/verificar.sh . "npm run gates"`; para limitar a G11, acrescente `G11`. A árvore deve estar limpa e a linha de base verde.
- Caixa-preta: `cd blackbox && npm ci && API_URL=<API informada pelo npm run up> npm test`. Substitua o placeholder pela URL `API:` impressa na subida, sem acrescentar `/api`.
- Testes unitários: `cd api && npm test` (não exigem banco).

## Seed

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada

| Camada | Regra |
|---|---|
| `http` → `services` → `repositories` | HTTP não acessa repositórios; serviços não importam HTTP/Express/Multer. |
| `repositories` | Única camada que usa Prisma. |
| `config` | Único lugar que lê env e guarda endereços fixos. |
| `integrations` | Único lugar que importa `openai`. |
| `web` | Não importa `api`. |
| Todas | Sem ciclos, código morto, nem supressões de lint/tipo. |

## Trabalho e detalhes
- Rode `npm run gates` antes de declarar o trabalho concluído; nunca suprima erro de lint ou tipo.
- Nunca mate processos por nome ou porta: use `npm run down` para encerrar os grupos desta cópia.
- Só adicione uma regra própria depois de barrá-la com o kit em uma cópia de linha de base verde.
- Contornos de sandbox são locais ao ambiente e nunca entram no código do projeto.
- Detalhes do produto e execução: [README.md](README.md); regras: [docs/gates.md](docs/gates.md); histórico de erros: [docs/incidentes.md](docs/incidentes.md).
