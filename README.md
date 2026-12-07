<h1 align="center">🛎️ Balcão</h1>

<p align="center">
  <b>Central local de chamados preparada para ser mantida por agentes de IA.</b><br>
  Um comando sobe uma cópia isolada e outro a derruba. Doze gates barram o desvio antes do commit,<br>
  e a documentação para agentes só cita o que existe e funciona.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/gates-G1--G12%20verdes-2ea44f?style=flat-square" alt="Gates G1 a G12 verdes">
  <img src="https://img.shields.io/badge/caixa--preta-51%2F51-2ea44f?style=flat-square" alt="Caixa-preta 51 de 51">
  <img src="https://img.shields.io/badge/kit%20de%20violações-22%2F22%20barradas-2ea44f?style=flat-square" alt="Kit de violações 22 de 22">
  <img src="https://img.shields.io/badge/plataforma-Linux%20%7C%20macOS%20%7C%20WSL-orange?style=flat-square&logo=linux&logoColor=white" alt="Linux, macOS e WSL">
  <br>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22 ou superior">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express&logoColor=white" alt="Express 4">
  <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 6">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/Docker-Compose%20v2-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose v2">
</p>

<p align="center">
  <a href="#como-rodar">Como rodar</a> ·
  <a href="#contas-da-seed">Contas da seed</a> ·
  <a href="#gates">Gates</a> ·
  <a href="#arquitetura">Arquitetura</a> ·
  <a href="#decisões">Decisões</a> ·
  <a href="#incidentes">Incidentes</a> ·
  <a href="#estrutura-do-repositório">Estrutura</a>
</p>

<br>

<table>
  <tr>
    <td width="25%" valign="top">
      <h3>🚀 Sobe sozinho</h3>
      <code>npm run up</code> instala as dependências, cria o banco, aplica as migrations, carrega a seed e sobe API, worker e front. Rodar de novo sem derrubar também funciona.
    </td>
    <td width="25%" valign="top">
      <h3>🧩 Cópias isoladas</h3>
      Cada worktree tem portas, banco, pasta de anexos e processos próprios. Derrubar uma não afeta a outra.
    </td>
    <td width="25%" valign="top">
      <h3>🛡️ Gates que barram</h3>
      Os gates checam tipos, lint, testes, camadas, ciclos e código morto, além de duas regras próprias. Tudo roda no pre-commit, e nenhuma violação está suprimida.
    </td>
    <td width="25%" valign="top">
      <h3>📓 Documentação honesta</h3>
      <code>AGENTS.md</code> curto como índice, README para humanos e um registro de incidentes com o commit de cada correção.
    </td>
  </tr>
</table>

<br>

## Sobre o projeto

O Balcão é uma central de chamados: clientes abrem solicitações, um worker faz a triagem automática em segundo plano e atendentes respondem. A IA usa **modo fake por padrão** e não precisa de chave.

O código veio de um legado construído às pressas por vários agentes:
- subir exigia passos manuais;
- duas cópias disputavam as mesmas portas e o mesmo banco;
- as camadas se misturavam;
- o `CLAUDE.md` mandava usar comandos e pastas que não existiam.

Este repositório instala um **harness** em volta do código: ambiente reprodutível, verificações automáticas e documentação confiável, **sem mudar o comportamento da API**.

> [!NOTE]
> Este é o desafio 2, "Balcão: domando um legado para agentes", do MBA em Engenharia de Software com IA. O enunciado completo está em [`ENUNCIADO.md`](ENUNCIADO.md).

<br>

## Como rodar

**Pré-requisitos:** Docker com Compose v2, Git e Node.js LTS ≥ 22. Compatível com Linux, macOS e WSL.

```bash
npm run up      # sobe esta cópia: dependências, Postgres, migrations, seed, API, worker, front e hook Git
npm run down    # derruba esta cópia e preserva o volume do banco
npm run gates   # roda G1–G12 e lista as violações
```

Ao terminar, a subida informa os endereços e o estado da cópia:

