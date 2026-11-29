import { describe, expect, it } from 'vitest'
import { applyExclusions } from '../src/core/exclude'
import { evaluateArtifacts } from '../src/core/evaluate'
import { extractArtifacts } from '../src/core/extract'
import type { Artifact, Cycle, Product } from '../src/core/types'
import { FIXTURE_REPO, TODAY, key, loadEolFixtures, readTree } from './helpers'

const art = (product: Product, cycle: string): Artifact => ({
  product, cycle, raw: [cycle], kind: 'runtime', confidence: 'high', usages: [{ file: 'x', line: 1 }],
})

describe('status table for today = 2026-11-29 (Req. 4, P8)', () => {
  const node: Cycle[] = [
    { cycle: '1', eol: '2026-11-28' },
    { cycle: '2', eol: '2026-11-29' },
    { cycle: '3', eol: '2027-02-27' },
    { cycle: '4', eol: '2027-02-28' },
    { cycle: '5', eol: '2027-11-29' },
    { cycle: '6', eol: '2027-11-30' },
    { cycle: '7', eol: true },
    { cycle: '8', eol: false },
    { cycle: '10', releaseDate: '2026-01-01', eol: '2029-01-01' },
  ]
  const data = { nodejs: node }
  const evaluate = (...cycles: string[]) =>
    evaluateArtifacts(cycles.map((c) => art('nodejs', c)), data, TODAY)
  const results = evaluate('1', '2', '3', '4', '5', '6', '7', '8', '9')
  const byCycle = new Map(results.map((o) => [o.cycle, o]))

  it.each([
    ['1', 'dead', -1],
    ['2', 'critical', 0],
    ['3', 'critical', 90],
    ['4', 'endangered', 91],
    ['5', 'endangered', 365],
    ['6', 'alive', 366],
  ] as const)('cycle %s → %s (daysLeft %i)', (cycle, status, daysLeft) => {
    expect(byCycle.get(cycle)?.status).toBe(status)
    expect(byCycle.get(cycle)?.daysLeft).toBe(daysLeft)
  })

  it('eol: true → dead with unknown date; eol: false → alive with no date announced', () => {
    expect(byCycle.get('7')).toMatchObject({ status: 'dead', eol: null, daysLeft: null })
    expect(byCycle.get('8')).toMatchObject({ status: 'alive', eol: null, daysLeft: null })
  })

  it('unknown cycle and missing product are unknown, never dead (P9)', () => {
    expect(byCycle.get('9')).toMatchObject({ status: 'unknown', reason: 'unknown-cycle' })
    const noData = evaluateArtifacts([art('php', '7.4')], {}, TODAY)
    expect(noData[0]).toMatchObject({ status: 'unknown', reason: 'no-data', eol: null, daysLeft: null })
  })

  it('every non-unknown obituary has a source URL (P7) and the alive target ignores dead cycles', () => {
    for (const o of results) if (o.status !== 'unknown') expect(o.sourceUrl).toBe('https://endoflife.date/nodejs')
    expect(byCycle.get('1')?.latestAliveCycle).toBe('10')
  })
})

describe('evaluateArtifacts on repo-ejemplo (P6, deterministic)', () => {
  const artifacts = extractArtifacts(applyExclusions(readTree(FIXTURE_REPO)))
  const data = loadEolFixtures()
  const obituaries = evaluateArtifacts(artifacts, data, TODAY)
  const byKey = new Map(obituaries.map((o) => [key(o.product, o.cycle), o]))

  it('is deterministic (P6)', () => {
    const again = evaluateArtifacts(artifacts, data, TODAY)
    expect(again).toEqual(obituaries)
  })

  it.each([
    ['nodejs@12', 'dead'], ['nodejs@14', 'dead'], ['nodejs@16', 'dead'],
    ['python@3.7', 'dead'], ['python@3.8', 'dead'], ['go@1.19', 'dead'],
    ['ruby@3.0', 'dead'], ['ubuntu@20.04', 'dead'],
    ['aws-lambda@nodejs14.x', 'endangered'], ['aws-lambda@nodejs16.x', 'endangered'], ['aws-lambda@python3.8', 'endangered'],
    ['ai-model@text-davinci-003', 'dead'],
    ['ai-model@gpt-3.5-turbo', 'dead'], ['ai-model@claude-instant-1.2', 'dead'],
  ])('%s → %s', (k, status) => {
    expect(byKey.get(k)?.status, k).toBe(status)
  })

  it('counts days and keeps support/release dates', () => {
    const lambda = byKey.get('aws-lambda@nodejs16.x')
    expect(lambda?.eol).toBe('2027-03-03')
    expect(lambda?.daysLeft).toBe(94)
    expect(lambda?.supportDate).toBe('2024-06-12')
    expect(lambda?.releaseDate).toBe('2022-05-12')
    expect(byKey.get('nodejs@16')?.daysLeft).toBeLessThan(0)
    const model = byKey.get('ai-model@text-davinci-003')
    expect(model?.eol).toBe('2024-01-04')
    expect(byKey.get('ai-model@claude-instant-1.2')?.eol).toBe('2024-11-06')
    expect(byKey.get('ai-model@gpt-3.5-turbo')?.eol).toBe('2026-10-23')
    expect(evaluateArtifacts([art('ai-model', 'ada-002')], {}, TODAY)[0]).toMatchObject({ status: 'unknown', reason: 'no-date' })
    expect(model?.sourceUrl).toMatch(/^https:/)
  })

  it('recommends an alive upgrade target in the same language family', () => {
    expect(byKey.get('nodejs@16')?.latestAliveCycle).toBe('26')
    expect(byKey.get('python@3.8')?.latestAliveCycle).toBe('3.14')
    expect(byKey.get('aws-lambda@nodejs16.x')?.latestAliveCycle).toBe('nodejs24.x')
    expect(byKey.get('aws-lambda@python3.8')?.latestAliveCycle).toBe('python3.14')
    expect(byKey.get('ai-model@text-davinci-003')?.latestAliveCycle).toBeNull()
  })

  it('sorts by severity, then by days left (null last), then by cycle desc', () => {
    const order = obituaries.map((o) => o.status)
    const rank = { dead: 0, critical: 1, endangered: 2, unknown: 3, alive: 4 } as const
    for (let i = 1; i < order.length; i++) expect(rank[order[i - 1]!]).toBeLessThanOrEqual(rank[order[i]!])
    const dead = obituaries.filter((o) => o.status === 'dead')
    for (let i = 1; i < dead.length; i++) expect(dead[i - 1]!.daysLeft!).toBeLessThanOrEqual(dead[i]!.daysLeft!)
  })
})
