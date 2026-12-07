import path from 'node:path'
import { gateResult, relative, run } from './shared.mjs'

export function checkEslint(root, add) {
  const config = path.join(root, 'tools/gates/eslint.config.mjs')
  const bin = path.join(root, 'tools/gates/node_modules/.bin/eslint')
  const paths = ['api/src', 'api/prisma', 'api/test', 'web/src', 'web/vite.config.ts']
  let ok = true
  const before = add.count()
  const result = run(bin, ['--config', config, '--format', 'json', '--max-warnings', '0', ...paths], root)
  try {
    const reports = JSON.parse(result.stdout)
    for (const report of reports) {
      if (!report.errorCount && !report.warningCount) continue
      add('G2', relative(root, report.filePath))
    }
  } catch {
    if (result.status !== 0) add('GX', 'tools/gates/eslint.config.mjs', result.stderr || result.stdout)
  }
  if (result.status !== 0) ok = false
  // Text checks cover suppressions in files even when ESLint does not parse them.
  void before
  gateResult('G2 eslint', ok)
  return ok
}
