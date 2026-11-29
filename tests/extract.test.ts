import { describe, expect, it } from 'vitest'
import { applyExclusions } from '../src/core/exclude'
import { extractArtifacts, extractFromFile } from '../src/core/extract'
import { findModel } from '../src/core/models'
import type { Artifact, SourceFile } from '../src/core/types'
import { FIXTURE_REPO, key, readTree } from './helpers'

const files = applyExclusions(readTree(FIXTURE_REPO))
const artifacts = extractArtifacts(files)
const byKey = new Map(artifacts.map((a) => [key(a.product, a.cycle), a]))
const usages = (a: Artifact | undefined) => (a ? a.usages.map((u) => `${u.file}:${u.line}`).sort() : [])

describe('extractArtifacts on repo-ejemplo (Req. 2, P3)', () => {
  it('finds exactly the 14 expected artifacts', () => {
    expect([...byKey.keys()].sort()).toEqual(
      [
        'nodejs@12', 'nodejs@14', 'nodejs@16',
        'python@3.7', 'python@3.8',
        'go@1.19', 'ruby@3.0', 'ubuntu@20.04',
        'aws-lambda@nodejs14.x', 'aws-lambda@nodejs16.x', 'aws-lambda@python3.8',
        'ai-model@gpt-3.5-turbo', 'ai-model@text-davinci-003', 'ai-model@claude-instant-1.2',
      ].sort(),
    )
  })

  it('records every usage with exact file:line', () => {
    const expected: Record<string, string[]> = {
      'nodejs@16': ['package.json:4', 'Dockerfile:1'],
      'nodejs@14': ['package.json:5', '.nvmrc:1', '.github/workflows/ci.yml:8'],
      'nodejs@12': ['.tool-versions:1'],
      'python@3.8': ['Dockerfile:4'],
      'python@3.7': ['.tool-versions:2', '.github/workflows/ci.yml:11', 'pyproject.toml:2'],
      'go@1.19': ['.tool-versions:4'],
      'ruby@3.0': ['.tool-versions:3'],
      'ubuntu@20.04': ['Dockerfile:6', '.github/workflows/ci.yml:4'],
      'aws-lambda@nodejs14.x': ['serverless.yml:4', 'infra/main.tf:2'],
      'aws-lambda@nodejs16.x': ['template.yaml:5', 'infra/app.ts:4'],
      'aws-lambda@python3.8': ['serverless.yml:7', 'infra/app.ts:8'],
      'ai-model@gpt-3.5-turbo': ['src/api.ts:1', 'src/api.ts:3'],
      'ai-model@text-davinci-003': ['src/api.ts:2'],
      'ai-model@claude-instant-1.2': ['src/legacy.py:1'],
    }
    for (const [k, expectedUsages] of Object.entries(expected)) {
      expect(usages(byKey.get(k)), k).toEqual([...expectedUsages].sort())
    }
  })

  it('keeps the literal text and the artifact kind', () => {
    expect(byKey.get('nodejs@16')?.raw).toEqual(expect.arrayContaining(['"node": "16.x"', 'FROM node:16-alpine AS build']))
    expect(byKey.get('nodejs@16')?.kind).toBe('runtime')
    expect(byKey.get('ubuntu@20.04')?.kind).toBe('base-image') // merged FROM (base-image) + runs-on (ci-runner): highest-priority kind wins
    expect(byKey.get('ai-model@text-davinci-003')?.kind).toBe('model')
  })

  it('marks inferred versions as medium confidence (requires-python)', () => {
    expect(byKey.get('python@3.7')?.confidence).toBe('high')
    expect(extractFromFile({ path: 'pyproject.toml', content: 'requires-python = ">=3.7"' })[0]?.confidence).toBe('medium')
    expect(byKey.get('python@3.8')?.confidence).toBe('high')
  })

  it('merges declarations across files (P5)', () => {
    expect(byKey.get('nodejs@16')?.usages).toHaveLength(2)
    expect(artifacts.filter((a) => a.product === 'nodejs' && a.cycle === '16')).toHaveLength(1)
  })

  it('never extracts from prose (P4)', () => {
    const readme = files.find((f) => f.path === 'README.md') as SourceFile
    expect(extractFromFile(readme)).toEqual([])
  })

  it('does not read excluded files at all', () => {
    expect(artifacts.some((a) => a.cycle === '10')).toBe(false)
    expect(artifacts.some((a) => a.usages.some((u) => u.file.includes('node_modules')))).toBe(false)
  })
})

describe('per-source edge cases', () => {
  it('package.json: engines and volta, major only, ignores unparsable JSON', () => {
    const out = extractArtifacts([
      { path: 'package.json', content: JSON.stringify({ engines: { node: 'v18.17.0' }, volta: { node: '20.11.1' } }) },
      { path: 'broken/package.json', content: '{ not json' },
    ])
    expect(out.map((a) => key(a.product, a.cycle)).sort()).toEqual(['nodejs@18', 'nodejs@20'])
  })

  it('Dockerfile: known images map, unknown images and latest are ignored', () => {
    const out = extractArtifacts([{
      path: 'Dockerfile',
      content: 'FROM golang:1.19 AS build\nFROM ruby:3.0\nFROM debian:11-slim\nFROM amazonlinux:2\nFROM openjdk:11-jdk\nFROM alpine:3.18\nFROM nginx\n',
    }])
    expect(out.map((a) => key(a.product, a.cycle)).sort()).toEqual([
      'amazon-linux@2', 'debian@11', 'go@1.19', 'oracle-jdk@11', 'ruby@3.0',
    ])
  })

  it('CDK Runtime enums map to Lambda cycle ids', () => {
    const out = extractArtifacts([{
      path: 'infra/stack.ts',
      content: "runtime: lambda.Runtime.PYTHON_3_9,\nruntime: lambda.Runtime.DOTNET_8,\nruntime: lambda.Runtime.PROVIDED_AL2023,\nconst notRuntime = Runtime.NOT_A_REAL_ENUM;",
    }])
    expect(out.map((a) => a.cycle).sort()).toEqual(['dotnet8', 'provided.al2023', 'python3.9'])
  })

  it('GitHub Actions: node-version / python-version / runs-on', () => {
    const out = extractArtifacts([{
      path: '.github/workflows/deploy.yml',
      content: "runs-on: windows-2022\n- uses: actions/setup-node@v4\n  with:\n    node-version: 20\n- uses: actions/setup-python@v5\n  with:\n    python-version: '3.12'\n",
    }])
    expect(out.map((a) => key(a.product, a.cycle)).sort()).toEqual(['nodejs@20', 'python@3.12'])
  })

  it('AI model table lookup is exact (word boundaries) and carries a source URL', () => {
    const m = findModel('text-davinci-003')
    expect(m?.eol).toBe('2024-01-04')
    expect(m?.source).toMatch(/^https:/)
    const out = extractArtifacts([{ path: 'x.py', content: 'model = "my-text-davinci-003-finetune"\n' }])
    expect(out).toEqual([])
  })
})
