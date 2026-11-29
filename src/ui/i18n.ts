import { useEffect, useState } from 'react'
import type { Report, Status } from '../core/types'

const en = {
  tagline: 'Premonitions for your dependencies',
  publication: 'The lifecycle gazette',
  edition: 'Edition',
  language: 'Language',
  live: 'Live data',
  cache: 'Cached data',
  snapshot: 'Offline snapshot',
  repo: 'Repository',
  sourcePlaceholder: 'https://github.com/owner/repo',
  token: 'GitHub token',
  tokenHint: 'Optional. Stored only in this browser.',
  clearToken: 'Clear token',
  scan: 'Scan repository',
  upload: 'Upload ZIP',
  folder: 'Scan folder',
  example: 'See the example',
  demoTitle: 'Example edition',
  demoBody: 'A repository that is already dying.',
  download: 'Downloading repository',
  reading: 'Reading files',
  checking: 'Checking lifecycle calendars',
  found: 'Findings',
  results: 'Obituaries',
  all: 'All',
  dead: 'Dead',
  critical: 'Critical',
  endangered: 'Endangered',
  alive: 'Alive',
  unknown: 'Unknown',
  filters: 'Filter obituaries',
  noResults: 'No obituaries in this view.',
  nothing: 'Nothing here has a death date',
  allAlive: 'Everything is alive — for now',
  deadOne: '1 thing is already dead',
  deadMany: 'things are already dead',
  criticalOne: '1 dies within 90 days',
  criticalMany: 'die within 90 days',
  endangeredOne: '1 dies within a year',
  endangeredMany: 'die within a year',
  and: 'and',
  more: 'more',
  unknownCount: 'unknown',
  died: 'Died',
  dies: 'Dies',
  today: 'today',
  in: 'in',
  days: 'days',
  ago: 'ago',
  dateUnknown: 'Death date unknown',
  dateUnannounced: 'No death date announced',
  lifespan: 'Runtime lifespan',
  places: 'Used in',
  upgrade: 'Upgrade to',
  source: 'Source',
  actions: 'Report actions',
  plan: 'Migration plan',
  copyLink: 'Copy link',
  copySummary: 'Copy summary',
  copyMarkdown: 'Copy Markdown',
  downloadMd: 'Download .md',
  close: 'Close',
  copied: 'Copied.',
  clipboardError: 'Clipboard unavailable. Select and copy the text manually.',
  retry: 'Retry',
  invalid: 'Enter a valid GitHub repository URL.',
  'not-found': 'Repository not found (or private without a token).',
  'rate-limited': 'GitHub rate limit reached. Add a token or upload a ZIP.',
  reset: 'Resets at',
  unauthorized: 'Token rejected by GitHub.',
  'too-large': 'Repository exceeds the file or size limits. Try a smaller ZIP or folder.',
  network: 'Could not reach GitHub. Retry or upload a ZIP.',
  invalidZip: 'This file is not a valid ZIP archive.',
  readFailure: 'Could not read the selected folder.',
  skips: 'Skip to obituaries',
  linkUnavailable: 'This report uses local files and has no shareable link.',
}
type Key = keyof typeof en
const es: Record<Key, string> = {
  tagline: 'Premoniciones para tus dependencias',
  publication: 'La gaceta del ciclo de vida',
  edition: 'Edición',
  language: 'Idioma',
  live: 'Datos en vivo',
  cache: 'Datos en caché',
  snapshot: 'Instantánea sin conexión',
  repo: 'Repositorio',
  sourcePlaceholder: 'https://github.com/usuario/repositorio',
  token: 'Token de GitHub',
  tokenHint: 'Opcional. Se guarda solo en este navegador.',
  clearToken: 'Borrar token',
  scan: 'Escanear repositorio',
  upload: 'Subir ZIP',
  folder: 'Escanear carpeta',
  example: 'Ver el ejemplo',
  demoTitle: 'Edición de ejemplo',
  demoBody: 'Un repositorio que ya está muriendo.',
  download: 'Descargando repositorio',
  reading: 'Leyendo archivos',
  checking: 'Consultando fechas de soporte',
  found: 'Hallazgos',
  results: 'Obituarios',
  all: 'Todos',
  dead: 'Muerto',
  critical: 'Crítico',
  endangered: 'En peligro',
  alive: 'Vivo',
  unknown: 'Sin datos',
  filters: 'Filtrar obituarios',
  noResults: 'No hay obituarios en esta vista.',
  nothing: 'Nada aquí tiene fecha de muerte',
  allAlive: 'Todo sigue vivo, por ahora',
  deadOne: '1 elemento ya murió',
  deadMany: 'elementos ya murieron',
  criticalOne: '1 muere en 90 días o menos',
  criticalMany: 'mueren en 90 días o menos',
  endangeredOne: '1 muere en un año o menos',
  endangeredMany: 'mueren en un año o menos',
  and: 'y',
  more: 'más',
  unknownCount: 'sin datos',
  died: 'Murió el',
  dies: 'Muere el',
  today: 'hoy',
  in: 'en',
  days: 'días',
  ago: 'hace',
  dateUnknown: 'Fecha de muerte desconocida',
  dateUnannounced: 'Sin fecha de muerte anunciada',
  lifespan: 'Vida útil',
  places: 'Usado en',
  upgrade: 'Migrar a',
  source: 'Fuente',
  actions: 'Acciones del informe',
  plan: 'Plan de migración',
  copyLink: 'Copiar enlace',
  copySummary: 'Copiar resumen',
  copyMarkdown: 'Copiar Markdown',
  downloadMd: 'Descargar .md',
  close: 'Cerrar',
  copied: 'Copiado.',
  clipboardError: 'El portapapeles no está disponible. Selecciona y copia el texto.',
  retry: 'Reintentar',
  invalid: 'Ingresa una URL válida de un repositorio de GitHub.',
  'not-found': 'Repositorio no encontrado (o privado sin token).',
  'rate-limited': 'Límite de GitHub alcanzado. Agrega un token o sube un ZIP.',
  reset: 'Se restablece a las',
  unauthorized: 'GitHub rechazó el token.',
  'too-large': 'El repositorio supera los límites. Prueba un ZIP o una carpeta más pequeña.',
  network: 'No se pudo contactar a GitHub. Reintenta o sube un ZIP.',
  invalidZip: 'Este archivo no es un ZIP válido.',
  readFailure: 'No se pudo leer la carpeta seleccionada.',
  skips: 'Ir a los obituarios',
  linkUnavailable: 'Este informe usa archivos locales y no tiene enlace para compartir.',
}
const LANG_KEY = 'obituarios.lang'
export type Translate = (key: Key) => string
export type Language = 'en' | 'es'
export type DateText = (value: string, kind?: 'edition' | 'long' | 'stamp') => string

