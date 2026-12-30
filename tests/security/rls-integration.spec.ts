import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Database } from '~/types/database.types'

const RUN_INTEGRATION = process.env.RUN_SECURITY_INTEGRATION === 'true'

function loadLocalEnv(): Record<string, string> {
  const envPath = resolve(process.cwd(), '.env')
  if (!existsSync(envPath)) return {}

  const result: Record<string, string> = {}
  const lines = readFileSync(envPath, 'utf-8').split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

function getSupabaseConfig(): { url: string; anonKey: string } {
  const fileEnv = loadLocalEnv()
  const url =
    process.env.NUXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    fileEnv.NUXT_PUBLIC_SUPABASE_URL ||
    fileEnv.SUPABASE_URL ||
    'http://127.0.0.1:54321'
  const anonKey =
    process.env.NUXT_PUBLIC_SUPABASE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    fileEnv.NUXT_PUBLIC_SUPABASE_KEY ||
    fileEnv.SUPABASE_KEY ||
    fileEnv.SUPABASE_ANON_KEY ||
    ''

  return { url, anonKey }
}

function createTypedClient(url: string, anonKey: string): SupabaseClient<Database> {
  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

async function signInOrNull(
  url: string,
  anonKey: string,
  email: string,
  password: string,
): Promise<{ client: SupabaseClient<Database>; userId: string } | null> {
  const client = createTypedClient(url, anonKey)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    return null
  }
  return { client, userId: data.user.id }
}

describe.skipIf(!RUN_INTEGRATION)(
  'Supabase Local Security Integration (PostgREST + RPC + Storage)',
  () => {
    const { url, anonKey } = getSupabaseConfig()
    const seedPassword = process.env.SECURITY_TEST_PASSWORD || '123456'

    let anonClient: SupabaseClient<Database>
    let standardUser: { client: SupabaseClient<Database>; userId: string } | null = null
    let schoolUser: { client: SupabaseClient<Database>; userId: string } | null = null
    let iirgdUser: { client: SupabaseClient<Database>; userId: string } | null = null
    let ugeUser: { client: SupabaseClient<Database>; userId: string } | null = null

    beforeAll(async () => {
      if (!anonKey) {
        throw new Error(
          'Missing SUPABASE_KEY / SUPABASE_ANON_KEY in environment or .env to run security integration tests.',
        )
      }

      anonClient = createTypedClient(url, anonKey)
      standardUser = await signInOrNull(url, anonKey, 'user@user.com', seedPassword)
      schoolUser = await signInOrNull(url, anonKey, 'user@school.com', seedPassword)
      iirgdUser = await signInOrNull(url, anonKey, 'user@rg.com', seedPassword)
      ugeUser = await signInOrNull(url, anonKey, 'uge@uge.com', seedPassword)
    })

    afterAll(async () => {
      await Promise.all([
        standardUser?.client.auth.signOut(),
        schoolUser?.client.auth.signOut(),
        iirgdUser?.client.auth.signOut(),
        ugeUser?.client.auth.signOut(),
      ])
    })

    it('blocks anonymous access to sensitive tables via PostgREST', async () => {
      const tables = [
        'profiles',
        'logs',
        'iirgd_citizens',
        'iirgd_demands',
        'school_incidents',
        'election_votes',
      ] as const

      for (const table of tables) {
        const { data, error } = await anonClient.from(table).select('id').limit(5)
        if (!error) {
          expect(data, `anon unexpectedly read rows from ${table}`).toEqual([])
        }
      }
    })

    it('blocks anonymous execution of admin backup RPC', async () => {
      const { data, error } = await anonClient.rpc('generate_system_backup')
      expect(error).not.toBeNull()
      expect(data).toBeNull()
    })

    it('blocks standard user from self-promoting role or calling backup RPCs', async () => {
      if (!standardUser) {
        console.warn(
          '[rls-integration] Skipping authenticated seed checks: user@user.com not found (local DB may contain restored backup without seed users).',
        )
        return
      }

      const { error: promoteError } = await standardUser.client
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', standardUser.userId)
      expect(promoteError).not.toBeNull()

      const { error: backupError } = await standardUser.client.rpc('generate_system_backup')
      expect(backupError).not.toBeNull()

      const { error: restoreError } = await standardUser.client.rpc('restore_system_backup', {
        p_payload: {},
      })
      expect(restoreError).not.toBeNull()
    })

    it('enforces cross-module isolation across school, IIRGD, and elections tables', async () => {
      if (!schoolUser || !iirgdUser || !ugeUser) {
        console.warn(
          '[rls-integration] Skipping cross-module checks: one or more seed.sql accounts are unavailable.',
        )
        return
      }

      const schoolReadingIirgd = await schoolUser.client
        .from('iirgd_citizens')
        .select('id')
        .limit(5)
      if (!schoolReadingIirgd.error) {
        expect(schoolReadingIirgd.data).toEqual([])
      }

      const iirgdReadingSchools = await iirgdUser.client
        .from('school_incidents')
        .select('id')
        .limit(5)
      if (!iirgdReadingSchools.error) {
        expect(iirgdReadingSchools.data).toEqual([])
      }

      const ugeReadingVotes = await ugeUser.client.from('election_votes').select('id').limit(5)
      if (!ugeReadingVotes.error) {
        expect(ugeReadingVotes.data).toEqual([])
      }
    })

    it('blocks uploading an avatar into another users folder in Storage', async () => {
      if (!standardUser || !ugeUser) {
        console.warn(
          '[rls-integration] Skipping storage ownership check: seed accounts unavailable.',
        )
        return
      }

      const targetPath = `${ugeUser.userId}/security-test-unauthorized.png`
      const payload = new Blob(['fake-png-content'], { type: 'image/png' })

      const { error } = await standardUser.client.storage
        .from('avatars')
        .upload(targetPath, payload, { upsert: true })

      expect(error).not.toBeNull()
    })
  },
)
