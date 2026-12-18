<script setup lang="ts">
  import {
    ADMIN_QUICK_ACCESS_IDS,
    buildAdminMetricCards,
    buildAdminModules,
    buildAdminPendingItems,
    type AdminModule,
    type AdminPendingBadges,
    type AdminPendingItem,
    type AdminTabId,
    type MetricCard,
  } from '~/constants/admin-modules'

  definePageMeta({
    middleware: ['admin'],
    icon: 'dashboard',
    navLabel: 'Painel Geral',
    navSubtitle: 'Métricas, configurações e auditoria',
    navColor: 'success',
    navGroup: 'admin',
    navOrder: 10,
    roles: ['admin'],
    showIn: ['drawer', 'home'],
  })

  useHead({ title: 'Painel de Administração - Geral' })

  const { fetchDashboardMetrics, getLogColor, getBackupHealth } = useAdminDashboard()
  const {
    data: metrics,
    pending,
    refresh: refreshMetrics,
  } = useAsyncData('admin-dashboard-metrics', fetchDashboardMetrics)

  const {
    pendingUnitsCount,
    pendingExpenseNaturesCount,
    pendingProductClassesCount,
    pendingCharacteristicKeysCount,
    pendingBrandsCount,
    pendingIirgdDocumentTypesCount,
    pendingReturnsCount,
    totalPending,
    refreshAll: refreshPendingTasks,
  } = usePendingTasks()

  const isRefreshing = ref(false)
  const searchQuery = ref('')
  const activeTab = ref<AdminTabId>('actions')

  const handleRefresh = async () => {
    isRefreshing.value = true
    try {
      await Promise.all([refreshMetrics(), refreshPendingTasks()])
    } finally {
      isRefreshing.value = false
    }
  }

  const pendingBadges = computed<AdminPendingBadges>(() => ({
    pendingUnitsCount: pendingUnitsCount.value,
    pendingExpenseNaturesCount: pendingExpenseNaturesCount.value,
    pendingProductClassesCount: pendingProductClassesCount.value,
    pendingCharacteristicKeysCount: pendingCharacteristicKeysCount.value,
    pendingBrandsCount: pendingBrandsCount.value,
    pendingIirgdDocumentTypesCount: pendingIirgdDocumentTypesCount.value,
  }))

  const metricCards = computed<MetricCard[]>(() =>
    buildAdminMetricCards(metrics.value, totalPending.value),
  )

  const pendingItems = computed<AdminPendingItem[]>(() =>
    buildAdminPendingItems(pendingBadges.value),
  )

  const allModules = computed<AdminModule[]>(() => buildAdminModules(pendingBadges.value))

  const catalogModules = computed<AdminModule[]>(() =>
    allModules.value.filter((mod) => mod.category === 'catalog'),
  )

  const iirgdModules = computed<AdminModule[]>(() =>
    allModules.value.filter((mod) => mod.category === 'iirgd'),
  )

  const templateModules = computed<AdminModule[]>(() =>
    allModules.value.filter((mod) => mod.category === 'templates'),
  )

  const governanceModules = computed<AdminModule[]>(() =>
    allModules.value.filter((mod) => mod.category === 'governance'),
  )

  const quickAccessModules = computed<AdminModule[]>(() => {
    const idSet = new Set<string>(ADMIN_QUICK_ACCESS_IDS)
    return allModules.value.filter((mod) => idSet.has(mod.id))
  })

  const catalogPendingCount = computed<number>(
    () =>
      (pendingUnitsCount.value || 0) +
      (pendingExpenseNaturesCount.value || 0) +
      (pendingProductClassesCount.value || 0) +
      (pendingCharacteristicKeysCount.value || 0) +
      (pendingBrandsCount.value || 0),
  )

  const isSearching = computed<boolean>(() => searchQuery.value.trim().length > 0)

  const backupHealth = computed(() => getBackupHealth(metrics.value?.lastBackupLog?.created_at))

  const searchResults = computed<AdminModule[]>(() => {
    const q = searchQuery.value.trim().toLowerCase()
    if (!q) return []

    return allModules.value.filter(
      (mod) =>
        mod.title.toLowerCase().includes(q) ||
        mod.description.toLowerCase().includes(q) ||
        mod.categoryLabel.toLowerCase().includes(q) ||
        mod.keywords.some((k) => k.toLowerCase().includes(q)),
    )
  })

  const clearSearch = () => {
    searchQuery.value = ''
  }

  const handleMetricClick = (card: MetricCard) => {
    if (card.id === 'pending') {
      searchQuery.value = ''
      activeTab.value = 'actions'
    }
  }