export function getStored(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
export function setStored(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch { /* Optional user preference. */ }
}
export function useI18n() {
  const [lang, setLang] = useState<Language>(() => getStored(LANG_KEY) === 'es' ? 'es' : 'en')
  useEffect(() => {
    setStored(LANG_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])
  const t: Translate = (key) => (lang === 'en' ? en : es)[key]
  const date: DateText = (value, kind = 'long') => new Intl.DateTimeFormat(lang === 'es' ? 'es-EC' : 'en-GB', {
    dateStyle: kind === 'edition' ? 'full' : 'medium',
    ...(kind === 'stamp' && { timeStyle: 'short' as const }),
    timeZone: 'UTC',
  }).format(new Date(value))
  return { t, lang, setLang, date }
}

export function localizedHeadline(report: Report, t: Translate) {
  const { dead, critical, endangered, unknown, alive } = report.summary
  let title = t('nothing')
  let lead = ''
  if (dead) {
    title = dead === 1 ? t('deadOne') : dead + ' ' + t('deadMany')
    lead = report.obituaries.find((item) => item.status === 'dead')?.label ?? ''
    if (dead > 1) lead += ' ' + t('and') + ' ' + (dead - 1) + ' ' + t('more')
  } else if (critical) title = critical === 1 ? t('criticalOne') : critical + ' ' + t('criticalMany')
  else if (endangered) title = endangered === 1 ? t('endangeredOne') : endangered + ' ' + t('endangeredMany')
  else if (alive) title = t('allAlive')
  return { title, subtitle: [lead, unknown ? unknown + ' ' + t('unknownCount') : ''].filter(Boolean).join(' · ') }
}

export function countdown(days: number, t: Translate, lang: Language) {
  if (days === 0) return t('today')
  if (days > 0) return t('in') + ' ' + days + ' ' + t('days')
  const span = Math.abs(days) + ' ' + t('days')
  return lang === 'es' ? t('ago') + ' ' + span : span + ' ' + t('ago')
}

export const statuses: Status[] = ['dead', 'critical', 'endangered', 'alive', 'unknown']
