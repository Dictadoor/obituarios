import type { Cycle } from './types'

export interface ModelEol {
  id: string
  provider: 'openai' | 'anthropic' | 'google' | 'other'
  aliases: string[]
  eol: string | null
  source: string
}

const openai = 'https://developers.openai.com/api/docs/deprecations'
const anthropic = 'https://platform.claude.com/docs/en/about-claude/model-deprecations'
const google = 'https://aistudio.google.com/docs/deprecations'

// Provider calendars checked 2026-11-29. Dates below are API retirement dates.
const openaiDates: [string, string | null][] = [
  ['text-davinci-003', '2024-01-04'], ['text-davinci-002', '2024-01-04'],
  ['code-davinci-002', '2024-01-04'], ['text-davinci-001', '2024-01-04'],
  ['text-ada-001', '2024-01-04'], ['text-babbage-001', '2024-01-04'],
  ['text-curie-001', '2024-01-04'], ['text-davinci-edit-001', '2024-01-04'],
  ['code-davinci-edit-001', '2024-01-04'], ['gpt-3.5-turbo-0301', '2024-09-13'],
  ['gpt-3.5-turbo-0613', '2024-09-13'], ['gpt-3.5-turbo-16k-0613', '2024-09-13'],
  ['gpt-4-0314', '2026-03-26'], ['gpt-4-vision-preview', '2024-12-06'],
  ['gpt-4-32k', '2025-06-06'], ['o1-mini', '2025-10-27'],
  ['o1-preview', '2025-07-28'], ['gpt-4.5-preview', '2025-07-14'],
  ['gpt-3.5-turbo', '2026-10-23'], ['davinci-002', '2026-09-28'], ['babbage-002', '2026-09-28'], ['ada-002', null],
]
const anthropicDates: [string, string | null][] = [
  ['claude-instant-1.2', '2024-11-06'], ['claude-instant-1.1', '2024-11-06'],
  ['claude-instant-1.0', '2024-11-06'], ['claude-1.3', '2024-11-06'],
  ['claude-2.0', '2025-07-21'], ['claude-2.1', '2025-07-21'],
]
const googleDates: [string, string | null][] = [
  ['gemini-2.0-flash', '2026-06-01'], ['gemini-2.0-flash-lite', '2026-06-01'],
  ['gemini-2.5-flash-lite-preview-09-2025', '2026-03-31'],
  ['gemini-2.5-flash-preview-05-20', '2025-11-18'],
]

function entries(provider: ModelEol['provider'], source: string, dates: [string, string | null][]): ModelEol[] {
  return dates.map(([id, eol]) => ({ id, eol, provider, source, aliases: id === 'claude-2.0' ? ['claude-2'] : [] }))
}
export const MODEL_EOL = [
  ...entries('openai', openai, openaiDates),
  ...entries('anthropic', anthropic, anthropicDates),
  ...entries('google', google, googleDates),
]
const modelsByName = new Map(MODEL_EOL.flatMap((model) =>
  [model.id, ...model.aliases].map((name) => [name, model] as const),
))

export function findModel(idOrAlias: string): ModelEol | undefined {
  return modelsByName.get(idOrAlias)
}
export function modelCycles(): Cycle[] {
  return MODEL_EOL.flatMap(({ id, eol, source }) => eol ? [{ cycle: id, eol, link: source }] : [])
}
