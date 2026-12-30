<script setup lang="ts">
  import { ROLE_LABELS } from '~/constants/roles'
  import type { NavWorkspaceId } from '~/composables/useNavLinks'

  const user = useSupabaseUser()
  const { userId } = useCurrentUserId()
  const { signOut } = useAuth()
  const { profile, fetchProfile } = useProfile()
  const { isAdmin } = usePermissions()
  const drawer = ref<boolean | null>(null) // null = deixa Vuetify decidir por breakpoint

  const handleSignOut = async () => {
    await signOut(APP_ROUTES.login)
  }

  // Sincroniza o perfil reativamente assim que o ID do usuário estiver pronto
  watchEffect(() => {
    if (userId.value) {
      fetchProfile()
    } else if (!user.value) {
      profile.value = null
    }
  })

  // Central de Pendências
  const {
    pendingUnitsCount,
    pendingExpenseNaturesCount,
    pendingProductClassesCount,
    pendingCharacteristicKeysCount,
    pendingBrandsCount,
    pendingReturnsCount,
    pendingIirgdDuplicatesCount,
    totalPending,
    refreshAll: refreshPendingTasks,
  } = usePendingTasks()

  // Inicial do nome/email do usuário
  const userInitial = computed(() => {
    const name = profile.value?.name || user.value?.email || 'U'
    return name.charAt(0).toUpperCase()
  })

  // Label do role formatado (usando constante centralizada)
  const roleLabel = ROLE_LABELS

  const {
    availableWorkspaces,
    resolveWorkspaceForPath,
    getDrawerSectionsForWorkspace,
    getWorkspaceHomePath,
  } = useNavLinks()
  const route = useRoute()
  const { getIcon } = usePageIcon()
  const workspaceCookie = useCookie<NavWorkspaceId | null>('sidebar-active-workspace', {
    default: () => null,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })

  // Pending badges per path (preserved as-is for badge-specific logic)
  const pathBadge = computed<Record<string, number>>(() => ({
    [APP_ROUTES.demands.index]: pendingReturnsCount.value,
    [APP_ROUTES.admin.units]: pendingUnitsCount.value,
    [APP_ROUTES.admin.expenseNatures]: pendingExpenseNaturesCount.value,
    [APP_ROUTES.admin.productClasses]: pendingProductClassesCount.value,
    [APP_ROUTES.admin.productCharacteristics]: pendingCharacteristicKeysCount.value,
    [APP_ROUTES.admin.brands]: pendingBrandsCount.value,
    [APP_ROUTES.iirgd.index]: pendingIirgdDuplicatesCount.value,
  }))

  const getSubgroupBadge = (subgroupLinks: { path: string }[]): number => {
    return subgroupLinks.reduce((sum, link) => sum + (pathBadge.value[link.path] || 0), 0)
  }

  const getWorkspaceBadge = (workspaceId: NavWorkspaceId): number => {
    const ws = availableWorkspaces.value.find((w) => w.id === workspaceId)
    if (!ws) return 0
    const allLinks = [...ws.section.directLinks, ...ws.section.subgroups.flatMap((sg) => sg.links)]
    return allLinks.reduce((sum, link) => sum + (pathBadge.value[link.path] || 0), 0)
  }

  const showWorkspaceSwitcher = computed<boolean>(() => availableWorkspaces.value.length > 1)
  const activeWorkspace = ref<NavWorkspaceId | null>(null)

  const workspaceSelectOptions = computed(() =>
    availableWorkspaces.value.map((ws) => {
      const badge = getWorkspaceBadge(ws.id)
      return {
        title: badge > 0 ? `${ws.label} (${badge})` : ws.label,
        value: ws.id,
      }
    }),
  )

  const activeWorkspaceMeta = computed(
    () => availableWorkspaces.value.find((ws) => ws.id === activeWorkspace.value) || null,
  )

  const visibleDrawerSections = computed(() => getDrawerSectionsForWorkspace(activeWorkspace.value))

  const handleWorkspaceChange = async (val: unknown) => {
    if (typeof val !== 'string') return
    const nextWorkspace = val as NavWorkspaceId
    activeWorkspace.value = nextWorkspace
    workspaceCookie.value = nextWorkspace

    const targetPath = getWorkspaceHomePath(nextWorkspace)
    if (targetPath && route.path !== targetPath) {
      await navigateTo(targetPath)
    }
  }

  const syncWorkspaceWithRoute = (currentPath: string) => {
    const list = availableWorkspaces.value
    if (list.length === 0) {
      activeWorkspace.value = null
      return
    }

    const fromRoute = resolveWorkspaceForPath(currentPath)
    if (fromRoute) {
      activeWorkspace.value = fromRoute
      workspaceCookie.value = fromRoute
      return
    }

    if (activeWorkspace.value && list.some((w) => w.id === activeWorkspace.value)) {
      return
    }

    const saved = workspaceCookie.value
    if (saved && list.some((w) => w.id === saved)) {
      activeWorkspace.value = saved
      return
    }

    activeWorkspace.value = list[0]!.id
  }

  const openedGroups = ref<string[]>([])

  // Watch route and availableWorkspaces to sync active workspace, open subgroups and refresh badges
  watch(
    [() => route.path, availableWorkspaces],
    async ([currentPath]) => {
      syncWorkspaceWithRoute(currentPath)

      if (isAdmin.value) {
        await refreshPendingTasks()
      }

      for (const section of visibleDrawerSections.value) {
        for (const subgroup of section.subgroups) {
          if (subgroup.links.some((l) => l.path === currentPath)) {
            if (!openedGroups.value.includes(subgroup.id)) {
              openedGroups.value.push(subgroup.id)
            }
          }
        }
      }
    },
    { immediate: true },
  )
