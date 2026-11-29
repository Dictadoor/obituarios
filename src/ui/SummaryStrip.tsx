import type { Status, Summary } from '../core/types'
import { statuses, type Translate } from './i18n'

export type Filter = Status | 'all'
export function SummaryStrip({ summary, filter, setFilter, t }: {
  summary: Summary
  filter: Filter
  setFilter: (filter: Filter) => void
  t: Translate
}) {
  const filters: Filter[] = ['all', ...statuses]
  const total = statuses.reduce((sum, status) => sum + summary[status], 0)
  return <div className="filters" role="group" aria-label={t('filters')}>
    {filters.map((status) => <button type="button" key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>
      <span>{t(status)}</span><b>{status === 'all' ? total : summary[status]}</b>
    </button>)}
  </div>
}
