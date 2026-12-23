import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import ugeMiddleware from '~/middleware/uge'

// Nuxt module mocks
const { navigateToMock, useProfileMock, ensureUserMock } = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  useProfileMock: vi.fn(),
  ensureUserMock: vi.fn(),
}))
mockNuxtImport('navigateTo', () => navigateToMock)

mockNuxtImport('useSupabaseUser', () => {
  return () => ({ value: { id: '123' } })
})
mockNuxtImport('useAuthSession', () => () => ({
  ensureUser: ensureUserMock,
}))

const profileRef = { value: { role: 'user' } } as never
mockNuxtImport('useProfile', () => useProfileMock)

mockNuxtImport('defineNuxtRouteMiddleware', () => (fn: never) => fn)

describe('UGE Middleware', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    profileRef.value = { role: 'user' }
    ensureUserMock.mockResolvedValue({ id: '123' })
    useProfileMock.mockReturnValue({
      profile: profileRef,
      fetchProfile: vi.fn(),
    })
  })

  it('should allow access if user is admin', async () => {
    profileRef.value = { role: 'admin' }
    await ugeMiddleware({} as never, {} as never)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('should allow access if user is uge', async () => {
    profileRef.value = { role: 'uge' }
    await ugeMiddleware({} as never, {} as never)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('should NOT allow access if user is generic user', async () => {
    profileRef.value = { role: 'user' }
    await ugeMiddleware({} as never, {} as never)
    expect(navigateToMock).toHaveBeenCalledWith('/')
  })

  it('should NOT allow access if user is iirgd', async () => {
    profileRef.value = { role: 'iirgd' }
    await ugeMiddleware({} as never, {} as never)
    expect(navigateToMock).toHaveBeenCalledWith('/')
  })

  it('should call useProfile synchronously before ensureUser resolves to preserve Nuxt SSR context', async () => {
    profileRef.value = { role: 'uge' }
    let resolveEnsureUser!: (value: { id: string }) => void
    ensureUserMock.mockReturnValue(
      new Promise<{ id: string }>((resolve) => {
        resolveEnsureUser = resolve
      }),
    )

    const guardPromise = ugeMiddleware({} as never, {} as never)

    // useProfile MUST already have been called before the first await resolves
    expect(useProfileMock).toHaveBeenCalledTimes(1)

    resolveEnsureUser({ id: '123' })
    await guardPromise
    expect(navigateToMock).not.toHaveBeenCalled()
  })
})
