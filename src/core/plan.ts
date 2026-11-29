import { productLabel } from './products'
import type { Obituary, Report, Usage } from './types'

function code(value: string): string {
  const fence = String.fromCharCode(96).repeat(1 + Math.max(0, ...(value.match(/`+/g) ?? []).map((run) => run.length)))
  return fence + value.replace(/[\r\n]/g, ' ') + fence
}

function updateTask(usage: Usage, item: Obituary, target: string | null) {
  const location = code(usage.file + ':' + usage.line)
  const name = usage.file.split('/').at(-1) ?? ''
  if (!target) return 'Review ' + location + ' and choose a supported replacement.'
  if (item.product === 'nodejs' && name === 'package.json') return 'Update ' + code(usage.file) + ' engines or Volta pin at ' + location + ' to ' + code(target) + '.'
  return 'Update ' + location + ' to use ' + code(target) + '.'
}

function section(item: Obituary, index: number): string[] {
  const target = item.latestAliveCycle
  const replacement = target ? productLabel(item.product, target) : 'a verified supported replacement'
  const end = item.eol ? (item.status === 'dead' ? 'died ' : 'dies ') + item.eol : 'date unavailable'
  return [
    '## ' + (index + 1) + '. ' + item.label + ' — ' + end + ' → upgrade to ' + replacement,
    '- Used in: ' + (item.usages.map(({ file, line }) => code(file + ':' + line)).join(', ') || 'No location recorded'),
    ...(item.sourceUrl ? ['- Source: ' + item.sourceUrl] : []),
    '',
    '**Requirement (EARS):** THE project SHALL run on ' + replacement
      + ' and SHALL NOT declare the cycle ' + code(item.cycle) + '.',
    '',
    '**Tasks:**',
    ...item.usages.map((usage) => '- [ ] ' + updateTask(usage, item, target)),
    '- [ ] Run the test suite and verify the deployment on ' + replacement + '.',
    '',
  ]
}

export function buildMigrationPlan(report: Report): string {
  const urgent = report.obituaries.filter((item) => item.status === 'dead' || item.status === 'critical')
  const unknown = report.obituaries.filter((item) => item.status === 'unknown')
  const later = report.obituaries.filter((item) => item.status === 'alive' || item.status === 'endangered')
  return [
    '# Obituarios — migration plan for ' + report.repo.label,
    'Generated ' + report.today + ' · data: ' + report.dataOrigin,
    '',
    ...urgent.flatMap(section),
    ...(!urgent.length ? ['No urgent migrations were found.', ''] : []),
    '## Notes',
    '- Unknown: ' + (unknown.map((item) => item.label + ' (' + (item.reason ?? 'no data') + ')').join(', ') || 'None'),
    '- Not urgent: ' + (later.map((item) => item.label).join(', ') || 'None'),
    '',
  ].join('\n')
}

export function migrationFilename(repo: Report['repo']): string {
  const slug = (repo.owner && repo.name ? repo.owner + '-' + repo.name : repo.label)
    .replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '')
  return 'obituarios-plan-' + (slug || 'report') + '.md'
}
