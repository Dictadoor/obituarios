import { describe, expect, it } from 'vitest'
import { extractHookPath } from '../src/core/hookContext'

describe('extractHookPath (Req. 11.2, P12)', () => {
  it.each([
    [{ file_path: '/repo/Dockerfile' }, '/repo/Dockerfile'],
    [{ filePath: 'C:\\repo\\serverless.yml' }, 'C:\\repo\\serverless.yml'],
    [{ path: '/repo/.github/workflows/ci.yml' }, '/repo/.github/workflows/ci.yml'],
    [{ file: '/repo/package.json' }, '/repo/package.json'],
    [{ tool: 'Write', input: { path: '/repo/infra/app.ts' } }, '/repo/infra/app.ts'],
    [{ anything: { nested: ['/repo/src/api.py', 42] } }, '/repo/src/api.py'],
  ])('finds the path in %j', (ctx, expected) => {
    expect(extractHookPath(ctx)).toBe(expected)
  })

  it('returns null for non-objects, empty objects and paths without a supported extension', () => {
    expect(extractHookPath(null)).toBeNull()
    expect(extractHookPath('just text')).toBeNull()
    expect(extractHookPath({})).toBeNull()
    expect(extractHookPath({ file_path: '/repo/README.md' })).toBeNull()
    expect(extractHookPath({ file_path: 123 })).toBeNull()
  })
})
