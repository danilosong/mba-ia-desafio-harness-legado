import { mkdir, readFile, writeFile, copyFile, access } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import {
  root, slug, composeProject, logDir, uploadDir, readState, saveState,
  run, runCapture, choosePort, startProcess, waitHttp, groupAlive, stopGroup,
} from './lib/common.mjs'

const state = { processes: {} }
const preexistingPids = new Set()
const apiDir = path.join(root, 'api')
const webDir = path.join(root, 'web')
let stage = 'dependency installation'

try {
Object.assign(state, await readState())
for (const processInfo of Object.values(state.processes ?? {})) if (processInfo?.pid) preexistingPids.add(processInfo.pid)
await mkdir(logDir, { recursive: true })
await mkdir(uploadDir, { recursive: true })

async function ensureDeps(dir) {
  const lock = path.join(dir, 'package-lock.json')
  const modules = path.join(dir, 'node_modules')
  let lockHash
  try { lockHash = createHash('sha256').update(await readFile(lock)).digest('hex') } catch { return }
  let oldHash
  try { oldHash = await readFile(path.join(modules, '.balcao-lock-hash'), 'utf8') } catch {}
  try { await access(modules) } catch { oldHash = '' }
  if ((oldHash ?? '').trim() !== lockHash) {
    await run('npm', ['ci'], { cwd: dir })
    await writeFile(path.join(modules, '.balcao-lock-hash'), `${lockHash}\n`)
  }
}

for (const dir of [apiDir, webDir, path.join(root, 'tools', 'gates')]) {
  try { await access(path.join(dir, 'package.json')) } catch { if (dir.endsWith('gates')) continue; throw new Error(`Falta ${dir}/package.json`) }
  await ensureDeps(dir)
}

stage = 'database startup'
const compose = ['compose', '-p', composeProject, '-f', path.join(root, 'docker-compose.yml')]
async function composeDbAlive() {
  try {
    const { stdout } = await runCapture('docker', [...compose, 'ps', '--status', 'running', '-q', 'db'])
    return Boolean(stdout.trim())
  } catch { return false }
}
const oldDbAlive = await composeDbAlive()
async function isHealthy(url) {
  try { return (await fetch(url)).status === 200 } catch { return false }
}
const serviceHealthy = { api: false, web: false }
for (const [name, oldUrl] of [['api', `http://localhost:${state.ports?.api ?? 4000}/api/health`], ['web', `http://localhost:${state.ports?.web ?? 5173}/`]]) {
  const old = state.processes?.[name]
  if (old?.pid) {
    serviceHealthy[name] = await isHealthy(oldUrl)
    if (!serviceHealthy[name] && groupAlive(old.pid)) {
      await stopGroup(old.pid)
      delete state.processes[name]
    }
  }
}
const dbPort = await choosePort(5432, state.ports?.db, oldDbAlive)
const apiPort = await choosePort(4000, state.ports?.api, serviceHealthy.api || groupAlive(state.processes?.api?.pid))
const webPort = await choosePort(5173, state.ports?.web, serviceHealthy.web || groupAlive(state.processes?.web?.pid))
const dbName = `balcao_${slug}`
state.ports = { db: dbPort, api: apiPort, web: webPort }
state.slug = slug
state.composeProject = composeProject
state.dbName = dbName
state.uploadDir = uploadDir
await saveState(state)

const envFile = path.join(apiDir, '.env')
try { await access(envFile) } catch { await copyFile(path.join(apiDir, '.env.example'), envFile) }
function upsertEnv(contents, values) {
  const lines = contents.split(/\r?\n/)
  const seen = new Set()
  const output = lines.map((line) => {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line)
    if (!match || !(match[1] in values)) return line
    seen.add(match[1]); return `${match[1]}=${values[match[1]]}`
  })
  for (const [key, value] of Object.entries(values)) if (!seen.has(key)) output.push(`${key}=${value}`)
  return `${output.filter((line, index, all) => !(index === all.length - 1 && line === '')).join('\n')}\n`
}
const apiUrl = `http://localhost:${apiPort}`
const frontUrl = `http://localhost:${webPort}`
const apiEnv = {
  DATABASE_URL: `postgresql://balcao:balcao@localhost:${dbPort}/${dbName}`,
  DATABASE_URL_TEST: `postgresql://balcao:balcao@localhost:${dbPort}/${dbName}_test`,
  PORT: String(apiPort), UPLOAD_DIR: uploadDir, CORS_ORIGIN: frontUrl,
}
const currentApiEnv = await readFile(envFile, 'utf8')
const previousApiValues = Object.fromEntries(Object.keys(apiEnv).map((key) => [key, new RegExp(`^${key}=(.*)$`, 'm').exec(currentApiEnv)?.[1]]))
const apiConfigChanged = Object.entries(apiEnv).some(([key, value]) => previousApiValues[key] !== value)
const webEnvPath = path.join(webDir, '.env.local')
const desiredWebEnv = `VITE_API_URL=${apiUrl}\nWEB_PORT=${webPort}\n`
const previousWebEnv = await readFile(webEnvPath, 'utf8').catch(() => '')
const webConfigChanged = previousWebEnv !== desiredWebEnv
await writeFile(envFile, upsertEnv(currentApiEnv, apiEnv), { mode: 0o600 })
await writeFile(webEnvPath, desiredWebEnv, { mode: 0o600 })

