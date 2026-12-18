<script setup lang="ts">
  import DemandFormModal from '~/components/demands/DemandFormModal.vue'
  import DemandDeleteModal from '~/components/demands/DemandDeleteModal.vue'
  import DemandPipelineBar, {
    type DemandPipelineStage,
  } from '~/components/demands/DemandPipelineBar.vue'
  import type { DemandRow } from '~/composables/useDemands'
  import { createEmptyDemandDashboardSummary } from '~/composables/useDemands'
  import { resolveDemandBudgetCodes } from '~/constants/demand-budget'
  import { formatDate, formatDemandModality, formatDemandType } from '~/utils/formatters'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'

  definePageMeta({
    icon: 'recordsList',
    middleware: ['uge'],
    navLabel: 'Demandas',
    navSubtitle: 'Painel e gestão de processos e demandas de compras',
    navColor: 'primary',
    navGroup: 'management',
    navOrder: 10,
    roles: ['admin', 'uge'],
    showIn: ['drawer', 'home'],
  })
  useHead({ title: 'Dashboard de Demandas' })

  const { canEditDemand, canDeleteDemand } = usePermissions()

  const { fetchDemands, fetchDemandYears, fetchDemandDashboardSummary } = useDemands()
  const { fetchProductClassAnnualCeilings } = useSystemSettings()
  const route = useRoute()
  const router = useRouter()

  const { currentPage, itemsPerPage, totalItems, totalPages, resetPage } = usePagination()
  const statusFilter = ref<string | null>((route.query.filter as string) || null)
  const typeFilter = ref<string | null>(null)
  const searchQuery = ref('')
  const yearFilter = ref<number | null>(route.query.year ? Number(route.query.year) : null)
  const hideCompleted = ref<boolean>(route.query.hide_completed === 'true')

  watch(hideCompleted, (val) => {
    const currentQuery = { ...route.query }
    if (val) {
      currentQuery.hide_completed = 'true'
      if (statusFilter.value === 'completed') {
        statusFilter.value = null
      }
    } else {
      delete currentQuery.hide_completed
    }
    router.replace({ query: currentQuery })
  })

  watch(yearFilter, (val) => {
    const currentQuery = { ...route.query }
    if (val != null) {
      currentQuery.year = String(val)
    } else {
      delete currentQuery.year
    }
    router.replace({ query: currentQuery })
  })

  watch(statusFilter, (val) => {
    if (val === 'completed' && hideCompleted.value) {
      hideCompleted.value = false
    }
  })

  const isFormModalOpen = ref(false)
  const editingDemandItem = ref<Partial<DemandRow> | null>(null)

  const openFormModal = (item?: Partial<DemandRow>) => {
    editingDemandItem.value = item || null
    isFormModalOpen.value = true
  }

  const isDeleteModalOpen = ref(false)
  const demandToDelete = ref<DemandRow | null>(null)

  const openDeleteModal = (demand: DemandRow) => {
    demandToDelete.value = demand
    isDeleteModalOpen.value = true
  }

  const closeDeleteModal = () => {
    isDeleteModalOpen.value = false
    demandToDelete.value = null
  }

  const { data: dashboardSummaryData, refresh: refreshSummary } = useAsyncData(
    'demands-dashboard-summary',
    fetchDemandDashboardSummary,
    {
      default: () => createEmptyDemandDashboardSummary(),
    },
  )

  const summary = computed(() => dashboardSummaryData.value || createEmptyDemandDashboardSummary())

  const { data: availableYears, refresh: refreshYears } = useAsyncData(
    'demand-years',
    () => fetchDemandYears(),
    {
      default: () => [],
    },
  )

  const { data: ceilingsMapData } = useAsyncData(
    'demands-list-annual-ceilings',
    () => fetchProductClassAnnualCeilings(),
    {
      default: () => ({}),
    },
  )

  const yearOptions = computed(() => {
    return (availableYears.value || []).map((yr) => ({
      title: String(yr),
      value: yr,
    }))
  })

  const {
    data: demands,
    pending,
    refresh: refreshList,
  } = useAsyncData(
    'demands-list',
    async () => {
      const result = await fetchDemands(
        currentPage.value,
        itemsPerPage.value,
        statusFilter.value,
        searchQuery.value,
        typeFilter.value,
        hideCompleted.value,
        yearFilter.value,
      )
      totalItems.value = result.count
      return result.data
    },
    {
      watch: [currentPage, statusFilter, typeFilter, searchQuery, hideCompleted, yearFilter],
    },
  )

  const refresh = async () => {
    await Promise.all([refreshList(), refreshSummary(), refreshYears()])
  }

  watch([statusFilter, typeFilter, searchQuery, hideCompleted, yearFilter], () => {
    resetPage()
  })

  const hasActiveFilters = computed(() => {
    return Boolean(
      statusFilter.value ||
      typeFilter.value ||
      searchQuery.value.trim() ||
      hideCompleted.value ||
      yearFilter.value != null,
    )
  })

  const clearAllFilters = () => {
    statusFilter.value = null
    typeFilter.value = null
    searchQuery.value = ''
    yearFilter.value = null
    hideCompleted.value = false
  }

  const toggleStatusFilter = (target: string | null) => {
    if (target === 'completed') {
      hideCompleted.value = false
    }
    if (target === null) {
      statusFilter.value = null
      typeFilter.value = null
      return
    }
    statusFilter.value = statusFilter.value === target ? null : target
  }

  const pipelineStages = computed<DemandPipelineStage[]>(() => [
    {
      status: 'planning',
      step: 1,
      label: 'Planejamento',
      icon: 'document',
      color: 'blue-grey',
      count: summary.value?.byStatus?.planning ?? 0,
    },
    {
      status: 'bidding_notice',
      step: 2,
      label: 'Aviso Contratação',
      icon: 'notifications',
      color: 'info',
      count: summary.value?.byStatus?.bidding_notice ?? 0,
    },
    {
      status: 'quotation',
      step: 3,
      label: 'Cotação',
      icon: 'currency',
      color: 'deep-purple',
      count: summary.value?.byStatus?.quotation ?? 0,
    },
    {
      status: 'dispute',
      step: 4,
      label: 'Disputa',
      icon: 'balance',
      color: 'warning',
      count: summary.value?.byStatus?.dispute ?? 0,
    },
    {
      status: 'homologation',
      step: 5,
      label: 'Homologação',
      icon: 'recordsList',
      color: 'primary',
      count: summary.value?.byStatus?.homologation ?? 0,
    },
    {
      status: 'completed',
      step: 6,
      label: 'Concluído',
      icon: 'checkCircle',
      color: 'success',
      count: summary.value?.byStatus?.completed ?? 0,
    },
  ])

  const getStatusStepNumber = (status: string): number | null => {
    const found = pipelineStages.value.find((s) => s.status === status)
    return found ? found.step : null
  }

  const canEdit = (demand: DemandRow) => {
    return canEditDemand(demand)
  }

  const canDelete = (demand: DemandRow) => {
    return canDeleteDemand(demand)
  }

  const typeOptions = [
    { title: 'Consumo', value: 'consumption' },
    { title: 'Permanente', value: 'permanent' },
  ]
