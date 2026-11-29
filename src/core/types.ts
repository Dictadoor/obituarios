export type Product =
  | 'nodejs' | 'python' | 'aws-lambda' | 'go' | 'ruby' | 'dotnet' | 'php'
  | 'ubuntu' | 'debian' | 'amazon-linux' | 'centos' | 'oracle-jdk' | 'amazon-corretto'
  | 'kubernetes' | 'redis' | 'postgresql' | 'nginx' | 'ai-model'

export interface SourceFile { path: string; content: string }
export interface Usage { file: string; line: number }
export type ArtifactKind = 'runtime' | 'base-image' | 'ci-runner' | 'sdk' | 'model'
export type Confidence = 'high' | 'medium'
export interface Artifact {
  product: Product
  cycle: string
  raw: string[]
  kind: ArtifactKind
  confidence: Confidence
  usages: Usage[]
}

export interface Cycle {
  cycle: string
  releaseDate?: string
  eol: string | boolean
  support?: string | boolean
  lts?: boolean | string
  latest?: string
  link?: string
}

export type LifecycleData = Partial<Record<Product, Cycle[]>>
export type Status = 'dead' | 'critical' | 'endangered' | 'alive' | 'unknown'
export interface Obituary {
  product: Product
  cycle: string
  label: string
  kind: ArtifactKind
  status: Status
  eol: string | null
  releaseDate: string | null
  supportDate: string | null
  daysLeft: number | null
  latestAliveCycle: string | null
  usages: Usage[]
  raw: string[]
  sourceUrl: string | null
  reason?: 'no-data' | 'offline' | 'unknown-cycle' | 'no-date'
}

export type Summary = Record<Status, number>
export interface ReportMeta {
  repo: { owner?: string; name?: string; ref?: string; subdir?: string; label: string }
  generatedAt: string
  today: string
  dataOrigin: 'live' | 'cache' | 'snapshot'
  dataFetchedAt: string | null
}
export interface Report extends ReportMeta {
  obituaries: Obituary[]
  summary: Summary
  headline: { title: string; subtitle: string }
}