```text
Balcão no ar (cópia copia_a_abef2d)
  API:     http://localhost:4000
  Front:   http://localhost:5173
  Banco:   postgresql://balcao:balcao@localhost:5432/balcao_copia_a_abef2d
  Anexos:  /caminho/do/clone/copia-a/.balcao/uploads
  Logs:    /caminho/do/clone/copia-a/.balcao/logs
  Hook:    ativo (.githooks)
  Derrubar: npm run down
```

<sub>Saída real de uma cópia em <code>.../copia-a</code>, com o caminho abreviado.</sub>

- **Subir de novo** sem derrubar reaproveita os processos e as portas que estão saudáveis. A seed é idempotente e não duplica as contas.
- **Derrubar tudo**, inclusive o volume e os anexos locais: `npm run down -- --purge`.

### Duas cópias ao mesmo tempo

```bash
git worktree add ../copia-b
cd ../copia-b && npm run up
```

No exemplo, `copia-b` recebeu as portas 4001/5174/5433 e o banco `balcao_copia_b_<hash>`. As portas e o sufixo dependem dos recursos livres e do caminho da cópia.

### Suíte caixa-preta

Use o endereço `API:` mostrado por `npm run up`, sem acrescentar `/api`:

```bash
cd blackbox && npm ci && API_URL=<API informada pelo npm run up> npm test
```

Substitua o texto entre `< >` pela URL impressa, por exemplo `http://localhost:4001`.

<br>

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| 👑 Admin | `admin@balcao.dev` | `Admin@123` |
| 🎧 Atendente | `agente@balcao.dev` | `Agente@123` |
| 🙋 Cliente | `cliente@balcao.dev` | `Cliente@123` |

<br>

## Gates

`npm run gates` executa **todas** as verificações e continua mesmo depois de uma falha. No final, lista as violações, uma por linha, com o ID da regra e o arquivo; no G10, a linha traz o nome da dependência. Para rodar só tipos e lint, use `npm run gates -- --only G1,G2`.

| Gate | Regra | Ferramenta |
|---|---|---|
| **G1** | O código compila sem erro de tipo e sem supressões | `tsc --noEmit` |
| **G2** | Lint sem warnings, sem `any` e sem imports ou variáveis sem uso | ESLint 9, typescript-eslint, unused-imports |
| **G3** | Os testes unitários da API passam | Vitest |
| **G4** | HTTP não importa Prisma nem repositórios | Varredura da AST do TypeScript |
| **G5** | Variáveis de ambiente só em `api/src/config/` e `web/src/config/` | Varredura da AST do TypeScript |
| **G6** | Serviços não importam Express, Multer nem HTTP | Varredura da AST do TypeScript |
| **G7** | `openai` só em `api/src/integrations/` | Varredura da AST do TypeScript |
| **G8** | O front não importa arquivos da API | Varredura da AST do TypeScript |
| **G9** | Sem ciclos de dependência na API e no front, inclusive ciclos só de tipo | dependency-cruiser (`tsPreCompilationDeps`) |
| **G10** | Sem arquivos, exports ou dependências sem uso | Knip |
| **G11** ⭐ | Endereços fixos só na configuração | Varredura da AST do TypeScript |
| **G12** ⭐ | Prisma só em repositórios | Varredura da AST do TypeScript |

<sub>⭐ Regras próprias. Nos gates de importação, a varredura também pega <code>import type</code>, <code>import('x')</code> em posição de tipo, <code>require</code>, re-export e import dinâmico. Mais detalhes em <a href="docs/gates.md"><code>docs/gates.md</code></a>.</sub>

### Regras próprias

| Regra | Por que existe | Exemplo de violação |
|---|---|---|
| **G11 · endereço fixo só na configuração** | Uma worktree com endereço fixo no código pode falar com a API ou o banco de outra cópia, ou disputar a mesma porta. | `kit-gates/violacoes/G11-hardcoded-address/` |
| **G12 · Prisma só em repositórios** | Mantém a persistência num único lugar. Um serviço, rota ou worker que acessa o banco direto escapa das regras de camada. | `kit-gates/violacoes/G12-prisma-outside-repository/` |

**Como aplicar o exemplo.** Com a árvore Git limpa e os gates verdes, aplique um exemplo por vez:

