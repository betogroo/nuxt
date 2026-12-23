import type { NavTarget, NavGroup, UserRole } from '~/types/route-meta'
import type { IconName } from '~/components/ui/icons'
import { ROLES } from '~/constants/roles'
import { hasAnyRole } from '~/utils/permissions'

export type NavWorkspaceId = 'management' | 'iirgd' | 'elections' | 'schools'

export interface NavWorkspaceMeta {
  id: NavWorkspaceId
  label: string
  icon: IconName
  section: NavSection
}

export interface NavLinkMeta {
  path: string
  label: string
  subtitle: string
  icon: string
  color: string
  roles: UserRole[]
  showIn: NavTarget[]
  navGroup: NavGroup
  navSubgroup?: string
  navOrder: number
}

export interface NavSubgroupMeta {
  id: string
  label: string
  icon: string
  links: NavLinkMeta[]
}

export interface NavSection {
  group: NavGroup
  label: string
  directLinks: NavLinkMeta[]
  subgroups: NavSubgroupMeta[]
}

const GROUP_LABELS: Record<NavGroup, string> = {
  public: '',
  management: 'Gestão',
  iirgd: 'IIRGD',
  elections: 'Eleições',
  schools: 'Escola',
  admin: 'Administração',
  info: '',
}

const GROUP_ORDER: Record<NavGroup, number> = {
  public: 0,
  management: 1,
  iirgd: 2,
  elections: 3,
  schools: 4,
  admin: 5,
  info: 6,
}

const SUBGROUP_DEFINITIONS: Record<string, { label: string; icon: string }> = {
  catalogs: {
    label: 'Cadastros Auxiliares',
    icon: 'categories',
  },
  system: {
    label: 'Configurações & Sistema',
    icon: 'settings',
  },
}

const WORKSPACE_DEFINITIONS: Record<NavWorkspaceId, { label: string; icon: IconName }> = {
  management: {
    label: 'Compras & Licitações',
    icon: 'recordsList',
  },
  iirgd: {
    label: 'IIRGD',
    icon: 'userBadge',
  },
  elections: {
    label: 'Eleições',
    icon: 'vote',
  },
  schools: {
    label: 'Escola',
    icon: 'school',
  },
}

const isWorkspaceGroup = (group: NavGroup): group is NavWorkspaceId => {
  return group in WORKSPACE_DEFINITIONS
}