</script>

<template>
  <UiApp>
    <!-- Sistema de notificações global -->
    <UiToast />
    <!-- Menu Lateral (Drawer) -->
    <UiNavigationDrawer v-model="drawer" :elevation="0" :mobile-breakpoint="960">
      <!-- Marca do sistema -->
      <div class="px-3 pt-4 pb-2 d-flex align-center gap-2">
        <UiAvatar color="primary" rounded="lg" size="32">
          <UiIcon color="white" name="inventory" size="18" />
        </UiAvatar>
        <div>
          <div class="text-subtitle-2 font-weight-bold text-high-emphasis leading-tight">
            SistemaGov
          </div>
          <div class="text-caption text-medium-emphasis leading-none">Gestão de Demandas</div>
        </div>
      </div>

      <UiDivider class="mb-1" />

      <!-- Seletor de Espaço de Trabalho (exibido apenas para perfis com múltiplos módulos, ex.: admin) -->
      <div v-if="showWorkspaceSwitcher" class="px-3 pt-2 pb-1">
        <div
          class="text-caption text-medium-emphasis font-weight-bold text-uppercase mb-1 drawer-section-label"
        >
          Módulo Ativo
        </div>
        <UiSelect
          density="compact"
          hide-details
          item-title="title"
          item-value="value"
          :items="workspaceSelectOptions"
          :model-value="activeWorkspace"
          :prepend-inner-icon="activeWorkspaceMeta?.icon || 'dashboard'"
          rounded="lg"
          size="sm"
          variant="soft"
          @update:model-value="handleWorkspaceChange"
        />
      </div>

      <!-- Navegação principal: limpa, intuitiva e organizada -->
      <UiList v-model:opened="openedGroups" class="px-2" density="compact" nav>
        <div v-for="section in visibleDrawerSections" :key="section.group" class="drawer-section">
          <!-- Separador para seção administrativa / informativa -->
          <UiDivider v-if="section.group === 'admin' || section.group === 'info'" class="my-1.5" />

          <!-- Cabeçalho de seção (apenas para grupos com label) -->
          <div v-if="section.label" class="mt-2 mb-0.5">
            <span
              class="text-caption text-medium-emphasis font-weight-bold px-3 text-uppercase drawer-section-label"
            >
              {{ section.label }}
            </span>
          </div>

          <!-- Links Diretos da Seção -->
          <UiListItem
            v-for="link in section.directLinks"
            :key="link.path"
            class="drawer-nav-item mb-0.5"
            density="compact"
            :prepend-icon="link.icon"
            rounded="md"
            :title="link.label"
            :to="link.path"
          >
            <template v-if="pathBadge[link.path] > 0" #append>
              <UiBadge color="error" :content="pathBadge[link.path]" inline size="x-small" />
            </template>
          </UiListItem>

          <!-- Subgrupos Retráteis da Seção -->
          <UiListGroup
            v-for="subgroup in section.subgroups"
            :key="subgroup.id"
            :value="subgroup.id"
          >
            <template #activator="{ props }">
              <UiListItem
                v-bind="props"
                class="drawer-nav-item mb-0.5"
                density="compact"
                :prepend-icon="subgroup.icon"
                rounded="md"
                :title="subgroup.label"
              >
                <template v-if="getSubgroupBadge(subgroup.links) > 0" #append>
                  <UiBadge
                    color="error"
                    :content="getSubgroupBadge(subgroup.links)"
                    inline
                    size="x-small"
                  />
                </template>
              </UiListItem>
            </template>

            <!-- Links Filhos do Subgrupo -->
            <UiListItem
              v-for="subLink in subgroup.links"
              :key="subLink.path"
              class="drawer-nav-item mb-0.5 ps-5"
              density="compact"
              :prepend-icon="subLink.icon"
              rounded="md"
              :title="subLink.label"
              :to="subLink.path"
            >
              <template v-if="pathBadge[subLink.path] > 0" #append>
                <UiBadge color="error" :content="pathBadge[subLink.path]" inline size="x-small" />
              </template>
            </UiListItem>
          </UiListGroup>
        </div>
      </UiList>

      <!-- Rodapé do Drawer: perfil do usuário -->
      <template #append>
        <UiDivider />
        <div v-if="user" class="pa-2">
          <UiList density="compact" nav>
            <UiListItem
              class="drawer-nav-item"
              density="compact"
              rounded="md"
              :subtitle="user.email"
              :title="profile?.name || 'Usuário'"
              :to="APP_ROUTES.profile"
            >
              <template #prepend>
                <UiAvatar color="primary" size="28">
                  <UiImg
                    v-if="profile?.avatar_url"
                    :alt="profile?.name || 'Avatar'"
                    class="rounded-circle"
                    cover
                    :src="profile.avatar_url"
                  />
                  <span v-else class="text-caption text-white font-weight-bold">{{
                    userInitial
                  }}</span>
                </UiAvatar>
              </template>
              <template #append>
                <UiTooltip location="top" text="Sair">
                  <template #activator="{ props }">
                    <UiButton
                      v-bind="props"
                      color="error"
                      icon="logout"
                      size="xs"
                      variant="ghost"
                      @click.prevent="handleSignOut"
                    />
                  </template>
                </UiTooltip>
              </template>
            </UiListItem>
          </UiList>
        </div>
      </template>
    </UiNavigationDrawer>

    <!-- Cabeçalho (App Bar) -->
    <UiAppBar :border="false" elevation="0" height="60">
      <template #prepend>
        <UiAppBar-nav-icon @click="drawer = !drawer" />
      </template>

      <UiSpacer />

      <ThemeToggle />

      <!-- Notificações (apenas Admin) -->
      <UiMenu v-if="isAdmin && totalPending > 0" :close-on-content-click="false">
        <template #activator="{ props }">
          <UiButton v-bind="props" class="mx-1" icon rounded="lg" size="md" variant="ghost">
            <UiBadge color="error" :content="totalPending">
              <UiIcon name="notifications" />
            </UiBadge>
          </UiButton>
        </template>
        <UiCard elevation="4" min-width="280" rounded="xl">
          <template #header
            ><div class="text-subtitle-2 font-weight-bold">Pendências</div></template
          >
          <UiList nav size="sm">
            <UiListItem
              v-if="pendingUnitsCount > 0"
              :prepend-icon="getIcon(APP_ROUTES.admin.units)"
              rounded="lg"
              :subtitle="`${pendingUnitsCount} unidade(s) aguardando aprovação`"
              title="Unidades de Medida"
              :to="APP_ROUTES.admin.units"
            />
            <UiListItem
              v-if="pendingExpenseNaturesCount > 0"
              :prepend-icon="getIcon(APP_ROUTES.admin.expenseNatures)"
              rounded="lg"
              :subtitle="`${pendingExpenseNaturesCount} natureza(s) aguardando aprovação`"
              title="Naturezas de Despesa"
              :to="APP_ROUTES.admin.expenseNatures"
            />
            <UiListItem
              v-if="pendingProductClassesCount > 0"
              :prepend-icon="getIcon(APP_ROUTES.admin.productClasses)"
              rounded="lg"
              :subtitle="`${pendingProductClassesCount} classe(s) aguardando aprovação`"
              title="Classes de Produtos"
              :to="APP_ROUTES.admin.productClasses"
            />
            <UiListItem
              v-if="pendingCharacteristicKeysCount > 0"
              :prepend-icon="getIcon(APP_ROUTES.admin.productCharacteristics)"
              rounded="lg"
              :subtitle="`${pendingCharacteristicKeysCount} característica(s) aguardando aprovação`"
              title="Características de Produtos"
              :to="APP_ROUTES.admin.productCharacteristics"
            />
            <UiListItem
              v-if="pendingReturnsCount > 0"
              :prepend-icon="getIcon(APP_ROUTES.demands.index)"
              rounded="lg"
              :subtitle="`${pendingReturnsCount} pedido(s) de retorno em demandas`"
              title="Retornos de Status"
              :to="APP_ROUTES.demands.index"
            />
            <UiListItem
              v-if="pendingIirgdDuplicatesCount > 0"
              :prepend-icon="getIcon(APP_ROUTES.iirgd.index)"
              rounded="lg"
              :subtitle="`${pendingIirgdDuplicatesCount} cidadão(s) com solicitações possivelmente duplicadas`"
              title="Possíveis Duplicidades (IIRGD)"
              :to="`${APP_ROUTES.iirgd.index}?reviewDuplicates=1`"
            />
          </UiList>
        </UiCard>
      </UiMenu>

      <!-- Menu do usuário (mobile/alternativo) -->
      <UiMenu v-if="user">
        <template #activator="{ props }">
          <UiButton v-bind="props" class="ml-1 mr-2" icon rounded="lg" size="md" variant="ghost">
            <UiAvatar color="primary" size="32">
              <UiImg
                v-if="profile?.avatar_url"
                :alt="profile?.name || 'Avatar'"
                class="rounded-circle"
                cover
                :src="profile.avatar_url"
              />
              <span v-else class="text-caption text-white font-weight-bold">{{ userInitial }}</span>
            </UiAvatar>
          </UiButton>
        </template>
        <UiCard elevation="4" min-width="240" rounded="xl">
          <UiList>
            <UiListItem>
              <template #prepend>
                <UiAvatar class="mr-1" color="primary" size="40">
                  <UiImg
                    v-if="profile?.avatar_url"
                    :alt="profile?.name || 'Avatar'"
                    class="rounded-circle"
                    cover
                    :src="profile.avatar_url"
                  />
                  <span v-else class="text-subtitle-1 text-white font-weight-bold">{{
                    userInitial
                  }}</span>
                </UiAvatar>
              </template>
              <UiListItemTitle class="font-weight-semibold">
                {{ profile?.name || 'Usuário' }}
              </UiListItemTitle>
              <UiListItemSubtitle>{{ user.email }}</UiListItemSubtitle>
              <UiListItemSubtitle v-if="profile?.role" class="mt-1">
                <UiChip color="primary" label size="xs" variant="soft">
                  {{ roleLabel[profile.role] || profile.role.toUpperCase() }}
                </UiChip>
              </UiListItemSubtitle>
            </UiListItem>
          </UiList>
          <UiDivider />
          <UiList nav size="sm">
            <UiListItem
              :prepend-icon="getIcon(APP_ROUTES.profile)"
              rounded="lg"
              title="Meu Perfil"
              :to="APP_ROUTES.profile"
            />
            <UiListItem
              color="error"
              prepend-icon="logout"
              rounded="lg"
              title="Sair"
              @click="handleSignOut"
            />
          </UiList>
        </UiCard>
      </UiMenu>

      <UiButton
        v-if="!user"
        class="mr-3"
        color="primary"
        rounded="lg"
        :to="APP_ROUTES.login"
        variant="soft"
      >
        Entrar
      </UiButton>
    </UiAppBar>

    <UiMain class="bg-background">
      <UiContainer class="pa-5 pa-md-7" fluid style="max-width: 1440px">
        <slot />
      </UiContainer>
    </UiMain>
  </UiApp>
</template>

<style scoped>
  .drawer-section-label {
    font-size: 0.6875rem !important;
    letter-spacing: 0.05em;
  }

  .drawer-nav-item {
    min-height: 32px !important;
    padding-top: 2px !important;
    padding-bottom: 2px !important;
    font-size: 0.8125rem !important;
  }

  .drawer-nav-item :deep(.v-list-item-title) {
    font-size: 0.8125rem !important;
    line-height: 1.25rem !important;
    font-weight: 500;
  }

  .drawer-nav-item :deep(.v-list-item__prepend > .v-icon) {
    font-size: 1.125rem !important;
    margin-inline-end: 10px !important;
  }

  .drawer-nav-item :deep(.v-list-item__spacer) {
    width: 10px !important;
  }
</style>
