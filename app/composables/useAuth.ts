export const useAuth = () => {
  const nuxtApp = tryUseNuxtApp()
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()
  const { logAction } = useLogger()

  const signInWithPassword = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (!error && data.user) {
      await logAction('LOGIN', 'Acesso via senha', data.user.id)
    }

    return { data, error }
  }

  const sendOtp = async (email: string, emailRedirectTo?: string) => {
    const { data, error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo,
      },
    })
    return { data, error }
  }

  const verifyOtpCode = async (email: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'email',
    })

    if (!error && data.user) {
      await logAction('LOGIN', 'Acesso via código OTP', data.user.id)
    }

    return { data, error }
  }

  const getRedirectUrl = () => {
    // 1. Prioriza query param ?redirect=...
    try {
      const route = useRoute()
      const queryRedirect = route?.query?.redirect
      if (typeof queryRedirect === 'string' && queryRedirect.startsWith('/')) {
        return queryRedirect
      }
    } catch {
      // Ignora erro fora de contexto de rota
    }

    // 2. Verifica helper de cookie do Supabase
    try {
      const redirectInfo = useSupabaseCookieRedirect()
      const path = redirectInfo?.pluck?.()
      if (path && typeof path === 'string' && path.startsWith('/')) return path
    } catch {
      // Ignora erro caso useSupabaseCookieRedirect não esteja disponível
    }

    // 3. Fallback para cookie manual
    const redirectCookie = useCookie('sb-redirect-path')
    const path = redirectCookie.value || '/'
    // Limpa o cookie
    redirectCookie.value = null
    return path
  }

  const signUp = async (email: string, password: string, emailRedirectTo: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
      },
    })

    if (!error && data.session) {
      await logAction(
        'REGISTER',
        'Novo usuário registrado no sistema (login automático)',
        data.session.user.id,
      )
    }

    return { data, error }
  }

  const resetPasswordForEmail = async (email: string, redirectTo: string) => {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    })
    return { data, error }
  }

  const updatePassword = async (
    newPassword: string,
    logMeta?: { action?: string; description?: string },
  ) => {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (!error) {
      await logAction(
        logMeta?.action ?? 'RESET_PASSWORD',
        logMeta?.description ?? 'O usuário redefiniu sua senha via link de recuperação.',
        data.user?.id,
      )
    }

    return { data, error }
  }

  const changePassword = async (currentPassword: string, newPassword: string) => {
    let email = user.value?.email
    if (!email) {
      const { data: userData } = await supabase.auth.getUser()
      email = userData.user?.email
    }

    if (!email) {
      return {
        data: null,
        error: new Error('Não foi possível identificar o e-mail do usuário autenticado.'),
      }
    }

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    })

    if (reauthError) {
      return {
        data: null,
        error: new Error('A senha atual está incorreta.'),
      }
    }

    return await updatePassword(newPassword, {
      action: 'UPDATE_PASSWORD',
      description: 'O usuário alterou sua própria senha pelo perfil.',
    })
  }

  const waitForRecoverySession = async (timeoutMs: number = 3000): Promise<boolean> => {
    const { data } = await supabase.auth.getSession()
    if (data.session) {
      return true
    }

    return await new Promise<boolean>((resolve) => {
      let settled = false
      let timer: ReturnType<typeof setTimeout> | null = null

      const finish = (hasSession: boolean, unsubscribe?: () => void) => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        unsubscribe?.()
        resolve(hasSession)
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
          finish(true, () => subscription.unsubscribe())
        }
      })

      timer = setTimeout(() => {
        finish(false, () => subscription.unsubscribe())
      }, timeoutMs)
    })
  }

  const signOut = async (redirectTo: string = '/login') => {
    if (user.value) {
      await logAction('LOGOUT', 'Usuário fez logoff do sistema.', user.value.id)
    }
    await supabase.auth.signOut()
    const target = typeof redirectTo === 'string' && redirectTo ? redirectTo : '/login'
    if (nuxtApp) {
      await nuxtApp.runWithContext(() => navigateTo(target))
    } else {
      await navigateTo(target)
    }
  }

  return {
    user,
    signInWithPassword,
    sendOtp,
    verifyOtpCode,
    getRedirectUrl,
    signUp,
    resetPasswordForEmail,
    updatePassword,
    changePassword,
    waitForRecoverySession,
    signOut,
  }
}
