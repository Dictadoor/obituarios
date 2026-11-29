import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Cycle, Product, SourceFile } from '../src/core/types'

export const FIXTURE_REPO = join(__dirname, 'fixtures', 'repo-ejemplo')
export const FIXTURE_EOL = join(__dirname, 'fixtures', 'eol')

/** Today's date frozen for every contract test (matches the EOL fixtures). */
export const TODAY = '2026-11-29'

/** Reads a directory recursively into SourceFile[] with forward-slash paths relative to `root`. */
export function readTree(root: string): SourceFile[] {
  const out: SourceFile[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else out.push({ path: relative(root, full).split('\\').join('/'), content: readFileSync(full, 'utf8') })
    }
  }
  walk(root)
  return out.sort((a, b) => a.path.localeCompare(b.path))
}

/** Loads the frozen EOL fixtures as the `data` injected into the core. */
export function loadEolFixtures(): Partial<Record<Product, Cycle[]>> {
  const products: Product[] = ['nodejs', 'python', 'aws-lambda', 'ubuntu', 'go', 'ruby']
  const data: Partial<Record<Product, Cycle[]>> = {}
  for (const p of products) {
    data[p] = JSON.parse(readFileSync(join(FIXTURE_EOL, `${p}.json`), 'utf8')) as Cycle[]
  }
  return data
}

export const key = (product: string, cycle: string): string => `${product}@${cycle}`
