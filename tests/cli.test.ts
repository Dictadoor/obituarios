import { describe, expect, it } from 'vitest'
import { formatReport, reportExitCode } from '../src/cli/index'
import { scanFiles } from '../src/core/scan'
import { loadEolFixtures, TODAY } from './helpers'

const options = { data: loadEolFixtures(), today: TODAY, repo: { label: 'fixture' }, dataOrigin: 'snapshot' as const, dataFetchedAt: null }
describe('CLI reporting', () => {
  it('prints exact usage locations and returns 1 for urgent findings', () => {
    const report = scanFiles([{ path: 'Dockerfile', content: 'FROM node:16-alpine' }], options)
    expect(formatReport(report)).toMatch(/\[dead\] Node\.js 16 — died .* — Dockerfile:1/)
    expect(reportExitCode(report)).toBe(1)
  })
  it('returns 0 for a report without urgent findings', () => {
    const empty = scanFiles([], options)
    expect(formatReport(empty)).toContain('Nothing here has a death date')
    expect(reportExitCode(empty)).toBe(0)
  })
})