</script>

<template>
  <div class="admin-dashboard-page">
    <!-- Cabeçalho limpo com busca global e ação de atualizar -->
    <div class="d-flex flex-column flex-md-row align-md-center justify-space-between gap-4 mb-5">
      <UiPageHeader
        class="mb-0"
        subtitle="Gerencie pendências, cadastros e configurações em um só lugar"
        title="Painel de Administração"
      />
      <div class="d-flex align-center gap-3 flex-wrap admin-header-actions">
        <div class="admin-global-search flex-grow-1">
          <UiInput
            v-model="searchQuery"
            clearable
            density="compact"
            hide-details
            label="Buscar configuração..."
            placeholder="ex: marcas, etp, sla, backup"
            prepend-inner-icon="search"
            size="sm"
          />
        </div>
        <UiButton
          color="default"
          :loading="isRefreshing"
          prepend-icon="refresh"
          rounded="lg"
          size="sm"
          variant="outline"
          @click="handleRefresh"
        >
          Atualizar
        </UiButton>
      </div>
    </div>

    <!-- Estado de Carregamento Geral -->
    <div v-if="pending && !metrics" class="d-flex justify-center my-16">
      <div class="text-center">
        <UiProgressCircular class="mb-4" color="primary" indeterminate size="48" width="3" />
        <div class="text-body-2 text-medium-emphasis">Carregando painel de controle...</div>
      </div>
    </div>

    <template v-else-if="metrics">
      <!-- 1. Faixa Compacta de Indicadores -->
      <UiRow class="mb-5" density="compact">
        <UiCol v-for="card in metricCards" :key="card.id" cols="6" lg="2" md="4" sm="4">
          <UiCard
            border
            class="kpi-compact-card h-100"
            :class="{ 'kpi-compact-card--highlight': card.highlight }"
            elevation="0"
            rounded="lg"
            :to="card.id === 'pending' ? undefined : card.to"
            @click="handleMetricClick(card)"
          >
            <div class="d-flex align-center gap-3">
              <UiAvatar :color="card.color" rounded="lg" size="36" variant="soft">
                <UiIcon :name="card.icon" size="18" />
              </UiAvatar>
              <div class="min-w-0">
                <div class="text-h6 font-weight-bold lh-1" :class="`text-${card.color}`">
                  <UiSkeletonLoader v-if="card.value === undefined" type="text" width="32" />
                  <span v-else>{{ card.value }}</span>
                </div>
                <div class="text-caption text-medium-emphasis text-truncate">
                  {{ card.label }}
                </div>
              </div>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- 2. Destaque de Backup & Restauração -->
      <UiCard
        v-if="!isSearching"
        border
        class="backup-spotlight-card mb-5"
        :class="{ 'backup-spotlight-card--warning': backupHealth.status !== 'ok' }"
        elevation="0"
        rounded="xl"
      >
        <div class="d-flex flex-column flex-sm-row align-sm-center justify-space-between gap-4">
          <div class="d-flex align-center gap-3 min-w-0">
            <UiAvatar :color="backupHealth.color" rounded="lg" size="44" variant="soft">
              <UiIcon name="backup" size="22" />
            </UiAvatar>
            <div class="min-w-0">
              <div class="d-flex align-center gap-2 flex-wrap mb-1">
                <span class="text-subtitle-1 font-weight-bold">Backup & Restauração</span>
                <UiChip :color="backupHealth.color" label size="xs" variant="soft">
                  {{ backupHealth.label }}
                </UiChip>
              </div>
              <div class="text-body-2 text-medium-emphasis">
                <template v-if="metrics.lastBackupLog">
                  Último backup em {{ formatDateTime(metrics.lastBackupLog.created_at) }} por
                  <strong>{{ metrics.lastBackupLog.profiles?.name || 'Sistema' }}</strong>
                </template>
                <template v-else>
                  Gere cópias de segurança completas ou restaure dados do sistema com segurança.
                </template>
              </div>
            </div>
          </div>

          <UiButton
            color="cyan"
            prepend-icon="backup"
            rounded="lg"
            size="sm"
            :to="APP_ROUTES.admin.backup"
            variant="solid"
          >
            Acessar Backup & Restauração
          </UiButton>
        </div>
      </UiCard>

      <!-- 3. Modo Busca Global Instantânea -->
      <UiCard v-if="isSearching" border elevation="0" rounded="xl">
        <template #header>
          <div class="d-flex align-center justify-space-between w-100 gap-2 flex-wrap">
            <div class="d-flex align-center gap-2">
              <UiIcon color="primary" name="search" size="20" />
              <span class="text-subtitle-1 font-weight-bold">
                Resultados para "{{ searchQuery.trim() }}"
              </span>
              <UiChip color="primary" label size="xs" variant="soft">
                {{ searchResults.length }}
              </UiChip>
            </div>
            <UiButton color="default" size="xs" variant="ghost" @click="clearSearch">
              Limpar busca
            </UiButton>
          </div>
        </template>

        <UiList v-if="searchResults.length > 0" class="py-0" density="comfortable" lines="two">
          <template v-for="(mod, index) in searchResults" :key="mod.id">
            <UiListItem class="module-list-item" rounded="lg" :to="mod.to">
              <template #prepend>
                <UiAvatar class="mr-3" :color="mod.color" rounded="lg" size="38" variant="soft">
                  <UiIcon :name="mod.icon" size="20" />
                </UiAvatar>
              </template>

              <template #title>
                <div class="d-flex align-center gap-2 flex-wrap">
                  <span class="font-weight-semibold text-body-2">{{ mod.title }}</span>
                  <UiChip color="default" label size="xs" variant="soft">
                    {{ mod.categoryLabel }}
                  </UiChip>
                  <UiChip
                    v-if="mod.badge && mod.badge > 0"
                    :color="mod.badgeColor || 'warning'"
                    label
                    size="xs"
                  >
                    {{ mod.badge }} {{ mod.badgeLabel || 'pendentes' }}
                  </UiChip>
                </div>
              </template>

              <template #subtitle>
                <span class="text-caption text-medium-emphasis">{{ mod.description }}</span>
              </template>

              <template #append>
                <UiIcon color="medium-emphasis" name="chevronRight" size="18" />
              </template>
            </UiListItem>
            <UiDivider v-if="index < searchResults.length - 1" class="my-1" />
          </template>
        </UiList>

        <div v-else class="text-center py-10">
          <UiAvatar class="mb-3" color="default" rounded="circle" size="52" variant="soft">
            <UiIcon name="search" size="24" />
          </UiAvatar>
          <div class="text-subtitle-2 font-weight-bold mb-1">Nenhuma configuração encontrada</div>
          <div class="text-caption text-medium-emphasis mb-4">
            Tente buscar por outro termo como "unidades", "minuta", "sla" ou "backup".
          </div>
          <UiButton color="primary" size="sm" variant="soft" @click="clearSearch">
            Voltar ao painel
          </UiButton>
        </div>
      </UiCard>

      <!-- 3. Painel Principal por Abas de Contexto -->
      <UiCard v-else border elevation="0" rounded="xl">
        <template #header>
          <div class="w-100">
            <UiTabs v-model="activeTab" color="primary" density="comfortable" show-arrows>
              <UiTab value="actions">
                <div class="d-flex align-center gap-2">
                  <UiIcon name="clipboardClock" size="18" />
                  <span>Ações & Pendências</span>
                  <UiChip v-if="totalPending > 0" color="warning" label size="xs" variant="solid">
                    {{ totalPending }}
                  </UiChip>
                </div>
              </UiTab>

              <UiTab value="catalog">
                <div class="d-flex align-center gap-2">
                  <UiIcon name="categories" size="18" />
                  <span>Catálogo & Compras</span>
                  <UiChip
                    v-if="catalogPendingCount > 0"
                    color="warning"
                    label
                    size="xs"
                    variant="soft"
                  >
                    {{ catalogPendingCount }}
                  </UiChip>
                </div>
              </UiTab>

              <UiTab value="iirgd_templates">
                <div class="d-flex align-center gap-2">
                  <UiIcon name="document" size="18" />
                  <span>IIRGD & Minutas</span>
                  <UiChip
                    v-if="pendingIirgdDocumentTypesCount > 0"
                    color="deep-purple"
                    label
                    size="xs"
                    variant="soft"
                  >
                    {{ pendingIirgdDocumentTypesCount }}
                  </UiChip>
                </div>
              </UiTab>

              <UiTab value="system">
                <div class="d-flex align-center gap-2">
                  <UiIcon name="settings" size="18" />
                  <span>Sistema & Auditoria</span>
                </div>
              </UiTab>
            </UiTabs>
          </div>
        </template>

        <!-- ABA 1: Ações & Pendências -->
        <div v-if="activeTab === 'actions'">
          <div id="central-pendencias" class="mb-6">
            <UiAlert
              v-if="totalPending === 0"
              border="start"
              color="success"
              icon="checkCircle"
              rounded="lg"
              title="Tudo em dia"
              variant="soft"
            >
              <span class="text-body-2 text-medium-emphasis">
                Não há itens pendentes de aprovação nem solicitações de retorno de demandas no
                momento.
              </span>
            </UiAlert>

            <UiAlert
              v-else
              border="start"
              color="warning"
              icon="clipboardClock"
              rounded="lg"
              title="Itens aguardando revisão administrativa"
              variant="soft"
            >
              <div class="text-body-2 text-medium-emphasis mb-4">
                Revise os cadastros sugeridos pelos usuários e solicitações de retorno de demandas.
              </div>

              <UiRow v-if="pendingItems.length > 0" class="mb-2" dense>
                <UiCol v-for="item in pendingItems" :key="item.id" cols="12" md="4" sm="6">
                  <div
                    class="d-flex align-center justify-space-between pa-3 rounded-lg bg-surface border"
                  >
                    <div class="d-flex align-center gap-2 min-w-0">
                      <UiIcon :color="item.color" :name="item.icon" size="18" />
                      <div class="min-w-0">
                        <div class="text-caption font-weight-bold text-truncate">
                          {{ item.title }}
                        </div>
                        <div class="text-caption text-medium-emphasis">
                          {{ item.count }}
                          {{ item.count === 1 ? item.unitLabel.singular : item.unitLabel.plural }}
                        </div>
                      </div>
                    </div>
                    <UiButton :color="item.color" size="xs" :to="item.to" variant="soft">
                      Revisar
                    </UiButton>
                  </div>
                </UiCol>
              </UiRow>

              <div v-if="pendingReturnsCount > 0" class="pa-3 rounded-lg bg-surface border mt-3">
                <div class="d-flex align-center justify-space-between mb-2">
                  <div class="d-flex align-center gap-2">
                    <UiIcon color="warning" name="alert" size="18" />
                    <span class="text-caption font-weight-bold">
                      Retornos de Status em Demandas
                    </span>
                  </div>
                  <UiChip color="warning" label size="xs">
                    {{ pendingReturnsCount }} pendente(s)
                  </UiChip>
                </div>

                <div class="d-flex flex-column gap-2 mt-2">
                  <div
                    v-for="demand in metrics.pendingReturnDemands"
                    :key="demand.id"
                    class="d-flex align-center justify-space-between pa-2 rounded bg-background"
                  >
                    <div class="text-truncate mr-2">
                      <span class="text-body-2 font-weight-medium">{{ demand.name }}</span>
                      <span class="text-caption text-medium-emphasis ml-2">
                        Status: {{ demand.status }}
                      </span>
                    </div>
                    <UiButton
                      color="primary"
                      size="xs"
                      :to="APP_ROUTES.demands.detail(demand.id)"
                      variant="soft"
                    >
                      Acessar
                    </UiButton>
                  </div>
                </div>
              </div>
            </UiAlert>
          </div>

          <!-- Atalhos Rápidos Mais Usados -->
          <div>
            <div class="text-subtitle-2 font-weight-bold mb-2 text-medium-emphasis">
              Acessos Rápidos
            </div>
            <UiList class="py-0" density="comfortable" lines="two">
              <template v-for="(mod, index) in quickAccessModules" :key="mod.id">
                <UiListItem class="module-list-item" rounded="lg" :to="mod.to">
                  <template #prepend>
                    <UiAvatar class="mr-3" :color="mod.color" rounded="lg" size="36" variant="soft">
                      <UiIcon :name="mod.icon" size="18" />
                    </UiAvatar>
                  </template>

                  <template #title>
                    <span class="font-weight-semibold text-body-2">{{ mod.title }}</span>
                  </template>

                  <template #subtitle>
                    <span class="text-caption text-medium-emphasis">{{ mod.description }}</span>
                  </template>

                  <template #append>
                    <UiIcon color="medium-emphasis" name="chevronRight" size="18" />
                  </template>
                </UiListItem>
                <UiDivider v-if="index < quickAccessModules.length - 1" class="my-1" />
              </template>
            </UiList>
          </div>
        </div>

        <!-- ABA 2: Catálogo & Compras -->
        <div v-else-if="activeTab === 'catalog'">
          <UiList class="py-0" density="comfortable" lines="two">
            <template v-for="(mod, index) in catalogModules" :key="mod.id">
              <UiListItem class="module-list-item" rounded="lg" :to="mod.to">
                <template #prepend>
                  <UiAvatar class="mr-3" :color="mod.color" rounded="lg" size="38" variant="soft">
                    <UiIcon :name="mod.icon" size="20" />
                  </UiAvatar>
                </template>

                <template #title>
                  <div class="d-flex align-center gap-2 flex-wrap">
                    <span class="font-weight-semibold text-body-2">{{ mod.title }}</span>
                    <UiChip
                      v-if="mod.badge && mod.badge > 0"
                      :color="mod.badgeColor || 'warning'"
                      label
                      size="xs"
                    >
                      {{ mod.badge }} {{ mod.badgeLabel || 'pendentes' }}
                    </UiChip>
                  </div>
                </template>

                <template #subtitle>
                  <span class="text-caption text-medium-emphasis">{{ mod.description }}</span>
                </template>

                <template #append>
                  <UiIcon color="medium-emphasis" name="chevronRight" size="18" />
                </template>
              </UiListItem>
              <UiDivider v-if="index < catalogModules.length - 1" class="my-1" />
            </template>
          </UiList>
        </div>

        <!-- ABA 3: IIRGD & Minutas -->
        <div v-else-if="activeTab === 'iirgd_templates'">
          <UiRow>
            <UiCol cols="12" md="6">
              <div class="text-subtitle-2 font-weight-bold mb-2 text-medium-emphasis">
                Módulo IIRGD
              </div>
              <UiList class="py-0" density="comfortable" lines="two">
                <template v-for="(mod, index) in iirgdModules" :key="mod.id">
                  <UiListItem class="module-list-item" rounded="lg" :to="mod.to">
                    <template #prepend>
                      <UiAvatar
                        class="mr-3"
                        :color="mod.color"
                        rounded="lg"
                        size="38"
                        variant="soft"
                      >
                        <UiIcon :name="mod.icon" size="20" />
                      </UiAvatar>
                    </template>

                    <template #title>
                      <div class="d-flex align-center gap-2 flex-wrap">
                        <span class="font-weight-semibold text-body-2">{{ mod.title }}</span>
                        <UiChip
                          v-if="mod.badge && mod.badge > 0"
                          :color="mod.badgeColor || 'warning'"
                          label
                          size="xs"
                        >
                          {{ mod.badge }} {{ mod.badgeLabel || 'pendentes' }}
                        </UiChip>
                      </div>
                    </template>

                    <template #subtitle>
                      <span class="text-caption text-medium-emphasis">{{ mod.description }}</span>
                    </template>

                    <template #append>
                      <UiIcon color="medium-emphasis" name="chevronRight" size="18" />
                    </template>
                  </UiListItem>
                  <UiDivider v-if="index < iirgdModules.length - 1" class="my-1" />
                </template>
              </UiList>
            </UiCol>

            <UiCol cols="12" md="6">
              <div class="text-subtitle-2 font-weight-bold mb-2 text-medium-emphasis">
                Minutas Padrão
              </div>
              <UiList class="py-0" density="comfortable" lines="two">
                <template v-for="(mod, index) in templateModules" :key="mod.id">
                  <UiListItem class="module-list-item" rounded="lg" :to="mod.to">
                    <template #prepend>
                      <UiAvatar
                        class="mr-3"
                        :color="mod.color"
                        rounded="lg"
                        size="38"
                        variant="soft"
                      >
                        <UiIcon :name="mod.icon" size="20" />
                      </UiAvatar>
                    </template>

                    <template #title>
                      <span class="font-weight-semibold text-body-2">{{ mod.title }}</span>
                    </template>

                    <template #subtitle>
                      <span class="text-caption text-medium-emphasis">{{ mod.description }}</span>
                    </template>

                    <template #append>
                      <UiIcon color="medium-emphasis" name="chevronRight" size="18" />
                    </template>
                  </UiListItem>
                  <UiDivider v-if="index < templateModules.length - 1" class="my-1" />
                </template>
              </UiList>
            </UiCol>
          </UiRow>
        </div>

        <!-- ABA 4: Sistema & Auditoria -->
        <div v-else-if="activeTab === 'system'">
          <UiRow>
            <UiCol cols="12" lg="5">
              <div class="text-subtitle-2 font-weight-bold mb-2 text-medium-emphasis">
                Governança & Segurança
              </div>
              <UiList class="py-0" density="comfortable" lines="two">
                <template v-for="(mod, index) in governanceModules" :key="mod.id">
                  <UiListItem class="module-list-item" rounded="lg" :to="mod.to">
                    <template #prepend>
                      <UiAvatar
                        class="mr-3"
                        :color="mod.color"
                        rounded="lg"
                        size="38"
                        variant="soft"
                      >
                        <UiIcon :name="mod.icon" size="20" />
                      </UiAvatar>
                    </template>

                    <template #title>
                      <span class="font-weight-semibold text-body-2">{{ mod.title }}</span>
                    </template>

                    <template #subtitle>
                      <span class="text-caption text-medium-emphasis">{{ mod.description }}</span>
                    </template>

                    <template #append>
                      <UiIcon color="medium-emphasis" name="chevronRight" size="18" />
                    </template>
                  </UiListItem>
                  <UiDivider v-if="index < governanceModules.length - 1" class="my-1" />
                </template>
              </UiList>
            </UiCol>

            <UiCol cols="12" lg="7">
              <div class="d-flex align-center justify-space-between mb-2">
                <div class="text-subtitle-2 font-weight-bold text-medium-emphasis">
                  Atividade Recente
                </div>
                <UiButton
                  color="primary"
                  prepend-icon="next"
                  size="xs"
                  :to="APP_ROUTES.logs"
                  variant="ghost"
                >
                  Histórico completo
                </UiButton>
              </div>

              <div v-if="metrics.recentLogs.length > 0" class="pa-3 rounded-lg border bg-surface">
                <UiTimeline align="start" size="sm" truncate-line="both">
                  <UiTimelineItem
                    v-for="log in metrics.recentLogs"
                    :key="log.id"
                    :dot-color="getLogColor(log.action)"
                    size="xs"
                  >
                    <div class="pb-2">
                      <div class="d-flex align-center gap-2 mb-1 flex-wrap">
                        <span class="text-body-2 font-weight-semibold">
                          {{ log.action.replace(/_/g, ' ') }}
                        </span>
                        <UiChip color="default" label size="xs" variant="soft">
                          {{ log.profiles?.name || 'Sistema' }}
                        </UiChip>
                        <span class="text-caption text-medium-emphasis ml-auto">
                          {{ formatDateTime(log.created_at) }}
                        </span>
                      </div>
                      <div class="text-caption text-medium-emphasis">{{ log.description }}</div>
                    </div>
                  </UiTimelineItem>
                </UiTimeline>
              </div>

              <div
                v-else
                class="d-flex flex-column align-center py-10 rounded-lg border text-medium-emphasis"
              >
                <UiIcon class="mb-2" name="history" size="32" />
                <span class="text-body-2">Nenhuma atividade registrada recentemente.</span>
              </div>
            </UiCol>
          </UiRow>
        </div>
      </UiCard>
    </template>
  </div>
