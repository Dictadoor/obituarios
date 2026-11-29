import { describe, expect, it } from 'vitest'
import { applyExclusions, isExcluded } from '../src/core/exclude'
import { readTree, FIXTURE_REPO } from './helpers'

describe('exclusions (Req. 1.5, P2)', () => {
  const all = readTree(FIXTURE_REPO)

  it('removes node_modules, lockfiles and minified files, keeps the rest', () => {
    const kept = applyExclusions(all).map((f) => f.path)
    expect(kept).not.toContain('node_modules/left-pad/package.json')
    expect(kept).not.toContain('package-lock.json')
    expect(kept).not.toContain('src/app.min.js')
    for (const p of ['package.json', 'Dockerfile', 'serverless.yml', 'template.yaml', 'infra/app.ts', '.github/workflows/ci.yml', 'README.md']) {
      expect(kept).toContain(p)
    }
  })

  it('is idempotent (P2)', () => {
    const once = applyExclusions(all)
    const twice = applyExclusions(once)
    expect(twice.map((f) => f.path)).toEqual(once.map((f) => f.path))
  })

  it('isExcluded follows the documented rules', () => {
    expect(isExcluded('packages/app/node_modules/x/index.js', 10, new Uint8Array(0))).toBe(true)
    expect(isExcluded('dist/bundle.js', 10, new Uint8Array(0))).toBe(true)
    expect(isExcluded('yarn.lock', 10, new Uint8Array(0))).toBe(true)
    expect(isExcluded('styles.min.css', 10, new Uint8Array(0))).toBe(true)
    expect(isExcluded('app.js.map', 10, new Uint8Array(0))).toBe(true)
    expect(isExcluded('big.log', 2_000_000, new Uint8Array(0))).toBe(true)
    expect(isExcluded('image.png', 10, new Uint8Array([0x89, 0x50, 0x00]))).toBe(true) // NUL byte
    expect(isExcluded('src/index.ts', 10, new Uint8Array([0x65]))).toBe(false)
    expect(isExcluded('node_modules_old/x.js', 10, new Uint8Array(0))).toBe(false) // segment must match exactly
  })
})