export const useNavLinks = () => {
  const router = useRouter()
  const { profile } = useProfile()

  const userRole = computed<UserRole>(() => (profile.value?.role as UserRole) || ROLES.USER)

  /** All routes that opted-in to the navigation system via showIn (deduplicated by path) */
  const allNavLinks = computed<NavLinkMeta[]>(() => {
    const seenPaths = new Set<string>()
    return router
      .getRoutes()
      .filter((r) => {
        if (!Array.isArray(r.meta?.showIn) || (r.meta.showIn as NavTarget[]).length === 0) {
          return false
        }
        if (seenPaths.has(r.path)) {
          return false
        }
        seenPaths.add(r.path)
        return true
      })
      .map((r) => ({
        path: r.path,
        label: (r.meta.navLabel as string) || r.path,
        subtitle: (r.meta.navSubtitle as string) || '',
        icon: (r.meta.icon as string) || 'circle',
        color: (r.meta.navColor as string) || 'primary',
        roles: (r.meta.roles as UserRole[]) || [],
        showIn: (r.meta.showIn as NavTarget[]) || [],
        navGroup: (r.meta.navGroup as NavGroup) || 'public',
        navSubgroup: (r.meta.navSubgroup as string) || undefined,
        navOrder: (r.meta.navOrder as number) ?? 99,
      }))
      .sort((a, b) => {
        const groupDiff = GROUP_ORDER[a.navGroup] - GROUP_ORDER[b.navGroup]
        return groupDiff !== 0 ? groupDiff : a.navOrder - b.navOrder
      })
  })

  /** Filter links by the current user's role */
  const forRole = (links: NavLinkMeta[]) =>
    links.filter((l) => l.roles.length === 0 || hasAnyRole(userRole.value, l.roles))

  /** Filter links by nav target */
  const forTarget = (target: NavTarget) =>
    computed(() => forRole(allNavLinks.value.filter((l) => l.showIn.includes(target))))

  /** Flat list of drawer links filtered by role */
  const drawerLinks = forTarget('drawer')

  /** Drawer links grouped by navGroup for backward compatibility */
  const drawerByGroup = computed<Array<{ group: NavGroup; label: string; links: NavLinkMeta[] }>>(
    () => {
      const seen = new Set<NavGroup>()
      const result: Array<{ group: NavGroup; label: string; links: NavLinkMeta[] }> = []
      for (const link of drawerLinks.value) {
        if (!seen.has(link.navGroup)) {
          seen.add(link.navGroup)
          result.push({ group: link.navGroup, label: GROUP_LABELS[link.navGroup], links: [] })
        }
        result[result.length - 1].links.push(link)
      }
      return result
    },
  )

  /** Structured drawer navigation with direct links and collapsible subgroups */
  const drawerSections = computed<NavSection[]>(() => {
    return drawerByGroup.value.map((section) => {
      const directLinks: NavLinkMeta[] = []
      const subgroupMap = new Map<string, NavLinkMeta[]>()

      for (const link of section.links) {
        if (link.navSubgroup) {
          if (!subgroupMap.has(link.navSubgroup)) {
            subgroupMap.set(link.navSubgroup, [])
          }
          subgroupMap.get(link.navSubgroup)!.push(link)
        } else {
          directLinks.push(link)
        }
      }

      const subgroups: NavSubgroupMeta[] = []
      for (const [subgroupId, links] of subgroupMap.entries()) {
        const def = SUBGROUP_DEFINITIONS[subgroupId] || {
          label: subgroupId,
          icon: 'categories',
        }
        subgroups.push({
          id: `${section.group}-${subgroupId}`,
          label: def.label,
          icon: def.icon,
          links,
        })
      }

      return {
        group: section.group,
        label: section.label,
        directLinks,
        subgroups,
      }
    })
  })

  /** Available workspaces derived from permitted drawer sections */
  const availableWorkspaces = computed<NavWorkspaceMeta[]>(() => {
    return drawerSections.value
      .filter((section): section is NavSection & { group: NavWorkspaceId } =>
        isWorkspaceGroup(section.group),
      )
      .map((section) => {
        const def = WORKSPACE_DEFINITIONS[section.group]
        return {
          id: section.group,
          label: def.label,
          icon: def.icon,
          section,
        }
      })
  })

  /** Resolves which workspace owns the given path (supports exact and nested sub-routes) */
  const resolveWorkspaceForPath = (currentPath: string): NavWorkspaceId | null => {
    const normalized = currentPath.replace(/\/+$/, '') || '/'

    let bestMatch: { workspace: NavWorkspaceId; length: number } | null = null

    for (const ws of availableWorkspaces.value) {
      const allWsLinks = [
        ...ws.section.directLinks,
        ...ws.section.subgroups.flatMap((sg) => sg.links),
      ]
      for (const link of allWsLinks) {
        const linkPath = link.path.replace(/\/+$/, '') || '/'
        const isExact = normalized === linkPath
        const isPrefix = linkPath !== '/' && normalized.startsWith(`${linkPath}/`)
        if (isExact || isPrefix) {
          if (!bestMatch || linkPath.length > bestMatch.length) {
            bestMatch = { workspace: ws.id, length: linkPath.length }
          }
        }
      }
    }

    return bestMatch?.workspace || null
  }

  /** Returns drawer sections filtered to the selected workspace (preserving public, admin & info links) */
  const getDrawerSectionsForWorkspace = (workspaceId: NavWorkspaceId | null): NavSection[] => {
    if (availableWorkspaces.value.length <= 1 || !workspaceId) {
      return drawerSections.value
    }

    return drawerSections.value.filter(
      (section) =>
        section.group === 'public' ||
        section.group === workspaceId ||
        section.group === 'admin' ||
        section.group === 'info',
    )
  }

  /** Returns the initial (home) path for the given workspace based on permitted links */
  const getWorkspaceHomePath = (workspaceId: NavWorkspaceId): string | null => {
    const ws = availableWorkspaces.value.find((w) => w.id === workspaceId)
    if (!ws) return null
    return ws.section.directLinks[0]?.path ?? ws.section.subgroups[0]?.links[0]?.path ?? null
  }

  /** Cards for the home page quick-access section */
  const homeLinks = forTarget('home')

  /** Shortcut buttons for the admin dashboard */
  const adminShortcuts = forTarget('admin-shortcuts')

  return {
    drawerLinks,
    drawerByGroup,
    drawerSections,
    availableWorkspaces,
    resolveWorkspaceForPath,
    getDrawerSectionsForWorkspace,
    getWorkspaceHomePath,
    homeLinks,
    adminShortcuts,
  }
}