</script>

<template>
  <div>
    <UiPageHeader
      subtitle="Gerencie contratações, acompanhe etapas e localize processos rapidamente"
      title="Demandas"
    >
      <template #actions>
        <div class="d-flex align-center ga-2 flex-wrap">
          <UiMenu>
            <template #activator="{ props: menuProps }">
              <UiButton
                v-bind="menuProps"
                append-icon="chevronDown"
                color="default"
                data-testid="btn-demands-shortcuts"
                prepend-icon="recordsList"
                size="sm"
                variant="outline"
              >
                Atalhos
              </UiButton>
            </template>
            <UiCard elevation="4" min-width="230" rounded="lg">
              <UiList nav size="sm">
                <UiListItem
                  prepend-icon="product"
                  subtitle="Catálogo de itens"
                  title="Produtos"
                  :to="APP_ROUTES.products.index"
                />
                <UiListItem
                  prepend-icon="company"
                  subtitle="Cadastro de empresas"
                  title="Fornecedores"
                  :to="APP_ROUTES.suppliers.index"
                />
                <UiDivider class="my-1" />
                <UiListItem
                  prepend-icon="chart"
                  subtitle="Controle de teto anual"
                  title="Gastos por Classe"
                  :to="APP_ROUTES.demands.classSpending"
                />
              </UiList>
            </UiCard>
          </UiMenu>

          <UiButton
            color="primary"
            data-testid="btn-new-demand"
            prepend-icon="add"
            size="sm"
            variant="solid"
            @click="openFormModal()"
          >
            Nova Demanda
          </UiButton>
        </div>
      </template>
    </UiPageHeader>

    <!-- Barra Única de Abas por Etapa (Zero Redundância) -->
    <DemandPipelineBar
      :active-status="statusFilter"
      :returns-count="summary.returnsCount"
      :stages="pipelineStages"
      :total-active="summary.totalActive"
      @select="toggleStatusFilter"
    />

    <!-- Card Principal: Busca Protagonista + Tabela Limpa -->
    <UiCard variant="outline">
      <template #header>
        <div class="demands-toolbar w-100">
          <div class="demands-toolbar__search">
            <UiInput
              v-model="searchQuery"
              clearable
              data-testid="input-search-demands"
              density="compact"
              hide-details
              placeholder="Buscar por nome, nº processo, SIAFEM ou disputa..."
              prepend-inner-icon="search"
              rounded="lg"
              size="sm"
              variant="outline"
            />
          </div>

          <div class="demands-toolbar__filters">
            <UiSelect
              v-model="typeFilter"
              clearable
              data-testid="select-type-filter"
              hide-details
              item-title="title"
              item-value="value"
              :items="typeOptions"
              label="Tipo"
              rounded="lg"
              size="sm"
              style="min-width: 135px; max-width: 155px"
              variant="outline"
            />
            <UiSelect
              v-model="yearFilter"
              clearable
              data-testid="select-year-filter"
              hide-details
              item-title="title"
              item-value="value"
              :items="yearOptions"
              label="Ano"
              rounded="lg"
              size="sm"
              style="min-width: 105px; max-width: 125px"
              variant="outline"
            />
            <UiSwitch
              v-model="hideCompleted"
              color="primary"
              data-testid="switch-hide-completed"
              hide-details
              label="Ocultar concluídas"
              size="sm"
            />
            <UiButton
              v-if="hasActiveFilters"
              color="warning"
              data-testid="btn-clear-filters"
              prepend-icon="close"
              size="xs"
              variant="ghost"
              @click="clearAllFilters"
            >
              Limpar
            </UiButton>
            <UiActionButton
              action="refresh"
              :loading="pending"
              tooltip="Atualizar lista"
              variant="soft"
              @click="refresh"
            />
          </div>
        </div>
      </template>

      <UiTable
        :headers="[
          { text: 'Demanda / Processo', value: 'name' },
          { text: 'Classificação', value: 'type' },
          { text: 'Etapa', value: 'status' },
          { text: 'Datas / Criador', value: 'dates' },
          { text: 'Ações', value: 'actions', align: 'right' },
        ]"
        :items="demands || []"
        :loading="pending"
      >
        <template v-if="!demands?.length && !pending" #empty>
          <div class="text-center pa-8 text-medium-emphasis">
            <UiIcon class="mb-2" color="grey" name="searchDocument" size="36" />
            <div class="font-weight-medium">Nenhuma demanda encontrada para os filtros atuais.</div>
            <div v-if="hasActiveFilters" class="mt-2">
              <UiButton color="primary" size="xs" variant="soft" @click="clearAllFilters">
                Mostrar todas as demandas
              </UiButton>
            </div>
          </div>
        </template>

        <template #item-name="{ item }">
          <div class="d-flex flex-column py-1" style="line-height: 1.3">
            <div class="d-flex align-center ga-2 flex-wrap">
              <NuxtLink
                class="text-decoration-none text-high-emphasis font-weight-bold demands-row-link"
                :to="APP_ROUTES.demands.detail(item.id)"
              >
                {{ item.name }}
              </NuxtLink>
              <span v-if="item.is_historical" class="demands-meta-tag">Histórica</span>
            </div>
            <div class="text-caption text-medium-emphasis mt-1">
              <span class="font-weight-medium">
                {{ item.process_number || 'Sem nº oficial' }}
              </span>
              <span> · Int. {{ item.internal_process_number || '-' }}</span>
              <template v-if="item.dispute_number">
                <span> · Disputa {{ item.dispute_number }}</span>
              </template>
              <template v-if="item.siafem_number">
                <span> · SIAFEM {{ item.siafem_number }}</span>
              </template>
            </div>
          </div>
        </template>

        <template #item-type="{ item }">
          <div class="d-flex flex-column py-1" style="line-height: 1.3">
            <span class="text-body-2 font-weight-medium">
              {{ formatDemandType(item.type) }} · {{ formatDemandModality(item.modality) }}
            </span>
            <span class="text-caption text-medium-emphasis">
              PTRES {{ resolveDemandBudgetCodes(item).ptres }}
            </span>
          </div>
        </template>

        <template #item-status="{ item }">
          <div class="d-flex flex-column ga-1 align-start py-1">
            <div class="d-flex align-center ga-1 flex-wrap">
              <UiChip :color="getDemandStatusColor(item.status)" label size="sm" variant="soft">
                {{ formatDemandStatus(item.status) }}
              </UiChip>
              <UiChip
                v-if="item.is_return_requested"
                color="warning"
                label
                size="xs"
                variant="outline"
              >
                <UiIcon name="back" size="12" start />
                Retorno
              </UiChip>
            </div>
            <span v-if="getStatusStepNumber(item.status)" class="text-caption text-medium-emphasis">
              Etapa {{ getStatusStepNumber(item.status) }} de 6
            </span>
          </div>
        </template>

        <template #item-dates="{ item }">
          <div class="d-flex flex-column py-1" style="line-height: 1.3">
            <span v-if="item.dispute_date" class="text-caption font-weight-medium">
              Disputa: {{ formatDate(item.dispute_date) }}
            </span>
            <span class="text-caption text-medium-emphasis">
              Criada: {{ formatDate(item.created_at) }}
            </span>
            <span class="text-caption text-medium-emphasis">
              {{ item.profiles?.name || `Usuário (${item.user_id.split('-')[0]})` }}
            </span>
          </div>
        </template>

        <template #item-actions="{ item }">
          <div class="d-flex justify-end ga-2">
            <UiActionButton
              action="view"
              :to="APP_ROUTES.demands.detail(item.id)"
              tooltip="Abrir painel da demanda"
            />
            <UiActionButton
              v-if="canEdit(item)"
              action="edit"
              color="default"
              tooltip="Editar dados básicos"
              @click="openFormModal(item)"
            />
            <UiActionButton
              v-if="canDelete(item)"
              action="delete"
              tooltip="Excluir demanda"
              @click="openDeleteModal(item)"
            />
          </div>
        </template>
      </UiTable>

      <!-- Paginação -->
      <div v-if="totalPages > 1" class="d-flex justify-center py-4">
        <UiPagination
          v-model="currentPage"
          :length="totalPages"
          rounded="lg"
          size="md"
          :total-visible="7"
        />
      </div>
    </UiCard>

    <!-- Modal de Cadastro / Edição -->
    <DemandFormModal
      v-model="isFormModalOpen"
      :ceilings-map="ceilingsMapData || {}"
      :demand="editingDemandItem"
      @saved="refresh"
    />

    <!-- Modal de Confirmação de Exclusão (Safe Delete) -->
    <DemandDeleteModal
      v-model="isDeleteModalOpen"
      :demand="demandToDelete"
      @deleted="
        () => {
          closeDeleteModal()
          refresh()
        }
      "
    />
  </div>
</template>

<style scoped>
  .demands-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .demands-toolbar__search {
    flex: 1 1 280px;
    max-width: 440px;
  }

  .demands-toolbar__filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .demands-row-link:hover {
    color: rgb(var(--v-theme-primary)) !important;
    text-decoration: underline !important;
  }

  .demands-meta-tag {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 0.68rem;
    font-weight: 600;
    background-color: rgba(var(--v-theme-on-surface), 0.08);
    color: rgba(var(--v-theme-on-surface), 0.7);
  }
</style>