```bash
bash kit-gates/verificar.sh . "npm run gates" G11
bash kit-gates/verificar.sh . "npm run gates" G12
```

O kit instala a violação, confere se os gates falham e desfaz a alteração. Para fazer à mão:
1. Copie o modelo para o caminho indicado no `manifesto` e tire o sufixo `.modelo`.
2. Rode `npm run gates` e confira a falha.
3. Apague o arquivo copiado.

Os modelos ficam em `kit-gates/violacoes/G11-hardcoded-address/arquivos/api/src/services/origem-fixa.ts.modelo` e `kit-gates/violacoes/G12-prisma-outside-repository/arquivos/api/src/jobs/fila-direta.ts.modelo`.

### Hook de pre-commit

`.githooks/pre-commit` roda `npm run gates`, inclusive tipo e lint, e bloqueia o commit se houver qualquer violação. O `npm run up` ativa o hook no clone com `git config core.hooksPath .githooks`.

<br>

## Arquitetura

```mermaid
flowchart LR
    subgraph Web["web/ · React + Vite"]
        UI[Páginas e componentes]
        WC[config/<br/>URL da API]
    end
    subgraph API["api/ · Express"]
        H[http/<br/>rotas e middlewares]
        S[services/]
        R[repositories/]
        I[integrations/<br/>cliente de IA]
        J[jobs/<br/>worker de triagem]
        C[config/<br/>env]
    end
    DB[(PostgreSQL)]
    AI[OpenAI<br/>ou modo fake]

    UI -- HTTP --> H
    H --> S
    S --> R
    S --> I
    J --> R
    J --> I
    R -- Prisma --> DB
    I --> AI
```

| Limite | Gate |
|---|---|
| HTTP só fala com os serviços, nunca com o Prisma ou os repositórios | G4 |
| Serviços não conhecem Express nem Multer | G6 |
| `openai` só dentro de `integrations/` | G7 |
| Prisma só dentro de `repositories/` | G12 |
| Ambiente e endereços só em `config/` | G5 · G11 |
| O front não importa código da API | G8 |

<br>

## Decisões

<details open>
<summary><b>🧩 Como as cópias foram isoladas</b></summary>
<br>

```mermaid
flowchart LR
    P[Caminho da cópia] --> SL[slug = nome + hash do caminho]
    SL --> DC[Projeto Compose próprio<br/>-p balcao_slug]
    SL --> BD[Banco próprio<br/>balcao_slug]
    SL --> PT[Portas livres<br/>IPv4 e IPv6]
    SL --> BA[.balcao/<br/>estado · logs · anexos]
    PT --> ENV[api/.env e web/.env.local<br/>URL da API, CORS, banco, anexos]
```

- O isolamento parte de um **slug derivado do caminho da cópia**. O Compose recebe um projeto próprio (`-p`) e cada cópia tem o seu banco.
- API e front escolhem **portas livres**, com checagem em IPv4 e IPv6.
- A pasta `.balcao/` guarda o estado, os logs e os uploads da cópia.
- A subida gera ou atualiza `api/.env` e `web/.env.local` com a URL da API, o CORS, o banco e a pasta de anexos daquela cópia.
- API, worker e front sobem em **grupos de processos**. `npm run down` encerra só os grupos registrados e o projeto Compose da própria cópia.

</details>

<details open>
<summary><b>🔧 Como as violações que já existiam foram corrigidas</b></summary>
<br>

As regras vieram primeiro. Os gates apontaram várias violações no legado, e a refatoração do commit `08fdecd` zerou todas sem mudar o contrato HTTP:
- A configuração foi centralizada em `config/`, e variáveis vazias continuam se comportando como no código antigo.
- Entraram serviços de composição e erros de domínio. O worker passou a acessar a fila pelo repositório.
- `suggest-reply` passou a usar serviço e integração.
- O front ganhou tipos próprios e deixou de importar a API.
- Um ciclo de dependência foi quebrado e o código morto foi removido, incluindo `lodash`, `axios` e `legacy-sla.ts`.

Os commits de harness `5d3b6be` e `e5746bb` entraram antes de o hook estar ativo, porque o legado ainda reprovava nos gates. O `08fdecd` foi o primeiro commit a passar pelo hook sem violações.

