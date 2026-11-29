import { applyExclusions, normalizePath } from './exclude'
import { MODEL_EOL } from './models'
import type { Artifact, ArtifactKind, Confidence, Product, SourceFile } from './types'

type Emit = (product: Product, cycle: string, line: number, raw: string, kind?: ArtifactKind, confidence?: Confidence) => void
const major = /^\s*v?(\d+)(?=[.\s-]|$)/i
const minor = /^\s*v?(\d+\.\d+)(?=[.\s-]|$)/i
const version = (input: string, pattern: RegExp) => pattern.exec(input)?.[1] ?? ''
const versionToken = /v?\d+(?:\.[\dx]+)*/i

const toolProducts: Record<string, [Product, RegExp]> = {
  nodejs: ['nodejs', major], node: ['nodejs', major], python: ['python', minor],
  ruby: ['ruby', minor], golang: ['go', minor],
}
const images: Record<string, [Product, RegExp]> = {
  node: ['nodejs', major], python: ['python', minor], golang: ['go', minor],
  ruby: ['ruby', minor], ubuntu: ['ubuntu', minor], debian: ['debian', major],
  amazonlinux: ['amazon-linux', /^(\d+(?:\.\d+)?)/], openjdk: ['oracle-jdk', major],
  'eclipse-temurin': ['oracle-jdk', major],
}
const lambdaRuntime = /^(?:nodejs\d+\.x|python\d+\.\d+|dotnet(?:core)?\d+(?:\.\d+)?|java\d+(?:\.al2)?|ruby\d+\.\d+|go1\.x|provided(?:\.al(?:2|2023))?)$/
const kindRank: Record<ArtifactKind, number> = {
  runtime: 5, 'base-image': 4, 'ci-runner': 3, sdk: 2, model: 1,
}
const modelPatterns = MODEL_EOL.map((model) => ({
  id: model.id,
  pattern: new RegExp('(?<![\\w-])(?:' + [model.id, ...model.aliases]
    .map((name) => name.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w-])'),
}))

function emitJson(content: string, name: string, emit: Emit) {
  try { JSON.parse(content) } catch { return }

  // Tokenize validated JSON to retain source offsets while distinguishing nested keys.
  const tokens = [...content.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]:,]|[^{}\s[\]:,"]+/g)]
  let cursor = 0
  const fields = name === 'global.json'
    ? new Map([['sdk.version', ['dotnet', minor] as const]])
    : new Map([['engines.node', ['nodejs', major] as const], ['volta.node', ['nodejs', major] as const]])
  function visit(path: string[]) {
    const token = tokens[cursor++]
    if (!token) return
    if (token[0] === '{') {
      while (tokens[cursor] && tokens[cursor]?.[0] !== '}') {
        const key = JSON.parse(tokens[cursor++]![0]) as string
        const start = tokens[cursor - 1]!.index
        cursor++
        const child = [...path, key]
        const value = tokens[cursor]
        const field = fields.get(child.join('.'))
        if (field && child.length === 2 && value?.[0].startsWith('"')) {
          const raw = content.slice(start, value.index + value[0].length)
          const line = content.slice(0, value.index).split('\n').length
          emit(field[0], version(String(JSON.parse(value[0]).match(versionToken)?.[0] ?? ''), field[1]), line, raw, name === 'global.json' ? 'sdk' : 'runtime')
        }
        visit(child)
        if (tokens[cursor]?.[0] === ',') cursor++
      }
      cursor++
    } else if (token[0] === '[') {
      while (tokens[cursor] && tokens[cursor]?.[0] !== ']') {
        visit([...path, '[]'])
        if (tokens[cursor]?.[0] === ',') cursor++
      }
      cursor++
    }
  }
  visit([])
}

