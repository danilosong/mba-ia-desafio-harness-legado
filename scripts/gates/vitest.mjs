import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gateResult, relative, run } from './shared.mjs'

export function checkVitest(root, add, prismaReady = true) {
  if (!prismaReady) {
    gateResult('G3 vitest api skipped (Prisma generation failed)', false)
    return false
  }
  const cwd = path.join(root, 'api')
  const temp = mkdtempSync(path.join(os.tmpdir(), 'balcao-vitest-'))
  const output = path.join(temp, 'report.json')
  const bin = path.join(cwd, 'node_modules/.bin/vitest')
  const result = run(bin, ['run', '--reporter=json', `--outputFile=${output}`], cwd)
  let parsed = false
  let failures = 0
  try {
    const report = JSON.parse(readFileSync(output, 'utf8'))
    parsed = true
    for (const test of report.testResults || []) {
      if (test.status === 'passed') continue
      add('G3', relative(root, path.resolve(cwd, test.name)))
      failures++
    }
  } catch {
    // A missing or malformed report is a tool failure, not a test failure.
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
  if (result.status !== 0 && failures === 0) add('GX', 'api/vitest.config.mts', result.stderr || result.stdout)
  const ok = result.status === 0 && parsed
  gateResult('G3 vitest api', ok)
  return ok
}
