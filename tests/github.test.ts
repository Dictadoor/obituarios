import { describe, expect, it } from 'vitest'
import { normalizeGithubUrl } from '../src/infra/github'

describe('normalizeGithubUrl (Req. 1.1, P1)', () => {
  it.each([
    ['https://github.com/vercel/next.js', { owner: 'vercel', repo: 'next.js' }],
    ['https://github.com/vercel/next.js/', { owner: 'vercel', repo: 'next.js' }],
    ['http://github.com/acme/api', { owner: 'acme', repo: 'api' }],
    ['github.com/acme/api', { owner: 'acme', repo: 'api' }],
    ['https://github.com/acme/api/tree/main', { owner: 'acme', repo: 'api', ref: 'main' }],
    ['https://github.com/acme/api/tree/v1.2.3/packages/app', { owner: 'acme', repo: 'api', ref: 'v1.2.3', subdir: 'packages/app' }],
    ['https://github.com/acme/api/tree/feature/x-y?tab=readme', { owner: 'acme', repo: 'api', ref: 'x-y' }],
    ['https://github.com/acme/api/blob/main/Dockerfile', { owner: 'acme', repo: 'api', ref: 'main', subdir: '' }],
  ])('%s', (input, expected) => {
    expect(normalizeGithubUrl(input)).toMatchObject(expected)
  })

  it('rejects other hosts, malformed URLs and tokens in the query string', () => {
    expect(normalizeGithubUrl('https://gitlab.com/acme/api')).toBeNull()
    expect(normalizeGithubUrl('https://github.com/acme')).toBeNull()
    expect(normalizeGithubUrl('https://github.com/acme/api%20x')).toBeNull()
    expect(normalizeGithubUrl('not a url')).toBeNull()
    expect(normalizeGithubUrl('https://github.com/acme/api?token=abc')).toEqual({ owner: 'acme', repo: 'api' })
  })
})
