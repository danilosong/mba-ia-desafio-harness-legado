import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { gateResult, relative } from './shared.mjs'

const extensions = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts']
function walk(directory, output = []) {
  if (!existsSync(directory)) return output
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) walk(file, output)
    else if (extensions.some(ext => file.endsWith(ext))) output.push(file)
  }
  return output
}
function sourceImports(ts, file) {
  const text = readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const imports = []
  const visit = node => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text)
    if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteral(node.arguments[0]) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require')) {
      imports.push(node.arguments[0].text)
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      imports.push(node.argument.literal.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { text, source, imports }
}
function resolveImport(file, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = path.resolve(path.dirname(file), specifier)
  const options = [base, ...extensions.map(ext => base + ext), ...extensions.map(ext => path.join(base, `index${ext}`))]
  return options.find(existsSync) || base
}
function isWithin(root, file, directory) {
  if (!file) return false
  const rel = relative(root, file)
  return rel === directory || rel.startsWith(`${directory}/`)
}
function envReference(ts, node) {
  const text = node.getText()
  // Optional chaining is represented as a property/element access in the TS AST too.
  if (ts.isPropertyAccessExpression(node) && node.name.text === 'env') {
    const expr = node.expression.getText()
    if (expr === 'process' || expr === 'global.process' || expr === 'globalThis.process' || expr === 'import.meta') return true
  }
  if (ts.isElementAccessExpression(node) && node.argumentExpression &&
      (node.argumentExpression.getText().replaceAll(/["']/g, '') === 'env') &&
      ['process', 'global.process', 'globalThis.process', 'import.meta'].includes(node.expression.getText())) return true
  if (ts.isVariableDeclaration(node) && node.initializer &&
      ts.isObjectBindingPattern(node.name) && ['process', 'import.meta'].includes(node.initializer.getText())) {
    if (node.name.elements.some(e => e.propertyName?.getText().replaceAll(/["']/g, '') === 'env' || e.name.getText() === 'env')) return true
  }
  if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier) &&
      ['process', 'node:process'].includes(node.moduleSpecifier.text)) {
    if (!node.importClause || !node.importClause.namedBindings || ts.isNamedImports(node.importClause.namedBindings)) return true
  }
  return text === 'import.meta.env'
}
function hasEnvAccess(ts, source) {
  let found = false
  const visit = node => { if (envReference(ts, node)) found = true; ts.forEachChild(node, visit) }
  visit(source)
  return found
}
function runImportsGate(root, ts, files, add, enabled) {
  let found = 0
  for (const file of files) {
    const rel = relative(root, file)
    const { text, source, imports } = sourceImports(ts, file)
    const apiFile = isWithin(root, file, 'api/src')
    const webFile = isWithin(root, file, 'web/src')
    const webConfig = isWithin(root, file, 'web') && !webFile
    if (enabled('G1') && /@ts-(?:ignore|expect-error|nocheck)/.test(text)) { add('G1', rel); found++ }
    if (enabled('G2') && /eslint-disable/.test(text) && (apiFile || webFile)) { add('G2', rel); found++ }
    if (enabled('G5') && apiFile && !isWithin(root, file, 'api/src/config') && hasEnvAccess(ts, source)) { add('G5', rel); found++ }
    if (enabled('G5') && webFile && !isWithin(root, file, 'web/src/config') && hasEnvAccess(ts, source)) { add('G5', rel); found++ }
    const inAllowedConfig = (apiFile && isWithin(root, file, 'api/src/config')) ||
      (webFile && isWithin(root, file, 'web/src/config'))
    if (enabled('G11') && (apiFile || webFile) && !inAllowedConfig) {
      if (/localhost|127\.0\.0\.1|0\.0\.0\.0|http:\/\/[^\s'"`]+:\d+|(?:^|[^\d])(?:4000|5173|5432)(?:[^\d]|$)|\/tmp\//.test(text)) {
        add('G11', rel); found++
      }
    }
    if (enabled('G12') && apiFile && !isWithin(root, file, 'api/src/repositories') && /\bnew\s+PrismaClient\b/.test(text)) {
      add('G12', rel); found++
    }
    for (const specifier of imports) {
      const target = resolveImport(file, specifier)
      const prisma = /^@prisma\/client(?:\/|$)|^\.prisma\/client(?:\/|$)/.test(specifier)
      if (enabled('G4') && apiFile && isWithin(root, file, 'api/src/http') &&
          (prisma || isWithin(root, target, 'api/src/repositories'))) { add('G4', rel); found++ }
      if (enabled('G6') && apiFile && isWithin(root, file, 'api/src/services') &&
          (/^(?:@types\/)?(?:express|multer)(?:\/|$)/.test(specifier) || isWithin(root, target, 'api/src/http'))) {
        add('G6', rel); found++
      }
      if (enabled('G7') && /^openai(?:\/|$)/.test(specifier) && !isWithin(root, file, 'api/src/integrations')) { add('G7', rel); found++ }
      if (enabled('G8') && (webFile || webConfig)) {
        if (target && isWithin(root, target, 'api')) { add('G8', rel); found++ }
      }
      if (enabled('G12') && apiFile && !isWithin(root, file, 'api/src/repositories') && prisma) { add('G12', rel); found++ }
    }
  }
  return found
}

export async function checkImports(root, add, enabled) {
  const rules = ['G1', 'G2', 'G4', 'G5', 'G6', 'G7', 'G8', 'G11', 'G12'].filter(enabled)
  let ts
  try {
    ts = await import(new URL(`file://${path.join(root, 'api/node_modules/typescript/lib/typescript.js')}`))
  } catch (error) {
    add('GX', 'api/node_modules/typescript', String(error))
    for (const rule of rules) gateResult(`${rule} imports AST`, false)
    return false
  }
  const webRootFiles = readdirSync(path.join(root, 'web'), { withFileTypes: true })
    .filter(entry => entry.isFile() && /\.(?:ts|tsx|mts|cts)$/.test(entry.name))
    .map(entry => path.join(root, 'web', entry.name))
  const all = [...walk(path.join(root, 'api/src')), ...walk(path.join(root, 'web/src')), ...webRootFiles]
  const counts = new Map(rules.map(rule => [rule, 0]))
  const record = (id, file, explanation) => {
    if (counts.has(id)) counts.set(id, counts.get(id) + 1)
    add(id, file, explanation)
  }
  runImportsGate(root, ts.default || ts, all, record, enabled)
  for (const rule of rules) gateResult(`${rule} source scan`, counts.get(rule) === 0)
  return [...counts.values()].every(count => count === 0)
}