</template>

<style scoped>
  .admin-header-actions {
    min-width: 280px;
  }

  .admin-global-search {
    min-width: 240px;
    max-width: 360px;
  }

  .kpi-compact-card {
    transition:
      transform 0.15s ease,
      box-shadow 0.15s ease,
      border-color 0.15s ease;
    text-decoration: none;
    cursor: pointer;
    border: 1px solid rgba(var(--v-border-color), 0.12);
  }

  .kpi-compact-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06) !important;
  }

  .kpi-compact-card--highlight {
    border-color: rgba(var(--v-theme-warning), 0.45) !important;
    background-color: rgba(var(--v-theme-warning), 0.03) !important;
  }

  .backup-spotlight-card {
    border-color: rgba(var(--v-theme-info), 0.35) !important;
    background: linear-gradient(
      90deg,
      rgba(var(--v-theme-info), 0.05) 0%,
      rgba(var(--v-theme-surface), 1) 65%
    );
  }

  .backup-spotlight-card--warning {
    border-color: rgba(var(--v-theme-warning), 0.45) !important;
    background: linear-gradient(
      90deg,
      rgba(var(--v-theme-warning), 0.06) 0%,
      rgba(var(--v-theme-surface), 1) 65%
    );
  }

  .module-list-item {
    transition: background-color 0.15s ease;
  }

  .lh-1 {
    line-height: 1.15;
  }

  .min-w-0 {
    min-width: 0;
  }
</style>
