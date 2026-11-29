import { describe, expect, it } from 'vitest'
import { applyExclusions } from '../src/core/exclude'
import { evaluateArtifacts } from '../src/core/evaluate'
import { extractArtifacts } from '../src/core/extract'
import { buildReport, makeHeadline, summarize } from '../src/core/report'
import type { Obituary } from '../src/core/types'
import { FIXTURE_REPO, TODAY, loadEolFixtures, readTree } from './helpers'

const obituaries = evaluateArtifacts(extractArtifacts(applyExclusions(readTree(FIXTURE_REPO))), loadEolFixtures(), TODAY)
const o = (status: Obituary['status'], label: string, daysLeft: number | null = null): Obituary => ({
  product: 'nodejs', cycle: label, label, kind: 'runtime', status, eol: null, releaseDate: null, supportDate: null,
  daysLeft, latestAliveCycle: null, usages: [], raw: [], sourceUrl: null,
})

describe('summarize / makeHeadline (Req. 4.5, P10)', () => {
  it('counts each status', () => {
    expect(summarize(obituaries)).toEqual({ dead: 11, critical: 0, endangered: 3, alive: 0, unknown: 0 })
  })

  it('picks the most severe fact for the headline', () => {
    expect(makeHeadline(summarize(obituaries), obituaries).title).toBe('11 things are already dead')
    expect(makeHeadline({ dead: 0, critical: 2, endangered: 0, alive: 0, unknown: 1 }, [o('critical', 'x', 10), o('critical', 'y', 20), o('unknown', 'z')]).title).toBe('2 die within 90 days')
    expect(makeHeadline({ dead: 0, critical: 0, endangered: 1, alive: 0, unknown: 0 }, [o('endangered', 'x', 100)]).title).toBe('1 dies within a year')
    expect(makeHeadline({ dead: 0, critical: 0, endangered: 0, alive: 2, unknown: 0 }, [o('alive', 'x', 900)]).title).toBe('Everything is alive — for now')
    expect(makeHeadline({ dead: 0, critical: 0, endangered: 0, alive: 0, unknown: 0 }, []).title).toBe('Nothing here has a death date')
  })

  it('the subtitle names the first dead obituary and mentions unknowns', () => {
    const withUnknown = [...obituaries, o('unknown', 'x'), o('unknown', 'y')]
    const h = makeHeadline(summarize(withUnknown), withUnknown)
    expect(h.subtitle).toMatch(/Node\.js 12/)
    expect(h.subtitle).toMatch(/2 unknown/)
  })
})

describe('buildReport (Req. 5)', () => {
  it('assembles repo meta, today, data origin, summary and headline', () => {
    const report = buildReport(obituaries, {
      repo: { owner: 'acme', name: 'demo', ref: 'main', label: 'acme/demo' },
      today: TODAY,
      generatedAt: '2026-11-29T12:00:00.000Z',
      dataOrigin: 'live',
      dataFetchedAt: '2026-11-29T11:59:00.000Z',
    })
    expect(report.repo.label).toBe('acme/demo')
    expect(report.today).toBe(TODAY)
    expect(report.dataOrigin).toBe('live')
    expect(report.obituaries).toHaveLength(14)
    expect(report.summary.dead).toBe(11)
    expect(report.headline.title).toBe('11 things are already dead')
  })
})
