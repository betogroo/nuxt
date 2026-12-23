import type { RouteLocationNormalized } from 'vue-router'
import { useAuthSession } from '~/composables/useAuthSession'
import type { UserRole } from '~/types/route-meta'
import { hasAnyRole } from '~/utils/permissions'
import { APP_ROUTES } from '~/utils/routes'

/**
 * Shared route guard helper for role-restricted middlewares.
 * Ensures an authenticated session and loaded user profile, then validates role membership.
 */
export async function enforceRouteRoleGuard(
  to: RouteLocationNormalized,
  allowedRoles: readonly UserRole[],
) {
  const nuxtApp = tryUseNuxtApp()
  const { ensureUser } = useAuthSession()
  const { profile, fetchProfile } = useProfile()

  const runWithNuxt = <T>(fn: () => T): T => (nuxtApp ? nuxtApp.runWithContext(fn) : fn())

  const user = await ensureUser()

  if (!user) {
    if (nuxtApp) {
      try {
        const redirectInfo = nuxtApp.runWithContext(() => useSupabaseCookieRedirect())
        if (redirectInfo?.path) {
          redirectInfo.path.value = to.fullPath
        }
      } catch {
        // Ignore outside Nuxt/Supabase cookie context (e.g. unit tests)
      }
    }
    return runWithNuxt(() =>
      navigateTo({
        path: APP_ROUTES.login,
        query: { redirect: to.fullPath },
      }),
    )
  }

  if (!profile.value) {
    await fetchProfile()
  }

  if (!hasAnyRole(profile.value?.role, allowedRoles)) {
    return runWithNuxt(() => navigateTo(APP_ROUTES.home))
  }
}
