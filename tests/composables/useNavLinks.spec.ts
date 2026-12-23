import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useNavLinks } from '~/composables/useNavLinks'

// Mock useRouter with controlled routes
const mockGetRoutes = vi.fn()
mockNuxtImport('useRouter', () => () => ({
  getRoutes: mockGetRoutes,
}))

// Mock useProfile with a ref that we can override per test
const mockProfileRef = ref<{ role: string } | null>(null)
mockNuxtImport('useProfile', () => () => ({
  profile: mockProfileRef,
}))

describe('useNavLinks', () => {
  beforeEach(() => {
    mockGetRoutes.mockReturnValue([
      {
        path: '/demands',
        meta: {
          icon: 'mdi-clipboard-list-outline',
          navLabel: 'Demandas',
          navSubtitle: 'Processos de compras',
          navColor: 'primary',
          navGroup: 'management',
          navOrder: 10,
          roles: ['admin', 'uge'],
          showIn: ['drawer', 'home'],
        },
      },
      {
        path: '/iirgd',
        meta: {
          icon: 'mdi-badge-account-outline',
          navLabel: 'IIRGD',
          navSubtitle: 'Módulo IIRGD',
          navColor: 'deep-purple',
          navGroup: 'iirgd',
          navOrder: 40,
          roles: ['admin', 'iirgd'],
          showIn: ['drawer', 'home'],
        },
      },
      {
        path: '/elections',
        meta: {
          icon: 'vote',
          navLabel: 'Eleições',
          navSubtitle: 'Sistema de eleições',
          navColor: 'indigo',
          navGroup: 'elections',
          navOrder: 10,
          roles: ['admin', 'user-election', 'manager-election', 'admin-election'],
          showIn: ['drawer', 'home'],
        },
      },
      {
        path: '/schools',
        meta: {
          icon: 'school',
          navLabel: 'Escola',
          navSubtitle: 'Módulo de Gestão Escolar',
          navColor: 'primary',
          navGroup: 'schools',
          navOrder: 1,
          roles: ['admin', 'school-user', 'school-manager'],
          showIn: ['drawer', 'home'],
        },
      },
      {
        path: '/users',
        meta: {
          icon: 'mdi-account-group-outline',
          navLabel: 'Usuários',
          navSubtitle: 'Contas e permissões',
          navColor: 'primary',
          navGroup: 'admin',
          navOrder: 60,
          roles: ['admin'],
          showIn: ['drawer', 'home', 'admin-shortcuts'],
        },
      },
      {
        path: '/admin/units',
        meta: {
          icon: 'mdi-scale-balance',
          navLabel: 'Unidades de Medida',
          navSubtitle: 'Gerencie unidades',
          navColor: 'warning',
          navGroup: 'admin',
          navSubgroup: 'catalogs',
          navOrder: 80,
          roles: ['admin'],
          showIn: ['drawer', 'admin-shortcuts'],
        },
      },
      {
        path: '/admin/backup',
        meta: {
          icon: 'database',
          navLabel: 'Backup & Restauração',
          navColor: 'indigo',
          navGroup: 'admin',
          navSubgroup: 'system',
          navOrder: 90,
          roles: ['admin'],
          showIn: ['drawer', 'admin-shortcuts'],
        },
      },
      {
        path: '/about',
        meta: {
          icon: 'info',
          navLabel: 'Sobre o Sistema',
          navColor: 'info',
          navGroup: 'info',
          navOrder: 10,
          roles: ['admin'],
          showIn: ['drawer'],
        },
      },
      {
        path: '/no-nav',
        meta: { icon: 'mdi-test' }, // no showIn — must be excluded
      },
    ])
  })

  it('excludes routes that have no showIn defined', () => {
    mockProfileRef.value = { role: 'admin' }
    const { drawerLinks } = useNavLinks()
    const paths = drawerLinks.value.map((l) => l.path)
    expect(paths).not.toContain('/no-nav')
  })

  it('filters drawerLinks by user role — uge only sees management links', () => {
    mockProfileRef.value = { role: 'uge' }
    const { drawerLinks } = useNavLinks()
    const paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/demands')
    expect(paths).not.toContain('/users')
    expect(paths).not.toContain('/iirgd')
    expect(paths).not.toContain('/admin/units')
  })

  it('filters homeLinks to only include showIn: home routes', () => {
    mockProfileRef.value = { role: 'admin' }
    const { homeLinks } = useNavLinks()
    const paths = homeLinks.value.map((l) => l.path)
    expect(paths).toContain('/demands')
    expect(paths).toContain('/users')
    expect(paths).not.toContain('/admin/units') // only drawer + admin-shortcuts
  })

  it('filters adminShortcuts to only include showIn: admin-shortcuts routes', () => {
    mockProfileRef.value = { role: 'admin' }
    const { adminShortcuts } = useNavLinks()
    const paths = adminShortcuts.value.map((l) => l.path)
    expect(paths).toContain('/users')
    expect(paths).toContain('/admin/units')
    expect(paths).not.toContain('/demands') // drawer + home only
    expect(paths).not.toContain('/iirgd') // drawer + home only
  })

  it('sorts links by navGroup order then navOrder within each group', () => {
    mockProfileRef.value = { role: 'admin' }
    const { drawerLinks } = useNavLinks()
    const paths = drawerLinks.value.map((l) => l.path)
    // management (order 1) comes before iirgd (order 2) comes before admin (order 3) comes before info (order 4)
    expect(paths.indexOf('/demands')).toBeLessThan(paths.indexOf('/iirgd'))
    expect(paths.indexOf('/iirgd')).toBeLessThan(paths.indexOf('/users'))
    // within admin group, users (60) comes before units (80)
    expect(paths.indexOf('/users')).toBeLessThan(paths.indexOf('/admin/units'))
    // info group (order 4) comes at the very end after admin items
    expect(paths.indexOf('/admin/backup')).toBeLessThan(paths.indexOf('/about'))
  })

  it('groups drawerByGroup correctly with section labels', () => {
    mockProfileRef.value = { role: 'admin' }
    const { drawerByGroup } = useNavLinks()
    const groups = drawerByGroup.value
    const mgmt = groups.find((g) => g.group === 'management')
    const admin = groups.find((g) => g.group === 'admin')
    expect(mgmt?.label).toBe('Gestão')
    expect(admin?.label).toBe('Administração')
    expect(mgmt?.links.map((l) => l.path)).toContain('/demands')
    expect(admin?.links.map((l) => l.path)).toContain('/users')
  })

  it('structures drawerSections with directLinks and collapsible subgroups', () => {
    mockProfileRef.value = { role: 'admin' }
    const { drawerSections } = useNavLinks()
    const sections = drawerSections.value

    const adminSection = sections.find((s) => s.group === 'admin')
    expect(adminSection).toBeDefined()
    expect(adminSection?.directLinks.map((l) => l.path)).toContain('/users')
    expect(adminSection?.directLinks.map((l) => l.path)).not.toContain('/admin/units')

    // Subgroups in admin
    const catalogsSubgroup = adminSection?.subgroups.find((sg) => sg.id === 'admin-catalogs')
    expect(catalogsSubgroup).toBeDefined()
    expect(catalogsSubgroup?.label).toBe('Cadastros Auxiliares')
    expect(catalogsSubgroup?.links.map((l) => l.path)).toContain('/admin/units')

    const systemSubgroup = adminSection?.subgroups.find((sg) => sg.id === 'admin-system')
    expect(systemSubgroup).toBeDefined()
    expect(systemSubgroup?.label).toBe('Configurações & Sistema')
    expect(systemSubgroup?.links.map((l) => l.path)).toContain('/admin/backup')
  })

  it('admin role sees all links', () => {
    mockProfileRef.value = { role: 'admin' }
    const { drawerLinks } = useNavLinks()
    const paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/demands')
    expect(paths).toContain('/iirgd')
    expect(paths).toContain('/elections')
    expect(paths).toContain('/users')
    expect(paths).toContain('/admin/units')
  })

  it('iirgd role sees only iirgd links', () => {
    mockProfileRef.value = { role: 'iirgd' }
    const { drawerLinks } = useNavLinks()
    const paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/iirgd')
    expect(paths).not.toContain('/demands')
    expect(paths).not.toContain('/elections')
    expect(paths).not.toContain('/users')
  })

  it('election roles see only elections and permitted links', () => {
    mockProfileRef.value = { role: 'user-election' }
    let { drawerLinks } = useNavLinks()
    let paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/elections')
    expect(paths).not.toContain('/demands')
    expect(paths).not.toContain('/users')

    mockProfileRef.value = { role: 'manager-election' }
    ;({ drawerLinks } = useNavLinks())
    paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/elections')
    expect(paths).not.toContain('/demands')
    expect(paths).not.toContain('/users')

    mockProfileRef.value = { role: 'admin-election' }
    ;({ drawerLinks } = useNavLinks())
    paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/elections')
    expect(paths).not.toContain('/demands')
    expect(paths).not.toContain('/users')
  })

  it('school roles see only schools and permitted links', () => {
    mockProfileRef.value = { role: 'school-user' }
    let { drawerLinks } = useNavLinks()
    let paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/schools')
    expect(paths).not.toContain('/demands')
    expect(paths).not.toContain('/elections')
    expect(paths).not.toContain('/users')

    mockProfileRef.value = { role: 'school-manager' }
    ;({ drawerLinks } = useNavLinks())
    paths = drawerLinks.value.map((l) => l.path)
    expect(paths).toContain('/schools')
    expect(paths).not.toContain('/demands')
    expect(paths).not.toContain('/elections')
    expect(paths).not.toContain('/users')
  })

  it('exposes operational availableWorkspaces (excluding admin) for admin and a single workspace for restricted roles', () => {
    mockProfileRef.value = { role: 'admin' }
    const adminNav = useNavLinks()
    expect(adminNav.availableWorkspaces.value.map((w) => w.id)).toEqual([
      'management',
      'iirgd',
      'elections',
      'schools',
    ])

    mockProfileRef.value = { role: 'uge' }
    const ugeNav = useNavLinks()
    expect(ugeNav.availableWorkspaces.value.map((w) => w.id)).toEqual(['management'])

    mockProfileRef.value = { role: 'user-election' }
    const electionNav = useNavLinks()
    expect(electionNav.availableWorkspaces.value.map((w) => w.id)).toEqual(['elections'])
  })

  it('resolves workspace from exact and nested paths, keeps admin always visible for admins, and resolves workspace home paths', () => {
    mockProfileRef.value = { role: 'admin' }
    const { resolveWorkspaceForPath, getDrawerSectionsForWorkspace, getWorkspaceHomePath } =
      useNavLinks()

    expect(resolveWorkspaceForPath('/demands')).toBe('management')
    expect(resolveWorkspaceForPath('/demands/123/items/456')).toBe('management')
    expect(resolveWorkspaceForPath('/iirgd/abc')).toBe('iirgd')
    expect(resolveWorkspaceForPath('/elections/99')).toBe('elections')
    expect(resolveWorkspaceForPath('/schools/incidents/1')).toBe('schools')
    expect(resolveWorkspaceForPath('/admin/units')).toBeNull()
    expect(resolveWorkspaceForPath('/users')).toBeNull()
    expect(resolveWorkspaceForPath('/about')).toBeNull()

    const mgmtSections = getDrawerSectionsForWorkspace('management')
    expect(mgmtSections.map((s) => s.group)).toEqual(['management', 'admin', 'info'])

    const iirgdSections = getDrawerSectionsForWorkspace('iirgd')
    expect(iirgdSections.map((s) => s.group)).toEqual(['iirgd', 'admin', 'info'])

    expect(getWorkspaceHomePath('management')).toBe('/demands')
    expect(getWorkspaceHomePath('iirgd')).toBe('/iirgd')
    expect(getWorkspaceHomePath('elections')).toBe('/elections')
    expect(getWorkspaceHomePath('schools')).toBe('/schools')

    mockProfileRef.value = { role: 'uge' }
    const ugeNav = useNavLinks()
    expect(ugeNav.getDrawerSectionsForWorkspace('management').map((s) => s.group)).toEqual([
      'management',
    ])
    expect(ugeNav.getWorkspaceHomePath('management')).toBe('/demands')
    expect(ugeNav.getWorkspaceHomePath('iirgd')).toBeNull()
  })

  it('deduplicates routes with identical paths returned by router.getRoutes()', () => {
    mockProfileRef.value = { role: 'admin' }
    const existingRoutes = mockGetRoutes()
    mockGetRoutes.mockReturnValue([
      ...existingRoutes,
      {
        path: '/demands',
        meta: {
          icon: 'mdi-clipboard-list-outline',
          navLabel: 'Demandas',
          navGroup: 'management',
          navOrder: 10,
          roles: ['admin', 'uge'],
          showIn: ['drawer', 'home'],
        },
      },
      {
        path: '/about',
        meta: {
          icon: 'info',
          navLabel: 'Sobre o Sistema',
          navGroup: 'info',
          navOrder: 10,
          roles: ['admin'],
          showIn: ['drawer'],
        },
      },
    ])

    const { drawerLinks, drawerSections } = useNavLinks()
    const paths = drawerLinks.value.map((l) => l.path)
    expect(paths.filter((p) => p === '/demands')).toHaveLength(1)
    expect(paths.filter((p) => p === '/about')).toHaveLength(1)

    const mgmtSection = drawerSections.value.find((s) => s.group === 'management')
    expect(mgmtSection?.directLinks.filter((l) => l.path === '/demands')).toHaveLength(1)
  })
})