function emitWorkflow(lines: string[], emit: Emit) {
  let setup: 'node' | 'python' | undefined
  let stepIndent = 0
  lines.forEach((raw, index) => {
    const runner = /^\s+runs-on:\s*['"]?(ubuntu|debian)-([\d.]+)(?=['"\s#]|$)/.exec(raw)
    if (runner) emit(runner[1] === 'debian' ? 'debian' : 'ubuntu', runner[2]!, index + 1, raw.trim(), 'ci-runner')
    const step = /^(\s*)-\s+(.*)$/.exec(raw)
    if (step) {
      stepIndent = step[1]!.length
      setup = undefined
    }
    if (raw.trim() && raw.trimStart() === raw && !step) setup = undefined
    const action = /^\s*(?:-\s*)?uses:\s*['"]?actions\/setup-(node|python)@/.exec(raw)
    if (action) setup = action[1] === 'node' ? 'node' : 'python'
    const input = /^\s*(node|python)-version:\s*['"]?(v?\d+(?:\.[\dx]+)*)/.exec(raw)
    if (setup && input?.[1] === setup && raw.length - raw.trimStart().length > stepIndent) {
      emit(setup === 'node' ? 'nodejs' : 'python', version(input[2]!, setup === 'node' ? major : minor), index + 1, raw.trim())
    }
  })
}

function cdkRuntime(value: string): string | undefined {
  const fixed: Record<string, string> = { PROVIDED_AL2023: 'provided.al2023', PROVIDED: 'provided', PROVIDED_AL2: 'provided.al2', GO_1_X: 'go1.x' }
  if (Object.hasOwn(fixed, value)) return fixed[value]
  const node = /^NODEJS_(\d+)_X$/.exec(value)
  if (node) return 'nodejs' + node[1] + '.x'
  const dotted = /^(PYTHON|RUBY)_(\d+)_(\d+)$/.exec(value)
  if (dotted) return dotted[1]!.toLowerCase() + dotted[2] + '.' + dotted[3]
  const plain = /^(DOTNET|JAVA)_(\d+)$/.exec(value)
  if (plain) return plain[1]!.toLowerCase() + plain[2]
}

function emitDeclarativeLine(path: string, name: string, raw: string, line: number, emit: Emit) {
  const value = raw.trim()
  if (!value || /^(?:#|\/\/|;)/.test(value)) return

  if (/^Dockerfile(?:\..+)?$|\.dockerfile$/i.test(name)) {
    const command = /^FROM\s+(?:--platform=\S+\s+)?(\S+)/i.exec(value)?.[1]
    const reference = command?.split('@')[0]?.split('/').at(-1)
    const image = /^([^:]+):(.+)$/.exec(reference ?? '')
    if (image && Object.hasOwn(images, image[1]!)) {
      const [product, pattern] = images[image[1]!]!
      emit(product, version(image[2]!, pattern), line, value, 'base-image')
    }
  } else if (/^(?:serverless|template)\.ya?ml$/.test(name) || name.endsWith('.tf')) {
    const match = /^(?:-\s*)?runtime\s*[:=]\s*['"]?([\w.]+)(?=['"\s#]|$)/i.exec(value)
    if (match && lambdaRuntime.test(match[1]!)) emit('aws-lambda', match[1]!, line, value)
  } else if (/\.tsx?$/.test(name)) {
    for (const match of value.matchAll(/\bRuntime\.([A-Z0-9_]+)/g)) {
      const cycle = cdkRuntime(match[1]!)
      if (cycle) emit('aws-lambda', cycle, line, match[0])
    }
  } else if (['.nvmrc', '.node-version', '.python-version'].includes(name)) {
    const python = name === '.python-version'
    emit(python ? 'python' : 'nodejs', version(value, python ? minor : major), line, value)
  } else if (name === '.tool-versions' || name === 'mise.toml') {
    const match = name === '.tool-versions'
      ? /^(\w+)\s+(\S+)/.exec(value)
      : /^(\w+)\s*=\s*['"]([^'"]+)/.exec(value)
    if (match && Object.hasOwn(toolProducts, match[1]!)) {
      const [product, pattern] = toolProducts[match[1]!]!
      emit(product, version(match[2]!, pattern), line, value)
    }
  } else if (name === 'Pipfile' || name === 'pyproject.toml') {
    const match = (name === 'Pipfile' ? /^python_version\s*=\s*['"](\d+\.\d+)/ : /^requires-python\s*=\s*['"]\s*>=\s*(\d+\.\d+)/).exec(value)
    if (match) emit('python', match[1]!, line, value, 'runtime', name === 'Pipfile' ? 'high' : 'medium')
  } else if (name === 'go.mod' || name === 'Gemfile') {
    const go = name === 'go.mod'
    const match = (go ? /^go\s+(\d+\.\d+)/ : /^ruby\s+['"](\d+\.\d+)/).exec(value)
    if (match) emit(go ? 'go' : 'ruby', match[1]!, line, value)
  }

  if (/\.(js|ts|py|rb|go|json|ya?ml|env|toml)$/.test(path)) {
    for (const { id, pattern } of modelPatterns) {
      const match = pattern.exec(raw)
      if (match) emit('ai-model', id, line, match[0], 'model')
    }
  }
}

function merge(artifacts: Artifact[]): Artifact[] {
  const grouped = new Map<string, Artifact>()
  for (const artifact of artifacts) {
    const key = artifact.product + '@' + artifact.cycle
    const previous = grouped.get(key)
    if (!previous) {
      grouped.set(key, artifact)
      continue
    }
    previous.raw.push(...artifact.raw)
    previous.usages.push(...artifact.usages)
    if (kindRank[artifact.kind] > kindRank[previous.kind]) previous.kind = artifact.kind
    if (artifact.confidence === 'high') previous.confidence = 'high'
  }
  return [...grouped.values()].map((artifact) => {
    artifact.usages.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
    return artifact
  })
}

function readDeclarations(file: SourceFile): Artifact[] {
  const path = normalizePath(file.path)
  const name = path.split('/').at(-1) ?? ''
  const artifacts: Artifact[] = []
  const emit: Emit = (product, cycle, line, raw, kind = 'runtime', confidence = 'high') => {
    if (cycle) artifacts.push({ product, cycle, raw: [raw], kind, confidence, usages: [{ file: path, line }] })
  }
  if (name === 'package.json' || name === 'global.json') emitJson(file.content, name, emit)
  const lines = file.content.split(/\r?\n/)
  if (/(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/.test(path)) emitWorkflow(lines, emit)
  lines.forEach((line, index) => emitDeclarativeLine(path, name, line, index + 1, emit))
  return artifacts
}

export function extractArtifacts(files: SourceFile[]): Artifact[] {
  return merge(applyExclusions(files).flatMap(readDeclarations))
}
export function extractFromFile(file: SourceFile): Artifact[] {
  return extractArtifacts([file])
}
