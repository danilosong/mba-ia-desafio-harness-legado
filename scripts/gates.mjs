import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { run } from './gates/shared.mjs'
import { checkTsc } from './gates/tsc.mjs'
import { checkEslint } from './gates/eslint.mjs'
import { checkVitest } from './gates/vitest.mjs'
import { checkImports } from './gates/imports.mjs'
import { checkCycles } from './gates/depcruise.mjs'
import { checkKnip } from './gates/knip.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const violations = new Map()
const add = (id, file, explanation = '') => {
  const line = `${id} ${file}`
  violations.set(line, explanation)
}
add.count = () => violations.size
const onlyIndex = process.argv.indexOf('--only')
const only = onlyIndex < 0 ? null : new Set((process.argv[onlyIndex + 1] || '').split(',').filter(Boolean))
const enabled = id => !only || only.has(id)

// Install only when dependencies are absent; each npm invocation keeps its package cwd.
if (!existsSync(path.join(root, 'tools/gates/node_modules'))) {
  const result = run('npm', ['ci'], path.join(root, 'tools/gates'))
  if (result.status !== 0) add('GX', 'tools/gates/package-lock.json', result.stderr || result.stdout)
}
for (const pkg of ['api', 'web']) {
  if (existsSync(path.join(root, pkg, 'node_modules'))) continue
  const result = run('npm', ['ci'], path.join(root, pkg))
  if (result.status !== 0) add('GX', `${pkg}/package-lock.json`, result.stderr || result.stdout)
}

let prismaReady = true
if (['G1', 'G3', 'G10'].some(enabled)) {
  const apiDir = path.join(root, 'api')
  const prisma = path.join(apiDir, 'node_modules/.bin/prisma')
  const generated = run(prisma, ['generate'], apiDir)
  prismaReady = generated.status === 0
  console.log(`== Prisma generate api ${prismaReady ? 'ok' : 'falhou'}`)
  if (!prismaReady) {
    add('GX', 'api/prisma/schema.prisma', generated.stderr || generated.stdout || generated.error?.message || 'prisma generate falhou sem saída')
  }
}

if (enabled('G1')) checkTsc(root, add, prismaReady)
if (enabled('G2')) checkEslint(root, add)
if (enabled('G3')) checkVitest(root, add, prismaReady)
if (['G1', 'G2', 'G4', 'G5', 'G6', 'G7', 'G8', 'G11', 'G12'].some(enabled)) await checkImports(root, add, enabled)
if (enabled('G9')) checkCycles(root, add)
if (enabled('G10')) checkKnip(root, add, prismaReady)

const lines = [...violations.keys()].sort()
console.log('\n=== Violações ===')
for (const line of lines) {
  const explanation = violations.get(line)
  if (explanation) console.log(`  Erro da ferramenta: ${explanation.trim().split(/\r?\n/)[0]}`)
  console.log(line)
}
process.exitCode = lines.length ? 1 : 0
