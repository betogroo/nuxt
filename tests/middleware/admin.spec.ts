import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import adminMiddleware from '~/middleware/admin'

const { navigateToMock, ensureUserMock, fetchProfileMock } = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  ensureUserMock: vi.fn(),
  fetchProfileMock: vi.fn(),
}))

mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useAuthSession', () => () => ({
  ensureUser: ensureUserMock,
}))

const profileRef = { value: { role: 'user' } as { role: string } | null }
mockNuxtImport('useProfile', () => () => ({
  profile: profileRef,
  fetchProfile: fetchProfileMock,
}))

mockNuxtImport('defineNuxtRouteMiddleware', () => (fn: never) => fn)

describe('Admin Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ensureUserMock.mockResolvedValue({ id: '123' })
    profileRef.value = { role: 'user' }
  })

  it('redirects unauthenticated users to /login with redirect query', async () => {
    ensureUserMock.mockResolvedValueOnce(null)
    await adminMiddleware({ fullPath: '/admin/units' } as never, {} as never)
    expect(navigateToMock).toHaveBeenCalledWith({
      path: '/login',
      query: { redirect: '/admin/units' },
    })
  })

  it('allows access when user role is admin', async () => {
    profileRef.value = { role: 'admin' }
    await adminMiddleware({ fullPath: '/admin' } as never, {} as never)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('fetches profile when not yet loaded and blocks non-admin roles', async () => {
    profileRef.value = null
    fetchProfileMock.mockImplementationOnce(async () => {
      profileRef.value = { role: 'uge' }
    })

    await adminMiddleware({ fullPath: '/admin' } as never, {} as never)

    expect(fetchProfileMock).toHaveBeenCalledTimes(1)
    expect(navigateToMock).toHaveBeenCalledWith('/')
  })
})
