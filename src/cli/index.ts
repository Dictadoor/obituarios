import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { buildMigrationPlan } from '../core/plan'
import { formatDaysLeft } from '../core/report'
import type { Report } from '../core/types'
import snapshot from '../demo/eol-snapshot.json'
import { createEolClient } from '../infra/eol'
import { scanWithClient } from '../infra/scan'
import { workspaceCache } from './cache'
import { loadSource } from './source'

const usage = 'Usage: obituarios <github-url | path> [--json | --plan] [--token-env NAME] [--today YYYY-MM-DD] [--no-color]'
export function formatReport(report: Report): string {
  return [
    report.headline.title,
    Object.entries(report.summary).map(([status, count]) => count + ' ' + status).join(' · '),
    ...report.obituaries.filter((item) => item.status !== 'alive').map((item) => {
      const status = '[' + item.status + '] ' + item.label
      const when = item.eol ? (item.status === 'dead' ? 'died ' : 'dies ') + item.eol + ' (' + formatDaysLeft(item.daysLeft) + ')' : 'date unknown'
      const usages = item.usages.slice(0, 3).map(({ file, line }) => file + ':' + line).join(', ')
      const remaining = item.usages.length > 3 ? ' +' + (item.usages.length - 3) + ' more' : ''
      return status + ' — ' + when + (usages ? ' — ' + usages + remaining : '')
    }),
    'Plan: run with --plan to print the migration plan',
  ].join('\n')
}

export function reportExitCode(report: Report): number {
  return report.summary.dead || report.summary.critical ? 1 : 0
}

export async function run(args: string[]): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args, allowPositionals: true,
      options: {
        json: { type: 'boolean' }, plan: { type: 'boolean' }, today: { type: 'string' },
        'token-env': { type: 'string', default: 'GITHUB_TOKEN' },
        'no-color': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
      },
    })
    if (values.help) {
      console.log(usage)
      return 0
    }
    const source = positionals[0]
    if (!source || positionals.length !== 1 || (values.plan && values.json)) throw new Error(usage)
    const now = () => new Date()
    const today = values.today ?? now().toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isFinite(Date.parse(today))
      || new Date(today).toISOString().slice(0, 10) !== today) throw new Error('Use a valid YYYY-MM-DD date.')
    const { files, repo } = await loadSource(source, process.env[values['token-env']])
    const client = createEolClient({ fetch, storage: workspaceCache(), now, snapshot })
    const report = await scanWithClient(files, repo, today, client)
    console.log(values.json ? JSON.stringify(report, null, 2) : values.plan ? buildMigrationPlan(report) : formatReport(report))
    return reportExitCode(report)
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Unable to scan the selected source.')
    return 2
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  process.exitCode = await run(process.argv.slice(2))
}