if (apiConfigChanged) {
  for (const name of ['api', 'worker']) {
    const old = state.processes?.[name]
    if (old?.pid) await stopGroup(old.pid)
    delete state.processes[name]
  }
  await saveState(state)
}
if (webConfigChanged) {
  const old = state.processes?.web
  if (old?.pid) await stopGroup(old.pid)
  delete state.processes.web
  await saveState(state)
}

stage = 'database startup'
await run('docker', [...compose, 'up', '-d', '--wait'], {
  env: { BALCAO_DB_PORT: String(dbPort), BALCAO_DB_NAME: dbName },
})
stage = 'Prisma client generation'
await run('npx', ['prisma', 'generate'], { cwd: apiDir })
stage = 'database migrations'
await run('npx', ['prisma', 'migrate', 'deploy'], { cwd: apiDir })
stage = 'database seed'
await run('npm', ['run', 'seed'], { cwd: apiDir })

async function managedProcess(name, command, args, cwd, env, url) {
  const old = state.processes?.[name]
  if (old?.pid && await isHealthy(url)) return old
  const entry = await startProcess(name, command, args, cwd, env, state)
  await waitHttp(url, entry.pid, entry.log)
  return entry
}
async function waitWorker(entry) {
  for (let elapsed = 0; elapsed < 2000; elapsed += 200) {
    if (!groupAlive(entry.pid)) {
      const log = await readFile(entry.log, 'utf8').catch(() => '')
      throw new Error(`Worker terminou durante a inicialização. Últimas linhas:\n${log.split('\n').slice(-30).join('\n')}`)
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}
stage = 'API startup'
await managedProcess('api', 'npm', ['run', 'dev'], apiDir, {}, `${apiUrl}/api/health`)
stage = 'worker startup'
const workerEntry = await startProcess('worker', 'npm', ['run', 'worker'], apiDir, {}, state)
await waitWorker(workerEntry)
stage = 'front startup'
await managedProcess('web', 'npm', ['run', 'dev'], webDir, {}, frontUrl)

stage = 'Git hook configuration'
let hookStatus = 'não aplicável (diretório sem Git)'
let isGitRepository = false
try {
  await runCapture('git', ['rev-parse', '--is-inside-work-tree'])
  isGitRepository = true
} catch {}
if (isGitRepository) {
  await runCapture('git', ['config', 'core.hooksPath', '.githooks'])
  const { stdout } = await runCapture('git', ['config', '--get', 'core.hooksPath'])
  if (stdout.trim() !== '.githooks') throw new Error('git config core.hooksPath não ficou em .githooks')
  hookStatus = 'ativo (.githooks)'
}

console.log(`Balcão no ar (cópia ${slug})`)
console.log(`  API:     ${apiUrl}`)
console.log(`  Front:   ${frontUrl}`)
console.log(`  Banco:   postgresql://balcao:balcao@localhost:${dbPort}/${dbName}`)
console.log(`  Anexos:  ${uploadDir}`)
console.log(`  Logs:    ${logDir}`)
console.log(`  Hook:    ${hookStatus}`)
console.log('  Derrubar: npm run down')
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  for (const processInfo of Object.values(state.processes ?? {})) {
    if (processInfo?.pid && !preexistingPids.has(processInfo.pid)) await stopGroup(processInfo.pid)
  }
  state.processes = Object.fromEntries(Object.entries(state.processes ?? {}).filter(([, processInfo]) => preexistingPids.has(processInfo?.pid)))
  await saveState(state).catch(() => {})
  console.error(`Falhou em ${stage}: ${message}`)
  console.error(`Veja os logs em ${logDir}`)
  process.exitCode = 1
}
