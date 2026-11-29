import { describe, expect, it } from 'vitest'
import { applyExclusions } from '../src/core/exclude'
import { evaluateArtifacts } from '../src/core/evaluate'
import { extractArtifacts } from '../src/core/extract'
import { buildMigrationPlan } from '../src/core/plan'
import { buildReport } from '../src/core/report'
import { FIXTURE_REPO, TODAY, loadEolFixtures, readTree } from './helpers'

const obituaries = evaluateArtifacts(extractArtifacts(applyExclusions(readTree(FIXTURE_REPO))), loadEolFixtures(), TODAY)
const report = buildReport(obituaries, {
  repo: { owner: 'acme', name: 'demo', label: 'acme/demo' },
  today: TODAY,
  generatedAt: '2026-11-29T12:00:00.000Z',
  dataOrigin: 'live',
  dataFetchedAt: null,
})
const plan = buildMigrationPlan(report)
const sections = plan.split('\n').filter((l) => /^## \d+\./.test(l))

describe('buildMigrationPlan (Req. 6, P11)', () => {
  it('has one numbered section per dead or critical obituary (11) and none for endangered', () => {
    expect(sections).toHaveLength(11)
    expect(plan).not.toMatch(/^## \d+\. .*nodejs18\.x/m)
    expect(plan).not.toMatch(/^## \d+\. .*nodejs16\.x/m)
  })

  it('each section states the upgrade target, usages, source and an EARS requirement', () => {
    const node16 = plan.slice(plan.indexOf('## '), plan.indexOf('## ', plan.indexOf('## ') + 1))
    expect(plan).toMatch(/Node\.js 16.*→.*Node\.js 26/)
    expect(plan).toContain('`package.json:4`')
    expect(plan).toContain('`Dockerfile:1`')
    expect(plan).toContain('https://endoflife.date/nodejs')
    expect(plan).toMatch(/THE project SHALL run on Node\.js 26/)
    expect(plan).toMatch(/- \[ \] Update `package\.json` engines/)
    expect(node16.length).toBeGreaterThan(0)
  })

  it('lists unknown items in Notes and the data origin in the header', () => {
    expect(plan).toMatch(/## Notes/)
    expect(plan).toMatch(/gpt-3\.5-turbo/)
    const missing = { ...obituaries[0]!, status: 'unknown' as const, label: 'Untracked runtime' }
    expect(buildMigrationPlan({ ...report, obituaries: [...obituaries, missing] }))
      .toMatch(/## Notes\n- Unknown: Untracked runtime/)
    expect(plan).toMatch(/acme\/demo/)
    expect(plan).toMatch(/2026-11-29/)
  })

  it('names the download as obituarios-plan-{owner}-{repo}.md', () => {
    expect(plan).toMatch(/Obituarios — migration plan for acme\/demo/)
  })
})
