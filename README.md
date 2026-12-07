# Balcão

Central local de chamados: clientes abrem solicitações, um worker faz a triagem automática em segundo plano e atendentes respondem. A IA usa modo fake por padrão e não precisa de chave.

## Como rodar

Pré-requisitos: Docker com Compose v2, Git e Node.js LTS ≥ 22. Compatível com Linux, macOS e WSL.

Na raiz do clone, rode `npm run up`. O script instala dependências, inicia o Postgres, prepara o Prisma, aplica migrations e seed, sobe API, worker e front e ativa o hook Git. A saída informa os endereços e o estado desta cópia, por exemplo:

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

Esse é um exemplo real de uma cópia em `.../copia-a`; o caminho exibido aqui foi abreviado. Ao rodar `npm run up` outra vez sem derrubar, o script reaproveita processos e portas saudáveis e a seed idempotente não duplica as contas. Para parar esta cópia, rode `npm run down`; o volume do banco é preservado. `npm run down -- --purge` remove também volume e anexos locais.

Para executar duas cópias, crie uma worktree e suba-a: `git worktree add ../copia-b && cd ../copia-b && npm run up`. No exemplo, `copia-b` recebeu as portas 4001/5174/5433 e o banco `balcao_copia_b_<hash>`; portas e sufixo dependem dos recursos livres e do caminho.

Para executar a suíte caixa-preta contra a API, use o endereço `API:` mostrado por `npm run up` (sem `/api`): `cd blackbox && npm ci && API_URL=<API informada pelo npm run up> npm test`. Substitua o texto entre `< >` pela URL impressa, por exemplo `http://localhost:4001`.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

Execute `npm run gates` para rodar todas as verificações. O comando continua após falhas e lista as violações. `npm run gates -- --only G1,G2` limita a tipos e lint.

| Gate | Ferramenta / regra |
|---|---|
| G1 | TypeScript `tsc --noEmit`; bloqueia supressões de tipo. |
| G2 | ESLint 9, typescript-eslint e unused-imports; sem warnings, `any` ou supressões. |
| G3 | Vitest, testes unitários da API. |
| G4 | Varredura AST do TypeScript: HTTP não importa Prisma nem repositórios. |
| G5 | Varredura AST do TypeScript: env somente em `api/src/config/` e `web/src/config/`. |
| G6 | Varredura AST do TypeScript: serviços sem Express, Multer ou imports de HTTP. |
| G7 | Varredura AST do TypeScript: `openai` somente em `api/src/integrations/`. |
| G8 | Varredura AST do TypeScript: Web não importa arquivos da API. |
| G9 | dependency-cruiser com `tsPreCompilationDeps`: sem ciclos em API e Web, inclusive ciclos só de tipo. |
| G10 | Knip: sem arquivos, exports ou dependências sem uso. |
| G11 | Regra própria: endereços fixos somente em configuração. Worktrees com endereços embutidos podem conversar com a API errada ou colidir. |
| G12 | Regra própria: Prisma somente em repositórios, para centralizar persistência. |

Nos gates de importação G4–G8, a AST do TypeScript inclui imports só de tipo: `import type`, `import('x')` em posição de tipo, `require`, re-export e import dinâmico.

G11 e G12 têm exemplos em `kit-gates/violacoes/`. Com árvore Git limpa e gates verdes na linha de base, aplique e valide um exemplo por vez:

```bash
bash kit-gates/verificar.sh . "npm run gates" G11
bash kit-gates/verificar.sh . "npm run gates" G12
```

O kit instala temporariamente a violação e desfaz a alteração ao terminar. Alternativamente, copie um modelo para o caminho indicado pelo `manifesto`, removendo o sufixo `.modelo`; rode `npm run gates` e apague o arquivo copiado. Exemplos concretos: `kit-gates/violacoes/G11-hardcoded-address/arquivos/api/src/services/origem-fixa.ts.modelo` e `kit-gates/violacoes/G12-prisma-outside-repository/arquivos/api/src/jobs/fila-direta.ts.modelo`.

O hook `.githooks/pre-commit` executa `npm run gates` antes de cada commit, incluindo os gates de tipo e lint, e bloqueia commits se houver falhas. `npm run up` configura `core.hooksPath` como `.githooks` no clone.

## Decisões

O isolamento usa um slug derivado do caminho da cópia. O Compose recebe projeto próprio (`-p`) e um banco por cópia; API e front escolhem portas livres, incluindo disponibilidade IPv4/IPv6. A pasta `.balcao/` guarda estado, logs e uploads. A subida gera/atualiza `api/.env` e `web/.env.local`, com URL da API, CORS, banco e anexos próprios. O front recebe a URL da API daquela cópia. API, worker e front são iniciados em grupos de processos; `npm run down` encerra somente os grupos registrados e o projeto Compose da cópia.

A refatoração registrada em `08fdecd` centralizou configuração, introduziu serviços de composição, erros de domínio e acesso do worker à fila via repositório. `suggest-reply` passou a usar serviço e integração; o front ganhou tipos próprios para deixar de importar a API; um ciclo de dependência foi quebrado e código morto foi removido. A API HTTP permaneceu com o mesmo contrato.

A documentação original do `CLAUDE.md`, escrita pelos agentes do legado e revisada pelo Claude arquiteto ao executar os comandos, contrariava o repositório: `npm run migrate` não existe em nenhum `package.json`; `api/src/controllers/` e `api/tests/` não existem; recomendava `any` para contornar tipos; e mandava matar processos por nome. Também dizia para usar Axios: o pacote estava declarado, mas o front usava `fetch` e Axios foi removido por G10 em `08fdecd`. Agora o `CLAUDE.md` só encaminha ao `AGENTS.md`, que é um índice curto e verificado; os detalhes vivem nesta página e em `docs/gates.md` e `docs/incidentes.md`.

A ordem foi escrever primeiro as regras: os gates acenderam várias violações no legado. Os commits de harness `5d3b6be` e `e5746bb` entraram antes de o hook estar ativo no repositório, pois o legado ainda reprovava; `08fdecd` foi o primeiro commit a passar pelo hook sem violações. O kit-gates passou 22/22 com a linha de base verde. O arquiteto também rodou um kit adversarial com 20 variações (incluindo `import type`, `require`, `import()` em tipo, alias de env, ciclo de três nós e `devDependency` sem uso), e todas foram barradas.

## Incidentes

O harness registra os erros dos agentes e as mudanças que evitam repeti-los em [docs/incidentes.md](docs/incidentes.md).
