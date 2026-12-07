import { spawnSync } from 'node:child_process'
import path from 'node:path'

export function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
  return {
    ...result,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  }
}

export function relative(root, filename) {
  return path.relative(root, filename).split(path.sep).join('/')
}

export function gateResult(id, ok) {
  console.log(`== ${id} ${ok ? 'ok' : 'falhou'}`)
}
