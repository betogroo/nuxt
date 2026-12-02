import { enforceRouteRoleGuard } from '~/composables/useRouteRoleGuard'
import { ROLE_GROUPS } from '~/constants/roles'

export default defineNuxtRouteMiddleware((to) => enforceRouteRoleGuard(to, ROLE_GROUPS.elections))
