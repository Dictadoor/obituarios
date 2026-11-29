import type { Product } from './types'

export const PRODUCT_LABELS: Record<Product, string> = {
  nodejs: 'Node.js', python: 'Python', 'aws-lambda': 'AWS Lambda', go: 'Go',
  ruby: 'Ruby', dotnet: '.NET', php: 'PHP', ubuntu: 'Ubuntu', debian: 'Debian',
  'amazon-linux': 'Amazon Linux', centos: 'CentOS', 'oracle-jdk': 'Oracle JDK',
  'amazon-corretto': 'Amazon Corretto', kubernetes: 'Kubernetes', redis: 'Redis',
  postgresql: 'PostgreSQL', nginx: 'nginx', 'ai-model': 'AI model',
}
export const productAliases: Readonly<Partial<Record<string, Product>>> = {
  node: 'nodejs', lambda: 'aws-lambda', golang: 'go', jdk: 'oracle-jdk', java: 'oracle-jdk',
}
export function resolveProduct(value: string): Product | undefined {
  const name = value.trim().toLowerCase()
  if (Object.hasOwn(PRODUCT_LABELS, name)) return name as Product
  return Object.hasOwn(productAliases, name) ? productAliases[name] : undefined
}
export function productLabel(product: Product, cycle: string): string {
  return PRODUCT_LABELS[product] + (product === 'aws-lambda' || product === 'ai-model' ? ' · ' : ' ') + cycle
}
export function eolUrl(product: Product): string {
  return 'https://endoflife.date/' + product
}
export function normalizeCycle(cycle: string): string {
  return cycle.trim().replace(/^v(?=\d)/i, '').replace(/\.x$/i, '').toLowerCase()
}
