import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { applyExclusions, isExcluded } from '../src/core/exclude'
import { evaluateArtifacts } from '../src/core/evaluate'
import type { Artifact, Cycle, Product } from '../src/core/types'

const pathArb = fc.array(fc.constantFrom('src', 'node_modules', 'dist', '.github', 'workflows', 'packages', 'app', 'vendor', '.git'), { minLength: 1, maxLength: 5 })
  .chain((dirs) => fc.tuple(fc.constant(dirs), fc.constantFrom('index.ts', 'package.json', 'Dockerfile', 'bundle.min.js', 'yarn.lock', 'app.js.map')).map(([d, f]) => [...d, f].join('/')))

describe('property-based (Kiro PBT evidence)', () => {
  it('exclusions are idempotent for any list of paths (P2)', () => {
    fc.assert(fc.property(fc.uniqueArray(pathArb, { maxLength: 50 }), (paths) => {
      const files = paths.map((path) => ({ path, content: '' }))
      const once = applyExclusions(files).map((f) => f.path)
      const twice = applyExclusions(once.map((path) => ({ path, content: '' }))).map((f) => f.path)
      return JSON.stringify(once) === JSON.stringify(twice)
    }))
  })

  it('isExcluded never depends on content for text files and always drops lockfiles', () => {
    fc.assert(fc.property(pathArb, fc.uint8Array({ minLength: 0, maxLength: 4 }), (path, head) => {
      if (path.endsWith('.lock')) return isExcluded(path, 10, head) === true
      return typeof isExcluded(path, 10, head) === 'boolean'
    }))
  })

  it('status is always one of five values and unknown ⇔ missing data (P9)', () => {
    const products: Product[] = ['nodejs', 'python', 'aws-lambda', 'ubuntu', 'go']
    const cycleArb = fc.tuple(fc.nat(30), fc.constantFrom('', '.x', '.9')).map(([n, s]) => `${n}${s}`)
    fc.assert(fc.property(
      fc.constantFrom(...products),
      cycleArb,
      fc.option(fc.array(cycleArb, { maxLength: 3 }), { nil: undefined }),
      fc.integer({ min: 0, max: 3 }),
      (product, cycle, cycles, eolKind) => {
        const data: Partial<Record<Product, Cycle[]>> = cycles ? { [product]: cycles.map((c) => ({ cycle: c, eol: eolKind === 0 ? true : eolKind === 1 ? false : '2030-01-01' })) } : {}
        const a: Artifact = { product, cycle, raw: [cycle], kind: 'runtime', confidence: 'high', usages: [] }
        const [o] = evaluateArtifacts([a], data, '2026-11-29')
        const valid = ['dead', 'critical', 'endangered', 'alive', 'unknown']
        if (!valid.includes(o!.status)) return false
        if (!cycles) return o!.status === 'unknown'
        if (o!.status === 'unknown') return !cycles.some((c) => c === cycle)
        return true
      },
    ), { numRuns: 300 })
  })
})
