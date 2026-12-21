import { describe, expect, it } from 'vitest'
import { ROLES, ROLE_GROUPS } from '~/constants/roles'
import {
  canAccessElectionsRole,
  canAccessIirgdRole,
  canAccessSchoolsRole,
  canAccessUgeRole,
  canDeleteElectionsRole,
  canManageIirgdRole,
  canManageSchoolsRole,
  getRoleChipConfig,
  hasAnyRole,
  isAdminRole,
} from '~/utils/permissions'

describe('utils/permissions', () => {
  it('hasAnyRole returns false for null/undefined/empty and matches allowed roles strictly', () => {
    expect(hasAnyRole(null, ROLE_GROUPS.admin)).toBe(false)
    expect(hasAnyRole(undefined, ROLE_GROUPS.admin)).toBe(false)
    expect(hasAnyRole('', ROLE_GROUPS.admin)).toBe(false)
    expect(hasAnyRole(ROLES.ADMIN, ROLE_GROUPS.admin)).toBe(true)
    expect(hasAnyRole(ROLES.UGE, ROLE_GROUPS.admin)).toBe(false)
  })

  it('evaluates module role groups consistently across all domains', () => {
    expect(isAdminRole(ROLES.ADMIN)).toBe(true)
    expect(isAdminRole(ROLES.UGE)).toBe(false)

    expect(canAccessUgeRole(ROLES.ADMIN)).toBe(true)
    expect(canAccessUgeRole(ROLES.UGE)).toBe(true)
    expect(canAccessUgeRole(ROLES.IIRGD_USER)).toBe(false)

    expect(canAccessIirgdRole(ROLES.IIRGD_USER)).toBe(true)
    expect(canAccessIirgdRole(ROLES.IIRGD_MANAGER)).toBe(true)
    expect(canManageIirgdRole(ROLES.IIRGD_USER)).toBe(false)
    expect(canManageIirgdRole(ROLES.IIRGD_MANAGER)).toBe(true)

    expect(canAccessElectionsRole(ROLES.USER_ELECTION)).toBe(true)
    expect(canAccessElectionsRole(ROLES.UGE)).toBe(false)
    expect(canDeleteElectionsRole(ROLES.ADMIN_ELECTION)).toBe(true)
    expect(canDeleteElectionsRole(ROLES.MANAGER_ELECTION)).toBe(false)

    expect(canAccessSchoolsRole(ROLES.SCHOOL_USER)).toBe(true)
    expect(canManageSchoolsRole(ROLES.SCHOOL_USER)).toBe(false)
    expect(canManageSchoolsRole(ROLES.SCHOOL_MANAGER)).toBe(true)
  })

  it('getRoleChipConfig resolves configured chip metadata and falls back gracefully', () => {
    expect(getRoleChipConfig(ROLES.ADMIN)).toEqual({
      color: 'primary',
      label: 'Admin',
      variant: 'flat',
    })
    expect(getRoleChipConfig(null).label).toBe('Usuário')
    expect(getRoleChipConfig('custom-unknown-role')).toEqual({
      label: 'custom-unknown-role',
      color: 'primary',
      variant: 'flat',
    })
  })
})
