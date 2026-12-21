import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useAuth } from '../../app/composables/useAuth'

const {
  navigateToMock,
  signOutMock,
  signInWithPasswordMock,
  resetPasswordForEmailMock,
  updateUserMock,
  getUserMock,
  getSessionMock,
  onAuthStateChangeMock,
  logActionMock,
  pluckMock,
  cookieRef,
  routeRef,
  userRef,
} = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  signOutMock: vi.fn(),
  signInWithPasswordMock: vi.fn(),
  resetPasswordForEmailMock: vi.fn(),
  updateUserMock: vi.fn(),
  getUserMock: vi.fn(),
  getSessionMock: vi.fn(),
  onAuthStateChangeMock: vi.fn(),
  logActionMock: vi.fn(),
  pluckMock: vi.fn(),
  cookieRef: { value: null as string | null },
  routeRef: { query: {} as Record<string, string> },
  userRef: {
    value: { id: 'user-1', email: 'user@example.com' } as { id: string; email?: string } | null,
  },
}))

mockNuxtImport('useRoute', () => () => routeRef)
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useSupabaseCookieRedirect', () => () => ({
  pluck: pluckMock,
}))
mockNuxtImport('useCookie', () => () => cookieRef)
mockNuxtImport('useSupabaseClient', () =>
  vi.fn(() => ({
    from: vi.fn(),
    auth: {
      signInWithPassword: signInWithPasswordMock,
      signOut: signOutMock,
      getSession: getSessionMock,
      getUser: getUserMock,
      resetPasswordForEmail: resetPasswordForEmailMock,
      updateUser: updateUserMock,
      onAuthStateChange: onAuthStateChangeMock,
    },
  })),
)
mockNuxtImport('useSupabaseUser', () => vi.fn(() => userRef))
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    userRef.value = { id: 'user-1', email: 'user@example.com' }
  })

  it('should be defined', () => {
    const composable = useAuth()
    expect(composable).toBeDefined()
  })

  it('should signOut and redirect to /login by default when no route is provided', async () => {
    const { signOut } = useAuth()
    await signOut()

    expect(logActionMock).toHaveBeenCalledWith('LOGOUT', 'Usuário fez logoff do sistema.', 'user-1')
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(navigateToMock).toHaveBeenCalledWith('/login')
  })

  it('should signOut and redirect to custom route when a valid string is provided', async () => {
    const { signOut } = useAuth()
    await signOut('/login?error=inactive')

    expect(logActionMock).toHaveBeenCalledWith('LOGOUT', 'Usuário fez logoff do sistema.', 'user-1')
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(navigateToMock).toHaveBeenCalledWith('/login?error=inactive')
  })

  it('should safely fallback to /login if a non-string argument (like DOM click event) is passed', async () => {
    const { signOut } = useAuth()
    await signOut({ target: {} } as unknown as string)

    expect(logActionMock).toHaveBeenCalledWith('LOGOUT', 'Usuário fez logoff do sistema.', 'user-1')
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(navigateToMock).toHaveBeenCalledWith('/login')
  })

  describe('getRedirectUrl', () => {
    it('returns path from route.query.redirect when present', () => {
      routeRef.query = { redirect: '/elections/abc/ballot-box/def' }
      pluckMock.mockReturnValue('/other')
      cookieRef.value = null

      const { getRedirectUrl } = useAuth()
      expect(getRedirectUrl()).toBe('/elections/abc/ballot-box/def')
      routeRef.query = {}
    })

    it('returns path from useSupabaseCookieRedirect when available', () => {
      pluckMock.mockReturnValue('/elections/123/ballot-box/456')
      cookieRef.value = null

      const { getRedirectUrl } = useAuth()
      expect(getRedirectUrl()).toBe('/elections/123/ballot-box/456')
    })

    it('returns path from cookie fallback when useSupabaseCookieRedirect returns null', () => {
      pluckMock.mockReturnValue(null)
      cookieRef.value = '/demands'

      const { getRedirectUrl } = useAuth()
      expect(getRedirectUrl()).toBe('/demands')
      expect(cookieRef.value).toBeNull()
    })

    it('returns default "/" when no redirect path is stored', () => {
      pluckMock.mockReturnValue(null)
      cookieRef.value = null

      const { getRedirectUrl } = useAuth()
      expect(getRedirectUrl()).toBe('/')
    })
  })

  describe('password recovery and change', () => {
    it('calls supabase.auth.resetPasswordForEmail with redirectTo', async () => {
      resetPasswordForEmailMock.mockResolvedValueOnce({ data: {}, error: null })

      const { resetPasswordForEmail } = useAuth()
      const result = await resetPasswordForEmail(
        'user@example.com',
        'http://localhost:3000/reset-password',
      )

      expect(resetPasswordForEmailMock).toHaveBeenCalledWith('user@example.com', {
        redirectTo: 'http://localhost:3000/reset-password',
      })
      expect(result.error).toBeNull()
    })

    it('updates password and logs RESET_PASSWORD by default', async () => {
      updateUserMock.mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      })

      const { updatePassword } = useAuth()
      const result = await updatePassword('novaSenha123')

      expect(updateUserMock).toHaveBeenCalledWith({ password: 'novaSenha123' })
      expect(logActionMock).toHaveBeenCalledWith(
        'RESET_PASSWORD',
        'O usuário redefiniu sua senha via link de recuperação.',
        'user-1',
      )
      expect(result.error).toBeNull()
    })

    it('does not log when updatePassword returns an error', async () => {
      const apiError = new Error('Weak password')
      updateUserMock.mockResolvedValueOnce({ data: { user: null }, error: apiError })

      const { updatePassword } = useAuth()
      const result = await updatePassword('123')

      expect(result.error).toBe(apiError)
      expect(logActionMock).not.toHaveBeenCalled()
    })

    it('reauthenticates and updates password in changePassword', async () => {
      signInWithPasswordMock.mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      })
      updateUserMock.mockResolvedValueOnce({
        data: { user: { id: 'user-1' } },
        error: null,
      })

      const { changePassword } = useAuth()
      const result = await changePassword('senhaAtual', 'novaSenha123')

      expect(signInWithPasswordMock).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: 'senhaAtual',
      })
      expect(updateUserMock).toHaveBeenCalledWith({ password: 'novaSenha123' })
      expect(logActionMock).toHaveBeenCalledWith(
        'UPDATE_PASSWORD',
        'O usuário alterou sua própria senha pelo perfil.',
        'user-1',
      )
      expect(result.error).toBeNull()
    })

    it('returns friendly error and skips updateUser when current password is wrong', async () => {
      signInWithPasswordMock.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Invalid login credentials'),
      })

      const { changePassword } = useAuth()
      const result = await changePassword('senhaErrada', 'novaSenha123')

      expect(result.error?.message).toBe('A senha atual está incorreta.')
      expect(updateUserMock).not.toHaveBeenCalled()
      expect(logActionMock).not.toHaveBeenCalled()
    })

    it('resolves waitForRecoverySession true immediately when session already exists', async () => {
      getSessionMock.mockResolvedValueOnce({ data: { session: { access_token: 'tok' } } })

      const { waitForRecoverySession } = useAuth()
      const hasSession = await waitForRecoverySession(50)

      expect(hasSession).toBe(true)
      expect(onAuthStateChangeMock).not.toHaveBeenCalled()
    })

    it('resolves waitForRecoverySession true when PASSWORD_RECOVERY event fires', async () => {
      const unsubscribeMock = vi.fn()
      getSessionMock.mockResolvedValueOnce({ data: { session: null } })
      onAuthStateChangeMock.mockImplementationOnce(
        (callback: (event: string, session: object | null) => void) => {
          setTimeout(() => callback('PASSWORD_RECOVERY', { access_token: 'tok' }), 10)
          return { data: { subscription: { unsubscribe: unsubscribeMock } } }
        },
      )

      const { waitForRecoverySession } = useAuth()
      const hasSession = await waitForRecoverySession(200)

      expect(hasSession).toBe(true)
      expect(unsubscribeMock).toHaveBeenCalledTimes(1)
    })

    it('resolves waitForRecoverySession false when timeout elapses without session', async () => {
      const unsubscribeMock = vi.fn()
      getSessionMock.mockResolvedValueOnce({ data: { session: null } })
      onAuthStateChangeMock.mockReturnValueOnce({
        data: { subscription: { unsubscribe: unsubscribeMock } },
      })

      const { waitForRecoverySession } = useAuth()
      const hasSession = await waitForRecoverySession(20)

      expect(hasSession).toBe(false)
      expect(unsubscribeMock).toHaveBeenCalledTimes(1)
    })
  })
})
