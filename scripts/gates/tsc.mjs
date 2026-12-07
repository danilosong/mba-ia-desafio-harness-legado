import path from 'node:path'
import { gateResult, relative, run } from './shared.mjs'

export function checkTsc(root, add, prismaReady = true) {
  let ok = true
  for (const pkg of ['api', 'web']) {
    if (pkg === 'api' && !prismaReady) {
      console.log('== G1 tsc api skipped (Prisma generation failed)')
      ok = false
      continue
    }
    const cwd = path.join(root, pkg)
    const bin = path.join(cwd, 'node_modules/.bin/tsc')
    const result = run(bin, ['--noEmit', '-p', 'tsconfig.json'], cwd)
    const before = add.count()
    if (result.status !== 0) {
      // tsc paths are relative to the package cwd, so prefix the package explicitly.
      for (const match of result.stdout.matchAll(/^([^(:]+\.(?:tsx?|mts|cts))\(\d+,\d+\): error TS/gm)) {
        add('G1', `${pkg}/${match[1]}`)
      }
      if (add.count() === before) add('GX', `${pkg}/tsconfig.json`, result.stderr || result.stdout)
      ok = false
    }
  }
  gateResult('G1 tsc api+web', ok)
  return ok
}
