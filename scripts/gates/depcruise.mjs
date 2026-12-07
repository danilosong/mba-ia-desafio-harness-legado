import path from 'node:path'
import { gateResult, run } from './shared.mjs'

export function checkCycles(root, add) {
  const bin = path.join(root, 'tools/gates/node_modules/.bin/depcruise')
  const config = path.join(root, 'tools/gates/dependency-cruiser.cjs')
  let ok = true
  for (const pkg of ['api', 'web']) {
    const result = run(bin, ['--config', config, '--output-type', 'json', `${pkg}/src`], root)
    const before = add.count()
    try {
      const report = JSON.parse(result.stdout)
      for (const module of report.modules || []) {
        if (!module.source.startsWith(`${pkg}/src/`)) continue
        if ((module.dependencies || []).some(edge => edge.circular)) add('G9', module.source)
      }
      if (result.status !== 0 && add.count() === before) add('GX', config, result.stderr || result.stdout)
    } catch {
      add('GX', config, result.stderr || result.stdout)
    }
    if (add.count() > before) ok = false
  }
  gateResult('G9 dependency-cruiser', ok)
  return ok
}
