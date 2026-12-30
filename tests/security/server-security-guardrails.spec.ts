import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

function collectTsFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const files: string[] = []

  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      files.push(...collectTsFiles(fullPath))
    } else if (entry.endsWith('.ts') || entry.endsWith('.mts') || entry.endsWith('.js')) {
      files.push(fullPath)
    }
  }

  return files
}

describe('Server Security Guardrails', () => {
  const rootDir = resolve(process.cwd())
  const serverDir = join(rootDir, 'server')

  it('must not expose the removed /api/admin/users endpoint', () => {
    const legacyAdminUsersEndpoint = join(serverDir, 'api', 'admin', 'users.post.ts')
    expect(existsSync(legacyAdminUsersEndpoint)).toBe(false)
  })

  it('must not use serverSupabaseServiceRole in any server route without explicit auth/role verification', () => {
    const serverFiles = collectTsFiles(serverDir)
    const violations: string[] = []

    for (const filePath of serverFiles) {
      const content = readFileSync(filePath, 'utf-8')
      if (!content.includes('serverSupabaseServiceRole')) continue

      const hasUserCheck =
        content.includes('serverSupabaseUser') || content.includes('serverSupabaseClient')
      if (!hasUserCheck) {
        violations.push(filePath)
      }
    }

    expect(violations).toEqual([])
  })
})
