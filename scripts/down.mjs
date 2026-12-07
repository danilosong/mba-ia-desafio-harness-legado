import { rm } from 'node:fs/promises'
import path from 'node:path'
import { root, readState, saveState, groupAlive, run, uploadDir, stopGroup } from './lib/common.mjs'

const purge = process.argv.includes('--purge')
const state = await readState()
for (const [name, processInfo] of Object.entries(state.processes ?? {}).reverse()) {
  const pid = processInfo?.pid
  if (!groupAlive(pid)) continue
  await stopGroup(pid)
  if (groupAlive(pid)) console.warn(`Aviso: grupo de ${name} (pid ${pid}) ainda aparece ativo`)
}
state.processes = {}
if (state.composeProject) {
  await run('docker', ['compose', '-p', state.composeProject, '-f', path.join(root, 'docker-compose.yml'), 'down', ...(purge ? ['-v'] : [])]).catch((error) => {
    if (!/no configuration file|not found|Cannot connect|docker daemon/i.test(error.message)) throw error
  })
}
if (purge) {
  await rm(uploadDir, { recursive: true, force: true })
}
await saveState(state)
console.log(purge ? 'Balcão derrubado e dados locais removidos.' : 'Balcão derrubado; volume do banco preservado.')
