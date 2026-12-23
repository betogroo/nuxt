import { useAuthSession } from '~/composables/useAuthSession'

export default defineNuxtRouteMiddleware(async (to) => {
  // Ignora rotas públicas
  const publicRoutes = ['/login', '/register', '/about', '/forgot-password', '/reset-password']
  if (publicRoutes.includes(to.path)) {
    return
  }

  const { ensureUser } = useAuthSession()
  const { profile, fetchProfile } = useProfile()
  const { signOut } = useAuth()

  const user = await ensureUser()
  if (!user) return

  if (!profile.value) {
    await fetchProfile()
  }

  // Se o usuário estiver inativo, faz o logout e redireciona
  if (profile.value && profile.value.is_active === false) {
    return await signOut('/login?error=inactive')
  }
})