O kit oficial barrou 22 de 22 violações com a linha de base verde. Um kit extra, com 20 variações, também foi barrado por inteiro. As variações incluem:
- `import type`;
- `require`;
- `import()` em posição de tipo;
- alias de env;
- ciclo de três nós;
- `devDependency` sem uso.

</details>

<details open>
<summary><b>📓 O que mudou na documentação para agentes</b></summary>
<br>

O `CLAUDE.md` original, escrito pelos agentes do legado, contrariava o repositório:

| O `CLAUDE.md` antigo dizia | A realidade |
|---|---|
| Rodar `npm run migrate` | O script não existe em nenhum `package.json` |
| Código em `api/src/controllers/` e testes em `api/tests/` | As pastas não existem |
| Usar `any` para contornar tipos | O G2 proíbe `any` |
| Matar processos pelo nome | Isso deixou o worker órfão (incidente 1) |
| Usar Axios no front | O front usava `fetch`. O Axios estava declarado sem uso e saiu pelo G10 em `08fdecd` |

Agora o `CLAUDE.md` só aponta para o [`AGENTS.md`](AGENTS.md), um índice curto em que cada comando e caminho foi conferido. Os detalhes ficam neste README, em [`docs/gates.md`](docs/gates.md) e em [`docs/incidentes.md`](docs/incidentes.md).

</details>

<br>

## Incidentes

Cada erro de agente virou uma mudança no harness (gate, hook, script ou documento) para não se repetir. O registro completo, com o que aconteceu, a correção e o commit, está em **[`docs/incidentes.md`](docs/incidentes.md)**.

| # | Incidente | Correção no harness | Commit |
|---|---|---|---|
| 1 | O worker ficou órfão depois de encerrado pelo nome | Processos em grupo, encerrados pelo estado da cópia | `5d3b6be` |
| 2 | Uma falha no início deixava processo sem PID registrado | PID gravado logo após iniciar o processo | `5d3b6be` |
| 3 | O Docker perdia variáveis necessárias do ambiente | Ambiente herdado e complementado, nunca substituído | `5d3b6be` |
| 4 | Os exemplos de G11 e G12 não provavam que as regras funcionavam | Modelos `.ts` em caminhos novos, validados numa base verde | `e5746bb` |
| 5 | O G3 não localizava os testes que falhavam e sujava a árvore | Relatório do Vitest num diretório temporário, removido ao final | `e5746bb` |
| 6 | Um contorno local do sandbox foi parar no comando dos gates | Os gates rodam sem a configuração de cache do sandbox | `e5746bb` |
| 7 | Uma falha do `prisma generate` parecia erro de tipo no código | Geração antes de G1, G3 e G10, com erro próprio | `e5746bb` |
| 8 | O índice antigo ensinava comandos e caminhos inexistentes | `AGENTS.md` conferido, e o `CLAUDE.md` só aponta para ele | `0c4f89a` |

<br>

## Estrutura do repositório

```text
api/
  src/
    config/         ambiente e endereços (únicos lugares permitidos)
    domain/         regras e erros de domínio
    http/           rotas, middlewares e app Express
    services/       casos de uso, sem conhecer HTTP
    repositories/   acesso ao banco via Prisma
    integrations/   cliente de IA (OpenAI ou fake)
    jobs/           worker de triagem
  prisma/           schema, migrations e seed idempotente
web/
  src/              front React; config/ guarda a URL da API
blackbox/           suíte caixa-preta da API (não alterada)
scripts/
  up.mjs, down.mjs  subida e derrubada isoladas por cópia
  gates.mjs         orquestrador dos gates
  gates/            uma verificação por arquivo
tools/gates/        ESLint, dependency-cruiser e dependências dos gates
kit-gates/          kit de violações e exemplos das regras próprias
.githooks/          hook de pre-commit
docs/               gates e registro de incidentes
AGENTS.md           índice para agentes (≤ 60 linhas)
```

<br>

<p align="center">
  <sub>Feito por <a href="https://github.com/danilosong">Danilo Song</a> · desafio 2 do MBA em Engenharia de Software com IA</sub>
</p>
