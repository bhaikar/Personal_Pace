import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const json = path => JSON.parse(readFileSync(path, 'utf8'))
const pkg = json('package.json')
const { nativeVersionCode: code, minNativeVersionCode: minimum } = pkg
assert(Number.isSafeInteger(code) && Number.isSafeInteger(minimum) &&
  code >= minimum && minimum >= 2 && code <= 2100000000, 'Invalid native range')
const api = json('native/' + minimum + '.json')
const lock = json('package-lock.json').packages
const plugins = Object.keys(pkg.dependencies).filter(dep => {
  const meta = json('node_modules/' + dep + '/package.json')
  return Boolean(meta.capacitor?.android)
})
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const before = process.env.PACE_BEFORE
if (before && !/^0+$/.test(before)) {
  assert(/^[0-9a-f]{40}$/.test(before))
  const prev = JSON.parse(git('show', before + ':package.json'))
  const oldLock = JSON.parse(git('show', before + ':package-lock.json')).packages
  const changed = git('diff', '--name-only', before, 'HEAD').split('\n')
  const native = p => /^(android\/|capacitor\.config\.|assets\/)/.test(p)
  const dependency = p => /^node_modules\/@(capacitor(-community)?|capgo|capawesome)\//.test(p)
  const deps = [...new Set([...Object.keys(lock), ...Object.keys(oldLock)])]
  if (changed.some(native) || deps.some(p => dependency(p) && lock[p]?.version !== oldLock[p]?.version)) {
    assert(code > prev.nativeVersionCode, 'Native change requires versionCode bump and an APK release')
    assert(minimum >= code, 'Hold web updates for the new APK on a native change')
  }
  assert(code >= prev.nativeVersionCode, 'Native version cannot regress')
  assert(!changed.some(p => /^native\/\d+\.json$/.test(p) &&
    Number(p.slice(7, -5)) <= prev.nativeVersionCode), 'Released native API snapshots are immutable')
}
const config = ts.parseJsonConfigFileContent(json('tsconfig.json'), ts.sys, process.cwd())
const fixtures = new Map([
  ['fixture-plugin', "import { Camera } from '@capacitor/non-existent'"],
  ['fixture-method', "import { registerPlugin as use } from '@capacitor/core'; const bridge = use('WidgetBridge'); bridge.unavailableInPace()"],
  ['fixture-alias', "import { registerPlugin } from '@capacitor/core'; const w = registerPlugin('WidgetBridge'); const other = w; other.fake()"],
])
const host = ts.createCompilerHost(config.options)
const read = host.readFile.bind(host)
const probeRoot = process.cwd().replaceAll('\\', '/') + '/.guard-virtual/src/'
host.readFile = path => path.startsWith(probeRoot)
  ? fixtures.get(path.slice(probeRoot.length, -3)) : read(path)
const probes = [...fixtures.keys()].map(name => probeRoot + name + '.ts')
const program = ts.createProgram([...config.fileNames, ...probes], config.options, host)
const checker = program.getTypeChecker()
const bridges = new Map()
function validate(source) {
  if (source.isDeclarationFile || !source.fileName.replaceAll('\\', '/').includes('/src/') ||
      source.fileName.includes('node_modules')) return
  const fail = (node, reason) => {
    const pos = source.getLineAndCharacterOfPosition(node.getStart())
    throw Error(source.fileName + ':' + (pos.line + 1) + ' ' + reason + ' on native ' + minimum)
  }
  const registrars = new Set()
  function inspect(node) {
    if (ts.isImportSpecifier(node) && (node.propertyName ?? node.name).text === 'registerPlugin')
      registrars.add(checker.getSymbolAtLocation(node.name))
    if (ts.isStringLiteralLike(node) && (/^@(capacitor(-community)?|capgo|capawesome)\//.test(node.text)
        || plugins.some(dep => node.text === dep || node.text.startsWith(dep + '/')))
        && !api.plugins.includes(node.text)) fail(node, 'Unsupported plugin ' + node.text)
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        !ts.isStringLiteralLike(node.arguments[0])) fail(node, 'Dynamic import must use a literal')
    if (ts.isIdentifier(node) && registrars.has(checker.getSymbolAtLocation(node)) &&
        !ts.isImportSpecifier(node.parent)) {
      const call = node.parent
      if (!ts.isCallExpression(call) || !ts.isVariableDeclaration(call.parent) ||
          !ts.isIdentifier(call.parent.name) || !ts.isStringLiteral(call.arguments[0]))
        fail(node, 'Use direct bridge declarations')
      const name = call.arguments[0].text
      if (!Object.hasOwn(api.bridges, name)) fail(node, 'Unknown bridge ' + name)
      bridges.set(checker.getSymbolAtLocation(call.parent.name), name)
    }
    if (ts.isPropertyAccessExpression(node) && ['registerPlugin','Plugins','nativePromise','nativeCallback'].includes(node.name.text))
      fail(node, 'Use named registerPlugin imports')
    ts.forEachChild(node, inspect)
  }
  inspect(source)
  function check(node) {
    if (ts.isIdentifier(node) && !(ts.isVariableDeclaration(node.parent) && node.parent.name === node)) {
      const bridge = bridges.get(checker.getSymbolAtLocation(node))
      if (bridge) {
        const access = node.parent
        if (!ts.isPropertyAccessExpression(access) || access.expression !== node ||
            !api.bridges[bridge].includes(access.name.text))
          fail(node, 'Unsupported or indirect ' + bridge + ' access')
      }
    }
    ts.forEachChild(node, check)
  }
  check(source)
}
for (const source of program.getSourceFiles()) {
  if (!probes.includes(source.fileName)) validate(source)
}
for (const path of probes) {
  const fixture = program.getSourceFile(path)
  assert(fixture, 'Missing native API probe')
  assert.throws(() => validate(fixture), /Unsupported/, 'Compatibility guard did not reject ' + path)
}
console.log('Native API check passed for Android code ' + minimum)
