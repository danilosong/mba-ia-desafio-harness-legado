# Registro de incidentes

Cada ocorrência abaixo levou a uma proteção no harness.

## O worker ficou órfão depois de encerrar pelo nome

- **Agente:** Claude arquiteto.
- **O que aconteceu:** `pkill -f "tsx.*triage-worker"` encerrou parte da árvore `npm → sh → tsx → node`, mas deixou o worker vivo e consumindo a fila.
- **Prevenção:** `scripts/lib/common.mjs` inicia cada serviço em grupo de processos e `scripts/down.mjs` encerra o grupo identificado pelo estado da cópia e verifica se ainda está ativo. O uso documentado é `npm run down`.
- **Commit:** `5d3b6be`.

## Uma falha no início deixava processo sem PID registrado

- **Agente:** Codex B.
- **O que aconteceu:** `scripts/up.mjs` registrava o listener `spawn` depois de um `await`; o top-level await ficava sem resolução (saída 13) e a API podia ficar órfã, invisível para `down`.
- **Prevenção:** `scripts/lib/common.mjs` grava o PID logo após iniciar o processo e limpa o grupo se a inicialização falhar; `up.mjs` preserva o estado anterior na recuperação.
- **Commit:** `5d3b6be`.

## Docker perdia variáveis necessárias do ambiente

- **Agente:** Codex B.
- **O que aconteceu:** o spawn do Docker substituía o ambiente do processo sem `PATH` e `HOME`, podendo impedir a localização do executável em macOS.
- **Prevenção:** `scripts/lib/common.mjs` herda o ambiente do processo e acrescenta as variáveis específicas do Compose, em vez de substituí-lo.
- **Commit:** `5d3b6be`.

## Exemplos de G11 e G12 não provavam que as regras funcionavam

- **Agente:** Codex A.
- **O que aconteceu:** os exemplos próprios não tinham extensão `.ts` e apontavam para arquivos legados que já violavam a regra; assim, o kit podia aparentar sucesso sem detectar a nova violação.
- **Prevenção:** `kit-gates/violacoes/G11-*` e `G12-*` guardam exemplos `.ts.modelo` plantados em caminhos novos. O `kit-gates/verificar.sh` aplica-os numa linha de base verde e exige o ID e o arquivo na saída dos gates. A regra de trabalho está em `AGENTS.md`.
- **Commit:** `e5746bb`.

## G3 não localizava os testes que falhavam e sujava a árvore

- **Agente:** Codex A.
- **O que aconteceu:** Vitest 5 com `--reporter=json` escrevia o relatório em `api/.vitest/json/output.json`, não no stdout esperado pelo orquestrador; G3 não identificava os arquivos com falha e deixava artefato no repositório.
- **Prevenção:** `scripts/gates/vitest.mjs` grava o relatório com `--outputFile` num diretório temporário do sistema e o remove no `finally`.
- **Commit:** `e5746bb`.

## Um contorno local de sandbox foi parar no comando dos gates

- **Agente:** Codex A.
- **O que aconteceu:** uma configuração de cache usada para contornar o sandbox local foi embutida em `gates.mjs`, fazendo um detalhe do ambiente do agente afetar a execução normal do projeto.
- **Prevenção:** `scripts/gates.mjs` executa as ferramentas sem a variável de cache específica do sandbox; falhas de ambiente devem ser resolvidas no ambiente de execução, sem alterar o harness do produto.
- **Commit:** `e5746bb`.

## Falha de `prisma generate` parecia erro de tipo no código

- **Agente:** Codex A.
- **O que aconteceu:** o sandbox impediu a geração do Prisma Client e deixou o client como stub. A execução seguinte acusou falsamente ausência de `User` em `seed.ts` e repositórios, podendo levar um agente a alterar código correto.
- **Prevenção:** `scripts/gates.mjs` gera o Prisma Client antes de G1, G3 e G10. Se falhar, informa `GX api/prisma/schema.prisma` e não atribui os erros derivados ao código da API.
- **Commit:** `e5746bb`.

## O índice antigo ensinava comandos e caminhos inexistentes

- **Agente:** agentes que escreveram o legado (autores do `CLAUDE.md` original); erro detectado pelo Claude arquiteto ao executar os comandos documentados.
- **O que aconteceu:** `CLAUDE.md` dizia para usar `npm run migrate`, `api/src/controllers/`, `api/tests/` e Axios no front, além de sugerir `any` e matar processos por nome. O script não existe em nenhum `package.json` e as pastas não existem. Axios estava declarado, mas o front usava `fetch`; a dependência foi removida pelo gate G10 no commit `08fdecd`.
- **Prevenção:** `CLAUDE.md` agora encaminha ao índice curto `AGENTS.md`, com comandos e caminhos conferidos; os detalhes ficam no README e nos documentos de gates e incidentes.
- **Commit:** `PENDENTE-DOCS` — substituir pelo hash do commit desta documentação.
