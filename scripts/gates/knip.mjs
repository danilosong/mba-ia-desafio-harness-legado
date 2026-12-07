import path from 'node:path'
import { gateResult, run } from './shared.mjs'

export function checkKnip(root, add, prismaReady = true) {
  const bin = path.join(root, 'tools/gates/node_modules/.bin/knip')
  let ok = true
  for (const pkg of ['api', 'web']) {
    if (pkg === 'api' && !prismaReady) {
      console.log('== G10 knip api skipped (Prisma generation failed)')
      ok = false
      continue
    }
    const cwd = path.join(root, pkg)
    const result = run(bin, ['--config', 'knip.json', '--reporter', 'json'], cwd)
    const before = add.count()
    try {
      const report = JSON.parse(result.stdout)
      for (const file of report.files || []) add('G10', `${pkg}/${file}`)
      for (const issue of report.issues || []) {
        for (const group of ['dependencies', 'devDependencies', 'optionalPeerDependencies']) {
          for (const dependency of issue[group] || []) add('G10', `${pkg}/${issue.file} ${dependency.name}`)
        }
        for (const group of ['exports', 'types', 'enumMembers']) {
          const values = issue[group]
          if (Array.isArray(values) ? values.length : values && Object.keys(values).length) add('G10', `${pkg}/${issue.file}`)
        }
        for (const dependency of issue.unlisted || []) add('G10', `${pkg}/${issue.file} ${dependency.name}`)
      }
      if (result.status !== 0 && add.count() === before) add('GX', `${pkg}/knip.json`, result.stderr || result.stdout)
    } catch {
      add('GX', `${pkg}/knip.json`, result.stderr || result.stdout)
    }
    if (add.count() > before) ok = false
  }
  gateResult('G10 knip', ok)
  return ok
}
