<script setup lang="ts">
  import DemandBiddingDocumentsFields from '~/components/demands/DemandBiddingDocumentsFields.vue'
  import type { DemandRow } from '~/composables/useDemands'
  import { createEmptyDemandDashboardSummary } from '~/composables/useDemands'
  import type { IconName } from '~/components/ui/icons'
  import { useZodForm } from '~/composables/useZodForm'
  import { demandFormSchema } from '~/schemas/forms/demand'
  import { resolveDemandBudgetCodes, DEMAND_BUDGET_DEFAULTS } from '~/constants/demand-budget'
  import {
    formatCurrency,
    formatDate,
    formatDemandModality,
    formatDemandType,
  } from '~/utils/formatters'
  import {
    buildDemandModalityOptions,
    checkDemandClassExceedsAnnualCeiling,
  } from '~/utils/demandModality'
  import { resolveDemandYear } from '~/utils/demandYear'
  import { type DemandStatus, formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'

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

  const { profile } = useProfile()
  const { isAdmin, canEditDemand, canDeleteDemand } = usePermissions()
  const toast = useToast()

  const {
    fetchDemands,
    fetchDemandYears,
    fetchDemandDashboardSummary,
    createDemand,
    updateDemand,
    deleteDemand,
  } = useDemands()
  const { fetchProductClassAnnualCeilings, getCeilingForYear } = useSystemSettings()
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

  const isDeleteModalOpen = ref(false)
  const demandToDelete = ref<DemandRow | null>(null)
  const isDeleting = ref(false)

  const openDeleteModal = (demand: DemandRow) => {
    demandToDelete.value = demand
    isDeleteModalOpen.value = true
  }

  const closeDeleteModal = () => {
    if (isDeleting.value) return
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

  interface PipelineStage {
    status: DemandStatus
    step: number
    label: string
    icon: IconName
    color: string
    count: number
  }

  const pipelineStages = computed<PipelineStage[]>(() => [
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

  const handleConfirmDelete = async () => {
    if (!demandToDelete.value) return
    isDeleting.value = true
    try {
      await deleteDemand(demandToDelete.value.id)
      toast.success(`Demanda "${demandToDelete.value.name}" excluída com sucesso!`)
      isDeleteModalOpen.value = false
      demandToDelete.value = null
      await refresh()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao excluir demanda.'
      toast.error(msg)
    } finally {
      isDeleting.value = false
    }
  }

  const { errors, defineField, resetForm, handleSubmit } = useZodForm(demandFormSchema, {
    name: '',
    type: 'consumption',
    modality: 'dispensation',
    internal_process_number: '',
    process_number: '',
    id_pca: '',
    contract_number: '',
    siafem_number: '',
    work_program: '',
    ptres: '',
    dfd_number: '',
    reserve_note_number: '',
    risk_matrix_number: '',
    is_historical: false,
    status: 'planning',
    dispute_date: '',
    bidding_notice_number: '',
    dispute_number: '',
  })

  const [name, nameProps] = defineField('name')
  const [type, typeProps] = defineField('type')
  const [modality, modalityProps] = defineField('modality')
  const [internalProcessNumber, internalProcessNumberProps] = defineField('internal_process_number')
  const [processNumber, processNumberProps] = defineField('process_number')
  const [idPca, idPcaProps] = defineField('id_pca')
  const [contractNumber, contractNumberProps] = defineField('contract_number')
  const [siafemNumber, siafemNumberProps] = defineField('siafem_number')
  const [workProgram, workProgramProps] = defineField('work_program')
  const [ptres, ptresProps] = defineField('ptres')
  const [dfdNumber] = defineField('dfd_number')
  const [reserveNoteNumber] = defineField('reserve_note_number')
  const [riskMatrixNumber] = defineField('risk_matrix_number')
  const [isHistorical, isHistoricalProps] = defineField('is_historical')
  const [demandStatusInput, demandStatusInputProps] = defineField('status')
  const [disputeDateInput, disputeDateInputProps] = defineField('dispute_date')
  const [biddingNoticeNumberInput, biddingNoticeNumberInputProps] =
    defineField('bidding_notice_number')
  const [disputeNumberInput, disputeNumberInputProps] = defineField('dispute_number')

  const editingDemandItem = ref<Partial<DemandRow> | null>(null)

  const editingCeilingCheck = computed(() => {
    const item = editingDemandItem.value
    if (!item || !item.demand_products || item.demand_products.length === 0) {
      return checkDemandClassExceedsAnnualCeiling([], 0)
    }
    const yr = resolveDemandYear(item)
    const ceilingInfo = getCeilingForYear(ceilingsMapData.value || {}, yr)
    return checkDemandClassExceedsAnnualCeiling(item.demand_products, ceilingInfo.amount)
  })

  const modalitySelectOptions = computed(() => {
    return buildDemandModalityOptions(editingCeilingCheck.value.isExceeded)
  })

  const modal = useModal<{ id?: string }>({})

  const originalOpen = modal.open.bind(modal)
  modal.open = (item?: Partial<DemandRow>) => {
    editingDemandItem.value = item || null
    if (item) {
      const yr = resolveDemandYear(item)
      const ceilingInfo = getCeilingForYear(ceilingsMapData.value || {}, yr)
      const check = checkDemandClassExceedsAnnualCeiling(item.demand_products, ceilingInfo.amount)
      const resolvedModality = check.isExceeded ? 'bidding' : item.modality || 'dispensation'

      resetForm({
        values: {
          id: item.id,
          name: item.name || '',
          type: item.type || 'consumption',
          modality: resolvedModality,
          internal_process_number: item.internal_process_number || '',
          process_number: item.process_number || '',
          id_pca: item.id_pca || '',
          contract_number: item.contract_number ? String(item.contract_number) : '',
          siafem_number: item.siafem_number || '',
          work_program: item.work_program || '',
          ptres: item.ptres || '',
          dfd_number: item.dfd_number || '',
          reserve_note_number: item.reserve_note_number || '',
          risk_matrix_number: item.risk_matrix_number || '',
          is_historical: Boolean(item.is_historical),
          status: item.status || 'planning',
          dispute_date: item.dispute_date ? String(item.dispute_date).split('T')[0] : '',
          bidding_notice_number: item.bidding_notice_number || '',
          dispute_number: item.dispute_number || '',
        },
      })
      originalOpen({ id: item.id })
    } else {
      resetForm({
        values: {
          name: '',
          type: 'consumption',
          modality: 'dispensation',
          internal_process_number: '',
          process_number: '',
          id_pca: '',
          contract_number: '',
          siafem_number: '',
          work_program: '',
          ptres: '',
          dfd_number: '',
          reserve_note_number: '',
          risk_matrix_number: '',
          is_historical: false,
          status: 'planning',
          dispute_date: '',
          bidding_notice_number: '',
          dispute_number: '',
        },
      })
      originalOpen({})
    }
  }

  const canEdit = (demand: DemandRow) => {
    return canEditDemand(demand)
  }

  const canDelete = (demand: DemandRow) => {
    return canDeleteDemand(demand)
  }

  const saveDemand = handleSubmit(async (values) => {
    modal.startSaving()
    modal.error.value = ''
    try {
      const payload: {
        name: string
        type: 'consumption' | 'permanent'
        modality: 'dispensation' | 'bidding'
        internal_process_number?: string
        process_number: string | null
        id_pca: string | null
        contract_number: string | null
        siafem_number: string | null
        work_program: string | null
        ptres: string | null
        dfd_number: string | null
        reserve_note_number: string | null
        risk_matrix_number: string | null
        is_historical: boolean
        status?: DemandStatus
        dispute_date?: string | null
        bidding_notice_number?: string | null
        dispute_number?: string | null
      } = {
        name: values.name,
        type: values.type,
        modality: editingCeilingCheck.value.isExceeded ? 'bidding' : values.modality,
        process_number: values.process_number || null,
        id_pca: values.id_pca || null,
        contract_number: values.contract_number ? String(values.contract_number) : null,
        siafem_number: values.siafem_number || null,
        work_program: values.work_program ? values.work_program.trim() : null,
        ptres: values.ptres ? values.ptres.trim() : null,
        dfd_number: values.dfd_number ? values.dfd_number.trim() : null,
        reserve_note_number: values.reserve_note_number
          ? values.reserve_note_number.trim().toUpperCase()
          : null,
        risk_matrix_number: values.risk_matrix_number ? values.risk_matrix_number.trim() : null,
        is_historical: Boolean(values.is_historical),
      }

      if (values.is_historical) {
        if (values.status) payload.status = values.status as DemandStatus
        if (values.dispute_date) payload.dispute_date = values.dispute_date
        if (values.bidding_notice_number) {
          payload.bidding_notice_number = values.bidding_notice_number.trim()
        }
        if (values.dispute_number) {
          payload.dispute_number = values.dispute_number.trim()
        }
      }

      if (isAdmin.value && values.internal_process_number) {
        payload.internal_process_number = values.internal_process_number.trim()
      }

      if (values.id) {
        await updateDemand(values.id, payload)
      } else {
        await createDemand({ ...payload, user_id: profile.value!.id })
      }

      await refresh()
      modal.close()
    } catch (err: unknown) {
      if (err instanceof Error) {
        modal.error.value = err.message
      } else if (typeof err === 'object' && err !== null && 'message' in err) {
        modal.error.value = String((err as Record<string, unknown>).message)
      } else {
        modal.error.value = 'Ocorreu um erro desconhecido.'
      }
    } finally {
      modal.stopSaving()
    }
  })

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
            @click="modal.open()"
          >
            Nova Demanda
          </UiButton>
        </div>
      </template>
    </UiPageHeader>

    <!-- Barra Única de Abas por Etapa (Zero Redundância) -->
    <div class="demands-stage-tabs-scroll mb-3">
      <div class="demands-stage-tabs" data-testid="demands-stage-tabs" role="tablist">
        <button
          class="demands-stage-tab"
          :class="{ 'demands-stage-tab--active': !statusFilter }"
          data-testid="tab-stage-all"
          role="tab"
          type="button"
          @click="toggleStatusFilter(null)"
        >
          <span>Todas</span>
          <span class="demands-stage-tab__count tabular-nums">{{ summary.totalActive }}</span>
        </button>

        <button
          v-for="stage in pipelineStages"
          :key="stage.status"
          class="demands-stage-tab"
          :class="{ 'demands-stage-tab--active': statusFilter === stage.status }"
          :data-testid="`tab-stage-${stage.status}`"
          role="tab"
          type="button"
          @click="toggleStatusFilter(stage.status)"
        >
          <span class="demands-stage-tab__step">{{ stage.step }}.</span>
          <span>{{ stage.label }}</span>
          <span
            class="demands-stage-tab__count tabular-nums"
            :class="{ 'demands-stage-tab__count--zero': stage.count === 0 }"
          >
            {{ stage.count }}
          </span>
        </button>

        <button
          v-if="summary.returnsCount > 0"
          class="demands-stage-tab demands-stage-tab--warning"
          :class="{ 'demands-stage-tab--active': statusFilter === 'returns' }"
          data-testid="tab-stage-returns"
          role="tab"
          type="button"
          @click="toggleStatusFilter('returns')"
        >
          <UiIcon color="warning" name="back" size="14" />
          <span>Retornos</span>
          <span class="demands-stage-tab__count tabular-nums">{{ summary.returnsCount }}</span>
        </button>
      </div>
    </div>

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
              @click="modal.open(item)"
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

    <!-- Modal Form -->
    <UiModal
      v-model="modal.isOpen.value"
      max-width="520px"
      :title="modal.payload.value?.id ? 'Editar Demanda' : 'Nova Demanda'"
    >
      <UiAlert v-if="modal.error.value" class="mb-4" size="sm" type="error" variant="soft">
        {{ modal.error.value }}
      </UiAlert>

      <UiSwitch
        v-model="isHistorical"
        v-bind="isHistoricalProps"
        class="mb-3"
        color="primary"
        label="Demanda Histórica / Legada (Concluída em outro sistema)"
      />

      <UiAlert v-if="isHistorical" class="mb-4" size="sm" type="info" variant="soft">
        Esta opção dispensa o prazo mínimo futuro de 5 dias e permite cadastrar a data real da
        disputa (inclusive em anos anteriores ou meses passados) e definir o status diretamente como
        Homologada ou Concluída.
      </UiAlert>

      <template v-if="isHistorical">
        <UiInput
          v-model="disputeDateInput"
          v-bind="disputeDateInputProps"
          class="mb-3"
          hint="Data real em que o certame foi realizado (ex: 2025-06-15)"
          label="Data da Disputa / Homologação"
          type="date"
        />

        <UiRow density="compact">
          <UiCol cols="12" sm="6">
            <UiInput
              v-model="biddingNoticeNumberInput"
              v-bind="biddingNoticeNumberInputProps"
              label="Nº Aviso de Contratação"
              placeholder="Ex: 01/2025"
            />
          </UiCol>
          <UiCol cols="12" sm="6">
            <UiInput
              v-model="disputeNumberInput"
              v-bind="disputeNumberInputProps"
              label="Nº da Disputa"
              placeholder="Ex: 90001/2025"
            />
          </UiCol>
        </UiRow>

        <UiSelect
          v-if="!modal.payload.value?.id"
          v-model="demandStatusInput"
          v-bind="demandStatusInputProps"
          class="mb-3"
          hint="Selecione a fase deste processo importado"
          item-title="title"
          item-value="value"
          :items="[
            { title: 'Concluído (100% finalizado com empenho emitido)', value: 'completed' },
            { title: 'Homologação (Disputa vencida, empenhando itens)', value: 'homologation' },
            { title: 'Planejamento Inicial', value: 'planning' },
          ]"
          label="Status Inicial da Demanda"
        />
      </template>

      <UiInput
        v-model="name"
        v-bind="nameProps"
        :error-messages="errors.name"
        label="Nome da Demanda *"
        required
      />

      <UiInput
        v-if="isAdmin"
        v-model="internalProcessNumber"
        v-bind="internalProcessNumberProps"
        :error-messages="errors.internal_process_number"
        hint="Exclusivo Administrador. Formato: AAAA-XXXX (ex: 2026-0001)"
        label="Nº do Processo Interno"
        placeholder="Ex: 2026-0001"
      />

      <UiRow density="compact">
        <UiCol cols="12" sm="6">
          <UiSelect
            v-model="type"
            v-bind="typeProps"
            :error-messages="errors.type"
            item-title="title"
            item-value="value"
            :items="[
              { title: 'Consumo', value: 'consumption' },
              { title: 'Permanente', value: 'permanent' },
            ]"
            label="Natureza do Material *"
            required
          />
        </UiCol>
        <UiCol cols="12" sm="6">
          <UiSelect
            v-model="modality"
            v-bind="modalityProps"
            data-testid="select-demand-modality"
            :error-messages="errors.modality"
            item-title="title"
            item-value="value"
            :items="modalitySelectOptions"
            label="Modalidade *"
            required
          />
        </UiCol>
      </UiRow>

      <UiAlert
        v-if="editingCeilingCheck.isExceeded"
        class="mb-3"
        data-testid="alert-modality-ceiling-exceeded"
        size="xs"
        type="warning"
        variant="soft"
      >
        A opção <strong>Dispensa</strong> está desabilitada porque a soma dos itens da(s) classe(s)
        <strong v-for="(cls, idx) in editingCeilingCheck.exceedingClasses" :key="cls.classId">
          {{ idx > 0 ? ', ' : '' }}{{ cls.label }} ({{ formatCurrency(cls.totalAmount) }})
        </strong>
        ultrapassa o teto anual por classe ({{
          formatCurrency(editingCeilingCheck.ceilingAmount)
        }}).
      </UiAlert>

      <UiInput
        v-model="processNumber"
        v-bind="processNumberProps"
        :error-messages="errors.process_number"
        hint="Opcional. Padrão: XXX.XXXXXXXX/YYYY-ZZ"
        label="Nº do Processo (Oficial)"
        placeholder="Ex: 058.00100793/2026-21"
      />

      <UiInput
        v-model="idPca"
        v-bind="idPcaProps"
        :error-messages="errors.id_pca"
        hint="Opcional. ID do Plano de Contratações Anual"
        label="ID PCA"
        placeholder="Ex: 46377800000127-0-000132/2026"
      />

      <UiInput
        v-model="contractNumber"
        v-bind="contractNumberProps"
        :error-messages="errors.contract_number"
        hint="Opcional. Número da contratação."
        label="Nº da Contratação"
        placeholder="Apenas números"
        type="number"
      />

      <UiInput
        v-model="siafemNumber"
        v-bind="siafemNumberProps"
        :error-messages="errors.siafem_number"
        hint="Opcional. Número SIAFEM."
        label="Nº SIAFEM"
        placeholder="Ex: 2026NE000123 ou número SIAFEM"
      />

      <UiRow density="compact">
        <UiCol cols="12" sm="8">
          <UiInput
            v-model="workProgram"
            v-bind="workProgramProps"
            :error-messages="errors.work_program"
            :hint="`Opcional. Padrão (${type === 'permanent' ? 'Permanente' : 'Consumo'}): ${type === 'permanent' ? DEMAND_BUDGET_DEFAULTS.permanent.workProgram : DEMAND_BUDGET_DEFAULTS.consumption.workProgram}`"
            label="Programa de Trabalho"
            :placeholder="
              type === 'permanent'
                ? DEMAND_BUDGET_DEFAULTS.permanent.workProgram
                : DEMAND_BUDGET_DEFAULTS.consumption.workProgram
            "
          />
        </UiCol>
        <UiCol cols="12" sm="4">
          <UiInput
            v-model="ptres"
            v-bind="ptresProps"
            :error-messages="errors.ptres"
            :hint="`Opcional. Padrão: ${type === 'permanent' ? DEMAND_BUDGET_DEFAULTS.permanent.ptres : DEMAND_BUDGET_DEFAULTS.consumption.ptres}`"
            label="PTRES"
            :placeholder="
              type === 'permanent'
                ? DEMAND_BUDGET_DEFAULTS.permanent.ptres
                : DEMAND_BUDGET_DEFAULTS.consumption.ptres
            "
          />
        </UiCol>
      </UiRow>

      <DemandBiddingDocumentsFields
        v-model:dfd-number="dfdNumber"
        v-model:reserve-note-number="reserveNoteNumber"
        v-model:risk-matrix-number="riskMatrixNumber"
        :errors="errors"
      />

      <template #actions>
        <UiButton :disabled="modal.isSaving.value" variant="ghost" @click="modal.close">
          Cancelar
        </UiButton>
        <UiButton
          color="primary"
          :loading="modal.isSaving.value"
          variant="solid"
          @click="saveDemand"
        >
          Salvar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal de Confirmação de Exclusão (Safe Delete) -->
    <UiModal v-model="isDeleteModalOpen" max-width="480px" title="Excluir Demanda">
      <div v-if="demandToDelete" class="pa-1">
        <UiAlert class="mb-4" color="warning" size="sm" variant="soft">
          Esta demanda será movida para a lixeira (safe delete) e não aparecerá mais nas listagens
          ativas.
        </UiAlert>

        <p class="text-body-2 mb-2">
          Tem certeza de que deseja excluir a demanda <strong>{{ demandToDelete.name }}</strong
          >?
        </p>

        <div v-if="demandToDelete.process_number" class="text-caption text-medium-emphasis mb-1">
          <strong>Processo Oficial:</strong> {{ demandToDelete.process_number }}
        </div>
        <div
          v-if="demandToDelete.internal_process_number"
          class="text-caption text-medium-emphasis mb-1"
        >
          <strong>Processo Interno:</strong> {{ demandToDelete.internal_process_number }}
        </div>
      </div>

      <template #actions>
        <UiButton :disabled="isDeleting" variant="ghost" @click="closeDeleteModal">
          Cancelar
        </UiButton>
        <UiButton
          color="error"
          :loading="isDeleting"
          prepend-icon="delete"
          variant="solid"
          @click="handleConfirmDelete"
        >
          Sim, Excluir
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>

<style scoped>
  .tabular-nums {
    font-variant-numeric: tabular-nums;
  }

  .demands-stage-tabs-scroll {
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .demands-stage-tabs {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: max-content;
    padding: 4px;
    border-radius: 10px;
    background-color: rgba(var(--v-theme-on-surface), 0.04);
    border: 1px solid rgba(var(--v-border-color), 0.14);
  }

  .demands-stage-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: rgba(var(--v-theme-on-surface), 0.72);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background-color 0.15s ease,
      color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .demands-stage-tab:hover {
    background-color: rgba(var(--v-theme-on-surface), 0.06);
    color: rgb(var(--v-theme-on-surface));
  }

  .demands-stage-tab--active {
    background-color: rgb(var(--v-theme-surface));
    color: rgb(var(--v-theme-primary));
    font-weight: 700;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .demands-stage-tab--warning {
    color: rgb(var(--v-theme-warning));
  }

  .demands-stage-tab__step {
    opacity: 0.6;
    font-size: 0.75rem;
  }

  .demands-stage-tab__count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 18px;
    padding: 0 6px;
    border-radius: 9999px;
    font-size: 0.7rem;
    font-weight: 700;
    background-color: rgba(var(--v-theme-on-surface), 0.08);
  }

  .demands-stage-tab--active .demands-stage-tab__count {
    background-color: rgba(var(--v-theme-primary), 0.14);
    color: rgb(var(--v-theme-primary));
  }

  .demands-stage-tab__count--zero {
    opacity: 0.45;
  }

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
