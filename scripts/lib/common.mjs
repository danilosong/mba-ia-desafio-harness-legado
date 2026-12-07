import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const realRoot = await import('node:fs/promises').then(({ realpath }) => realpath(root))
const baseSlug = path.basename(root).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'balcao'
export const slug = `${baseSlug}_${createHash('sha1').update(realRoot).digest('hex').slice(0, 6)}`
export const composeProject = `balcao_${slug}`
export const stateDir = path.join(root, '.balcao')
export const statePath = path.join(stateDir, 'state.json')
export const logDir = path.join(stateDir, 'logs')
export const uploadDir = path.join(stateDir, 'uploads')

export async function readState() {
  try { return JSON.parse(await readFile(statePath, 'utf8')) } catch { return { processes: {} } }
}

export async function saveState(state) {
  await mkdir(stateDir, { recursive: true })
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
}

export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit', ...options, env: { ...process.env, ...options.env } })
    child.once('error', reject)
    child.once('close', (code, signal) => code === 0 ? resolve() : reject(new Error(`${command} ${args.join(' ')} terminou (${signal || code})`)))
  })
}

export function runCapture(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], ...options, env: { ...process.env, ...options.env } })
    let stdout = ''; let stderr = ''
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.once('error', reject)
    child.once('close', (code) => code === 0 ? resolve({ stdout, stderr }) : reject(new Error(stderr || `${command} terminou (${code})`)))
  })
}

export function groupAlive(pid) {
  try { process.kill(-pid, 0); return true } catch (error) { return error.code === 'EPERM' }
}

async function canBind(port, host, optional = false) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', (error) => resolve(optional && ['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(error.code) ? null : false))
    server.listen({ host, port, exclusive: true }, () => server.close(() => resolve(true)))
  })
}

async function canConnect(port, host, optional = false) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    const timeout = setTimeout(() => { socket.destroy(); resolve(false) }, 250)
    socket.once('connect', () => { clearTimeout(timeout); socket.destroy(); resolve(true) })
    socket.once('error', (error) => {
      clearTimeout(timeout)
      resolve(optional && ['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(error.code) ? null : false)
    })
  })
}

export async function portAvailable(port) {
  for (const host of ['0.0.0.0', '127.0.0.1']) if (!(await canBind(port, host))) return false
  for (const host of ['::', '::1']) {
    const result = await canBind(port, host, true)
    if (result === false) return false
  }
  for (const host of ['127.0.0.1', '::1']) {
    const result = await canConnect(port, host, host === '::1')
    if (result === true) return false
  }
  return true
}

export async function choosePort(start, previous, ownedAlive = false) {
  if (Number.isInteger(previous) && (ownedAlive || await portAvailable(previous))) return previous
  for (let port = start; port < 65536; port += 1) if (await portAvailable(port)) return port
  throw new Error(`Nenhuma porta livre a partir de ${start}`)
}

export async function waitHttp(url, pid, logPath, expectedStatus = 200) {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    if (!groupAlive(pid)) {
      const { readFile } = await import('node:fs/promises')
      const log = await readFile(logPath, 'utf8').catch(() => '')
      throw new Error(`Processo terminou antes de responder em ${url}. Últimas linhas:\n${log.split('\n').slice(-30).join('\n')}`)
    }
    try { const response = await fetch(url); if (response.status === expectedStatus) return } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  const log = await readFile(logPath, 'utf8').catch(() => '')
  throw new Error(`Timeout aguardando ${url}. Últimas linhas:\n${log.split('\n').slice(-30).join('\n')}`)
}

export async function startProcess(name, command, args, cwd, env, state) {
  const prior = state.processes?.[name]
  if (prior?.pid && groupAlive(prior.pid)) return prior
  await mkdir(logDir, { recursive: true })
  const logPath = path.join(logDir, `${name}.log`)
  const { open } = await import('node:fs/promises')
  const log = await open(logPath, 'a')
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, detached: true, stdio: ['ignore', log.fd, log.fd] })
  let spawnError
  const spawned = new Promise((resolve) => {
    child.once('spawn', () => resolve())
    child.once('error', (error) => { spawnError = error; resolve() })
  })
  const entry = { pid: child.pid, command, args, cwd, log: logPath, startedAt: new Date().toISOString() }
  state.processes ??= {}
  state.processes[name] = entry
  const save = saveState(state)
  child.unref()
  await Promise.all([log.close(), save, spawned])
  if (spawnError) {
    delete state.processes[name]
    await saveState(state)
    throw spawnError
  }
  return entry
}

export async function stopGroup(pid, timeoutMs = 5000) {
  if (!groupAlive(pid)) return
  try { process.kill(-pid, 'SIGTERM') } catch {}
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline && groupAlive(pid)) await sleep(100)
  if (groupAlive(pid)) { try { process.kill(-pid, 'SIGKILL') } catch {} }
  const finalDeadline = Date.now() + 1500
  while (Date.now() < finalDeadline && groupAlive(pid)) await sleep(100)
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
