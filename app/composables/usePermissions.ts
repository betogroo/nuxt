import { computed } from 'vue'
import type { DemandRow } from '~/composables/useDemands'
import { isIirgdDemandConcluded } from '~/constants/iirgd-status'
import { ROLES } from '~/constants/roles'
import {
  canAccessElectionsRole,
  canAccessIirgdRole,
  canAccessSchoolsRole,
  canAccessUgeRole,
  canDeleteElectionsRole,
  canManageIirgdRole,
  canManageSchoolsRole,
  getRoleChipConfig,
  isAdminRole,
} from '~/utils/permissions'

export interface DemandResponsibleEntry {
  user_id?: string | null
}

export interface DemandPermissionEntity {
  user_id?: string | null
  demand_responsibles?: DemandResponsibleEntry[] | null
}

/**
 * Composable centralizado para regras de permissão de domínio.
 * Compartilha a mesma fonte de verdade (`app/utils/permissions.ts` + `ROLE_GROUPS`) com os middlewares.
 */
export function usePermissions() {
  const { profile } = useProfile()
  const { userId } = useCurrentUserId()

  const isAdmin = computed(() => isAdminRole(profile.value?.role))
  const isIirgdUser = computed(() => profile.value?.role === ROLES.IIRGD_USER)
  const canAccessUge = computed(() => canAccessUgeRole(profile.value?.role))
  const canAccessIirgd = computed(() => canAccessIirgdRole(profile.value?.role))
  const currentRoleConfig = computed(() => getRoleChipConfig(profile.value?.role))

  /**
   * Determina se o usuário logado tem perfil de gestão no módulo IIRGD (admin ou iirgd_manager).
   */
  const canManageIirgd = computed(() => canManageIirgdRole(profile.value?.role))

  /**
   * Determina se o usuário logado pode editar status na listagem do IIRGD.
   */
  const canEditIirgdStatus = computed(() => profile.value?.role !== ROLES.IIRGD_USER)

  /**
   * Determina se o usuário logado pode alterar o status de uma demanda IIRGD para `other_pending`.
   * Regra: gestores/admin sempre podem; `iirgd_user` pode apenas em demandas ainda não concluídas.
   */
  const canMarkIirgdOtherPending = (status?: string | null): boolean => {
    if (canManageIirgd.value) return true
    if (!isIirgdUser.value) return false
    return !isIirgdDemandConcluded(status)
  }

  /**
   * Determina se o usuário logado pode excluir definitivamente uma demanda do IIRGD.
   * Regra: apenas administradores (`admin`).
   */
  const canDeleteIirgdDemand = computed(() => isAdmin.value)

  const isOwnerOrAdmin = (entity: Pick<DemandRow, 'user_id'> | null | undefined): boolean => {
    if (!entity) return false
    if (isAdmin.value) return true

    const currentId = userId.value || profile.value?.id
    return !!currentId && entity.user_id === currentId
  }

  const isResponsibleForDemand = (
    demand: DemandPermissionEntity | null | undefined,
    externalResponsibles?: Array<DemandResponsibleEntry | null> | null,
  ): boolean => {
    const currentId = userId.value || profile.value?.id
    if (!currentId) return false

    const responsiblesList = externalResponsibles ?? demand?.demand_responsibles
    if (!Array.isArray(responsiblesList)) return false

    return responsiblesList.some((r) => r?.user_id === currentId)
  }

  /**
   * Determina se o usuário logado tem permissão para trabalhar/editar uma demanda.
   * Regra: administrador, o próprio criador da demanda ou um dos responsáveis vinculados à demanda.
   */
  const canEditDemand = (
    demand: DemandPermissionEntity | null | undefined,
    externalResponsibles?: Array<DemandResponsibleEntry | null> | null,
  ): boolean => {
    if (!demand) return false
    if (isOwnerOrAdmin(demand as Pick<DemandRow, 'user_id'>)) return true
    return isResponsibleForDemand(demand, externalResponsibles)
  }

  /**
   * Determina se o usuário logado tem permissão para excluir uma demanda.
   * Regra: administrador ou o próprio criador da demanda.
   */
  const canDeleteDemand = (demand: Pick<DemandRow, 'user_id'> | null | undefined): boolean =>
    isOwnerOrAdmin(demand)

  /**
   * Determina se o usuário logado tem permissão para gerenciar (criar/editar) eleições.
   * Regra: admin, admin-election, manager-election ou user-election.
   */
  const canManageElections = (): boolean => canAccessElectionsRole(profile.value?.role)

  /**
   * Determina se o usuário logado tem permissão para excluir eleições (safe delete).
   * Regra: admin ou admin-election.
   */
  const canDeleteElections = (): boolean => canDeleteElectionsRole(profile.value?.role)

  /**
   * Determina se o usuário logado tem permissão para acessar o módulo Escola.
   * Regra: admin, school-manager ou school-user.
   */
  const canAccessSchools = (): boolean => canAccessSchoolsRole(profile.value?.role)

  /**
   * Determina se o usuário logado tem permissão de gestão no módulo Escola.
   * Regra: admin ou school-manager.
   */
  const canManageSchools = (): boolean => canManageSchoolsRole(profile.value?.role)

  /**
   * Determina se o usuário logado tem permissão total (exclusão) no módulo Escola.
   * Regra: admin.
   */
  const canDeleteSchools = (): boolean => isAdminRole(profile.value?.role)

  /**
   * Determina se o usuário pode visualizar todas as ocorrências escolares (não apenas as suas).
   * Regra: admin ou school-manager.
   */
  const canViewAllSchoolIncidents = (): boolean => canManageSchoolsRole(profile.value?.role)

  /**
   * Determina se o usuário pode registrar novas ocorrências escolares.
   * Regra: admin, school-manager ou school-user.
   */
  const canCreateSchoolIncident = (): boolean => canAccessSchoolsRole(profile.value?.role)

  /**
   * Determina se o usuário pode abrir/visualizar os detalhes de uma ocorrência específica.
   * Regra: admin, school-manager, ou criador da ocorrência (school-user).
   */
  const canViewSchoolIncident = (incident: { created_by?: string } | null | undefined): boolean => {
    if (!incident) return false
    const role = profile.value?.role
    if (canManageSchoolsRole(role)) return true
    if (role === ROLES.SCHOOL_USER && incident.created_by === userId.value) return true
    return false
  }

  /**
   * Determina se o usuário pode excluir uma ocorrência escolar.
   * Regra: admin.
   */
  const canDeleteSchoolIncident = (): boolean => isAdminRole(profile.value?.role)

  /**
   * Determina se o usuário pode gerenciar planilhas de levantamento para o almoxarifado.
   * Regra: admin ou uge.
   */
  const canManageWarehouseSheets = computed(() => canAccessUgeRole(profile.value?.role))

  return {
    isAdmin,
    isIirgdUser,
    canAccessUge,
    canAccessIirgd,
    currentRoleConfig,
    canManageIirgd,
    canEditIirgdStatus,
    canMarkIirgdOtherPending,
    canDeleteIirgdDemand,
    canEditDemand,
    canDeleteDemand,
    canManageElections,
    canDeleteElections,
    canAccessSchools,
    canManageSchools,
    canDeleteSchools,
    canViewAllSchoolIncidents,
    canCreateSchoolIncident,
    canViewSchoolIncident,
    canDeleteSchoolIncident,
    canManageWarehouseSheets,
  }
}
