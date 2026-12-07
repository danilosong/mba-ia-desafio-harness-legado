# Gates do Balcão

Execute `npm run gates` na raiz. O orquestrador instala `tools/gates` com `npm ci` se ausente e também instala `api/` e `web/` se não houver dependências instaladas. Executa todas as regras, imprime um cabeçalho por gate e termina com uma linha `ID caminho` por violação. Dependências sem uso incluem o nome do pacote. `npm run gates -- --only G1,G2` limita as regras. O hook `.githooks/pre-commit` executa todos os gates.

| Regra | Ferramenta e cobertura |
|---|---|
| G1 | Antes de G1, G3 e G10, executa `api/node_modules/.bin/prisma generate` em `api/` para garantir que os tipos do Prisma Client estejam atualizados. Em seguida roda `tsc --noEmit` em API e Web e bloqueia também diretivas `@ts-ignore`, `@ts-expect-error` e `@ts-nocheck`. Se a geração falhar, emite `GX api/prisma/schema.prisma` com a explicação e pula as verificações de API que dependeriam do client, evitando erros de tipo falsos. |
| G2 | ESLint 9 flat config, typescript-eslint e unused-imports; sem warnings, bloqueia `any`, variáveis/imports/parâmetros não usados e supressões inline. |
| G3 | Vitest da API. O JSON vai para diretório temporário do sistema e é removido ao final. |
| G4 | AST de imports em HTTP para Prisma e repositórios. |
| G5 | AST TypeScript identifica acesso `.env`/`['env']` em `process`, `global.process`, `globalThis.process`, `import.meta`, optional chaining, destructuring de `env` e imports do módulo `process`/`node:process`. `config/` é a única exceção. |
| G6 | AST de imports de Express, Multer e HTTP nos services, incluindo imports só de tipo, `import()` tipado, `require`, re-export e import dinâmico. |
| G7 | AST de imports do pacote `openai`; permitido apenas em `api/src/integrations/`. |
| G8 | AST de imports de qualquer arquivo Web (src e configs) para API, incluindo imports só de tipo e resolução de diretórios/índices. |
| G9 | dependency-cruiser com dependências pré-compiladas TypeScript para ciclos, incluindo type-only. |
| G10 | Knip em API e Web para arquivos, exports, tipos, enum members e dependências sem uso/não declaradas. |
| G11 | Regra própria: endereço fixo só em config. Proíbe em código de `api/src` e `web/src`, fora de `config/`, localhost, IPs locais, URL com porta, portas 4000/5173/5432 e `/tmp/`. Esses valores já causaram conflitos entre worktrees: CORS, URL do front e uploads precisam vir da configuração. Exemplos independentes para API e Web estão em `kit-gates/violacoes/G11-*`. |
| G12 | Regra própria: Prisma só no repositório. Imports de `@prisma/client` e `.prisma/client` e `new PrismaClient` ficam em `api/src/repositories/`; isso centraliza a configuração e a fronteira de persistência. Exemplo em `kit-gates/violacoes/G12-prisma-outside-repository/`. |

Os exemplos seguem o formato `regra`/`cita` e arquivos `<nome>.ts.modelo` do kit. Para aplicá-los, rode `bash kit-gates/verificar.sh . "npm run gates" G11` ou substitua por `G12`. O kit exige árvore Git limpa e gates passando na linha de base.

Os imports são coletados pela AST do TypeScript sem remover imports somente de tipo. Isso cobre `import type`, specifiers `type`, `TSImportType`, `typeof import()`, `require()` e import dinâmico; resolução local cobre extensão omitida e `index.ts` de diretório. O ESLint desativa comentários inline para impedir supressões de lint.
