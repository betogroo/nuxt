import { ROLES, ROLE_GROUPS, USER_ROLE_CONFIG, type UserRoleChipConfig } from '~/constants/roles'
import type { UserRole } from '~/types/route-meta'

/**
 * Pure, framework-agnostic permission helpers shared between
 * route middlewares and the reactive `usePermissions` composable.
 */
export function hasAnyRole(
  role: string | null | undefined,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!role) return false
  return (allowedRoles as readonly string[]).includes(role)
}

export const isAdminRole = (role?: string | null): boolean => hasAnyRole(role, ROLE_GROUPS.admin)

export const canAccessUgeRole = (role?: string | null): boolean => hasAnyRole(role, ROLE_GROUPS.uge)

export const canAccessIirgdRole = (role?: string | null): boolean =>
  hasAnyRole(role, ROLE_GROUPS.iirgd)

export const canManageIirgdRole = (role?: string | null): boolean =>
  hasAnyRole(role, ROLE_GROUPS.iirgdManagement)

export const canAccessElectionsRole = (role?: string | null): boolean =>
  hasAnyRole(role, ROLE_GROUPS.elections)

export const canDeleteElectionsRole = (role?: string | null): boolean =>
  hasAnyRole(role, ROLE_GROUPS.electionsDeletion)

export const canAccessSchoolsRole = (role?: string | null): boolean =>
  hasAnyRole(role, ROLE_GROUPS.schools)

export const canManageSchoolsRole = (role?: string | null): boolean =>
  hasAnyRole(role, ROLE_GROUPS.schoolsManagement)

export function getRoleChipConfig(
  role: string | null | undefined,
  fallbackRole: UserRole = ROLES.USER,
): UserRoleChipConfig {
  const effective = role || fallbackRole
  return (
    USER_ROLE_CONFIG[effective] || {
      label: effective,
      color: 'primary',
      variant: 'flat',
    }
  )
}
