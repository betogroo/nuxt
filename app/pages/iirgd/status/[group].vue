<script setup lang="ts">
  import { ref, computed } from 'vue'

  import { usePagination } from '~/composables/usePagination'
  import { useRowSelection } from '~/composables/useRowSelection'
  import { useIirgdDemands, type IirgdDemand } from '~/composables/useIirgdDemands'
  import {
    IIRGD_STATUS_LABELS,
    IIRGD_STATUS_COLORS,
    IIRGD_STATUS_GROUP_TITLES,
    IIRGD_PENDENCY_TYPE_CONFIG,
    IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION,
    getAllowedIirgdStatusSelectOptions,
    getIirgdStatusSelectOptions,
    type IirgdDemandStatus,
    type IirgdPendencyStatus,
    type IirgdPriorityFilter,
  } from '~/constants/iirgd-status'
  import { IIRGD_STATION_CODES } from '~/constants/iirgd-stations'
  import { padAndFormatRg, formatCitizenName } from '~/utils/formatters'
  import {
    buildPendencySummary,
    filterPendencyDemands,
    formatOpenDaysLabel,
    getDemandOpenDays,
    groupPendenciesByStatus,
    sortPendenciesByUrgency,
    type IirgdDemandWithMeta,
  } from '~/utils/iirgdPendencies'
  import { usePermissions } from '~/composables/usePermissions'

  definePageMeta({
    middleware: ['iirgd'],
    layout: 'default',
  })

  const route = useRoute()
  const {
    isIirgdUser,
    canEditIirgdStatus: canEditStatus,
    canManageIirgd: canBatchEdit,
    canMarkIirgdOtherPending,
  } = usePermissions()
  const group = computed(() => (route.params.group as string) || '')

  // Restringir acesso para iirgd_user
  watchEffect(() => {
    if (isIirgdUser.value && group.value === 'consulted') {
      throw createError({ statusCode: 403, message: 'Acesso negado' })
    }
  })

  // Para o UiTabs e navegação
  const currentTab = computed({
    get: () => group.value,
    set: (val) => {
      if (val && val !== group.value) {
        navigateTo(APP_ROUTES.iirgd.statusGroup(val))
      }
    },
  })

  const titles: Record<string, string> = IIRGD_STATUS_GROUP_TITLES

  useHead({
    title: computed(() => `${titles[group.value] || 'Demandas'} - IIRGD`),
  })

  const { fetchDemands, updateDemand, updateDemandsBatch, checkBlockedDemands } = useIirgdDemands()
  const toast = useToast()

  const blockedDemandsMap = ref<
    Map<string, { isBlocked: boolean; olderDemandId?: string; olderCreatedAt?: string }>
  >(new Map())

  // Pagination and Filters
  const { currentPage, itemsPerPage, totalItems, totalPages, resetPage } = usePagination()
  const searchQuery = ref('')
  const stationCode = ref<string | null>(null)
  const pendenciesViewMode = ref<'board' | 'table'>('board')
  const selectedPendencyStatus = ref<IirgdPendencyStatus | null>(null)
  const selectedPriority = ref<IirgdPriorityFilter>('all')

  const isPendenciesGroup = computed(() => group.value === 'pendencies')
  const isUnpaginated = computed(() => group.value === 'consulted' || group.value === 'pendencies')

  const tableHeaders = computed(() => {
    const headers = [
      { text: 'Código Posto', value: 'station_code' },
      { text: 'Tipo Doc.', value: 'document_type_id' },
      { text: 'Nome', value: 'name' },
      { text: 'RG', value: 'rg' },
      { text: 'CPF', value: 'cpf' },
      { text: 'Status', value: 'status', align: 'center' as const },
      ...(group.value === 'errors' || group.value === 'in-progress' || group.value === 'pendencies'
        ? [{ text: 'Observações', value: 'observation' }]
        : []),
      { text: 'Data', value: 'created_at', align: 'right' as const },
    ]
    if (canBatchEdit.value) {
      return [{ text: '', value: 'select', width: 48, align: 'center' as const }, ...headers]
    }
    return headers
  })

  const { fetchSettings, computePriority } = useIirgdSettings()
  const { data: slaSettings } = useAsyncData('iirgd-settings', fetchSettings)

  const {
    data: demandsRaw,
    pending,
    refresh,
  } = useAsyncData(
    () => `iirgd-demands-${group.value}`,
    async () => {
      const res = await fetchDemands({
        page: currentPage.value,
        itemsPerPage: itemsPerPage.value,
        statusGroup: group.value,
        searchQuery: searchQuery.value,
        stationCode:
          stationCode.value === 'Todos' || !stationCode.value ? undefined : stationCode.value,
        noPagination: isUnpaginated.value,
      })
      totalItems.value = res.count
      return res.data as IirgdDemand[]
    },
    {
      watch: [currentPage, searchQuery, stationCode, group],
      default: () => [],
    },
  )

  const demands = computed<IirgdDemandWithMeta[]>(() => {
    return demandsRaw.value.map((d) => ({
      ...d,
      priority: computePriority(d, slaSettings.value || null),
      openDays: getDemandOpenDays(d.created_at),
    }))
  })

  const pendencySummary = computed(() => buildPendencySummary(demands.value))

  const filteredPendencyDemands = computed(() => {
    if (!isPendenciesGroup.value) return demands.value
    const filtered = filterPendencyDemands(demands.value, {
      status: selectedPendencyStatus.value,
      priority: selectedPriority.value,
    })
    return sortPendenciesByUrgency(filtered)
  })

  const pendencyColumns = computed(() => {
    if (!isPendenciesGroup.value) return []
    return groupPendenciesByStatus(
      filteredPendencyDemands.value,
      selectedPendencyStatus.value ? [selectedPendencyStatus.value] : null,
    )
  })

  const tableDemands = computed(() => {
    if (!isPendenciesGroup.value) return demands.value
    const start = (currentPage.value - 1) * itemsPerPage.value
    return filteredPendencyDemands.value.slice(start, start + itemsPerPage.value)
  })

  const selectableDemands = computed(() => {
    if (!isPendenciesGroup.value) return demands.value
    return pendenciesViewMode.value === 'board' ? filteredPendencyDemands.value : tableDemands.value
  })

  const displayTotalItems = computed(() =>
    isPendenciesGroup.value ? filteredPendencyDemands.value.length : totalItems.value,
  )

  const displayTotalPages = computed(() =>
    isPendenciesGroup.value
      ? Math.max(1, Math.ceil(filteredPendencyDemands.value.length / itemsPerPage.value))
      : totalPages.value,
  )

  const showTablePagination = computed(() => {
    if (isPendenciesGroup.value) {
      return pendenciesViewMode.value === 'table' && displayTotalPages.value > 1
    }
    return !isUnpaginated.value
  })

  watch(
    demands,
    async (newDemands) => {
      if (newDemands && newDemands.length > 0) {
        blockedDemandsMap.value = await checkBlockedDemands(newDemands)
      } else {
        blockedDemandsMap.value = new Map()
      }
    },
    { immediate: true },
  )

  // Selection state for batch operations
  const {
    selectedIds: selectedDemandIds,
    isAllPageSelected,
    isSomePageSelected,
    isRowSelected,
    toggleSelectRow,
    toggleSelectAllPage,
    clearSelection,
  } = useRowSelection(selectableDemands, (d) => d.id)

  const toggleSelectColumn = (ids: string[], selected: boolean) => {
    for (const id of ids) {
      const currentlySelected = isRowSelected(id)
      if (selected && !currentlySelected) {
        toggleSelectRow(id)
      } else if (!selected && currentlySelected) {
        toggleSelectRow(id)
      }
    }
  }

  watch([searchQuery, stationCode, group], () => {
    clearSelection()
    resetPage()
  })

  watch(group, () => {
    selectedPendencyStatus.value = null
    selectedPriority.value = 'all'
  })

  watch([selectedPendencyStatus, selectedPriority], () => {
    resetPage()
  })

  const hasActiveFilters = computed(
    () =>
      Boolean(searchQuery.value.trim()) ||
      Boolean(stationCode.value && stationCode.value !== 'Todos') ||
      (isPendenciesGroup.value &&
        (selectedPendencyStatus.value !== null || selectedPriority.value !== 'all')),
  )

  const clearFilters = () => {
    searchQuery.value = ''
    stationCode.value = null
    selectedPendencyStatus.value = null
    selectedPriority.value = 'all'
  }

  // Chunk logic
  const consultadosRgsChunks = computed(() => {
    if (group.value !== 'consulted') return []
    const validDemands = demands.value.filter((d) => d.iirgd_citizens?.rg)
    const chunks: Array<{ text: string; demands: IirgdDemand[] }> = []
    for (let i = 0; i < validDemands.length; i += 8) {
      const chunkDemands = validDemands.slice(i, i + 8)
      const chunkString = chunkDemands
        .map((d) => d.iirgd_citizens.rg.replace(/[^a-zA-Z0-9]/g, ''))
        .join('')
      chunks.push({ text: chunkString, demands: chunkDemands })
    }
    return chunks
  })

  const { copy } = useCopyToClipboard()

  const copyChunk = async (text: string) => {
    await copy(text, 'RGs copiados!')
  }

  const copySingleRg = async (rgFormatted: string) => {
    await copy(rgFormatted, 'RG copiado para a área de transferência!')
  }

  // Release Modal
  const releaseModal = ref({
    isOpen: false,
    demands: [] as IirgdDemand[],
    isSaving: false,
    error: '',
  })
  const openReleaseModal = (chunkDemands: IirgdDemand[]) => {
    releaseModal.value.demands = chunkDemands
    releaseModal.value.isOpen = true
    releaseModal.value.error = ''
  }

  const confirmRelease = async () => {
    releaseModal.value.isSaving = true
    releaseModal.value.error = ''
    try {
      const blockedItem = releaseModal.value.demands.find(
        (d) => d.id && blockedDemandsMap.value.get(d.id)?.isBlocked,
      )
      if (blockedItem) {
        const citName = blockedItem.iirgd_citizens?.name || 'do cidadão'
        throw new Error(
          `A solicitação de ${citName} possui uma demanda anterior ainda não concluída e não pode ser liberada.`,
        )
      }
      for (const demand of releaseModal.value.demands) {
        if (demand.id) await updateDemand(demand.id, { status: 'released' })
      }
      releaseModal.value.isOpen = false
      toast.success('Demandas liberadas!')
      await refresh()
    } catch (e: unknown) {
      releaseModal.value.error = e instanceof Error ? e.message : 'Erro.'
    } finally {
      releaseModal.value.isSaving = false
    }
  }

  // Status Inline Modal logic
  const statusModal = ref({
    isOpen: false,
    isSaving: false,
    demand: null as IirgdDemand | null,
    newStatus: '' as string,
    observation: '',
    error: '',
  })

  const statusOptions = computed(() => getIirgdStatusSelectOptions())

  const inlineStatusOptions = computed(() => getAllowedIirgdStatusSelectOptions(canBatchEdit.value))

  const canOpenInlineStatusModal = (item: Pick<IirgdDemand, 'status'>): boolean => {
    return canEditStatus.value || canMarkIirgdOtherPending(item.status)
  }

  const openStatusModal = (demand: IirgdDemand) => {
    if (!canOpenInlineStatusModal(demand)) return
    statusModal.value.demand = demand
    statusModal.value.newStatus = canBatchEdit.value ? (demand.status as string) : 'other_pending'
    statusModal.value.observation =
      !canBatchEdit.value && !(demand.observation || '').trim()
        ? IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION
        : demand.observation || ''
    statusModal.value.isOpen = true
    statusModal.value.error = ''
  }

  const confirmStatusChange = async () => {
    if (!statusModal.value.demand?.id || !statusModal.value.newStatus) return

    if (statusModal.value.newStatus === 'other_pending' && !statusModal.value.observation.trim()) {
      statusModal.value.error = 'A observação é obrigatória para o status "Outra Pendência".'
      return
    }

    statusModal.value.isSaving = true
    statusModal.value.error = ''
    try {
      await updateDemand(statusModal.value.demand.id, {
        status: statusModal.value.newStatus as IirgdDemandStatus,
        observation: statusModal.value.observation,
      })
      toast.success('Status atualizado!')
      statusModal.value.isOpen = false
      await refresh()
    } catch (e: unknown) {
      statusModal.value.error = e instanceof Error ? e.message : 'Erro ao atualizar.'
    } finally {
      statusModal.value.isSaving = false
    }
  }

  // Batch Status Modal logic
  const batchModal = ref({
    isOpen: false,
    isSaving: false,
    newStatus: '' as string,
    observation: '',
    error: '',
  })

  const batchStatusOptions = statusOptions

  const selectedDemandsPreview = computed(() => {
    const map = new Map(demands.value.map((d) => [d.id, d]))
    return selectedDemandIds.value
      .map((id) => map.get(id))
      .filter((d): d is IirgdDemand => Boolean(d))
  })

  const openBatchModal = () => {
    if (selectedDemandIds.value.length === 0) return
    batchModal.value.newStatus = ''
    batchModal.value.observation = ''
    batchModal.value.error = ''
    batchModal.value.isOpen = true
  }

  const confirmBatchStatusChange = async () => {
    if (!batchModal.value.newStatus || selectedDemandIds.value.length === 0) return

    if (batchModal.value.newStatus === 'other_pending' && !batchModal.value.observation.trim()) {
      batchModal.value.error = 'A observação é obrigatória para o status "Outra Pendência".'
      return
    }

    batchModal.value.isSaving = true
    batchModal.value.error = ''
    try {
      const blockedItem = selectedDemandsPreview.value.find(
        (d) => d.id && blockedDemandsMap.value.get(d.id)?.isBlocked,
      )
      if (blockedItem) {
        const citName = blockedItem.iirgd_citizens?.name || 'do cidadão'
        throw new Error(
          `Não é possível atualizar em lote: a solicitação de ${citName} possui uma demanda anterior ainda não concluída.`,
        )
      }

      const count = selectedDemandIds.value.length
      await updateDemandsBatch(selectedDemandIds.value, {
        status: batchModal.value.newStatus as IirgdDemandStatus,
        observation: batchModal.value.observation,
      })
      toast.success(
        `${count} ${count === 1 ? 'demanda atualizada' : 'demandas atualizadas'} com sucesso!`,
      )
      batchModal.value.isOpen = false
      clearSelection()
      await refresh()
    } catch (e: unknown) {
      batchModal.value.error =
        e instanceof Error ? e.message : 'Erro ao atualizar demandas em lote.'
    } finally {
      batchModal.value.isSaving = false
    }
  }

  const isNewDemandModalOpen = ref(false)
  const isBatchDemandModalOpen = ref(false)
  const isErrorReportModalOpen = ref(false)
</script>

<template>
  <div>
    <div class="mb-4">
      <UiButton
        color="default"
        prepend-icon="arrowLeft"
        variant="ghost"
        @click="navigateTo(APP_ROUTES.iirgd.index)"
      >
        Voltar ao Dashboard
      </UiButton>
    </div>

    <UiContainer>
      <!-- Navegação Facilitada entre status -->
      <UiTabs v-model="currentTab" class="mb-4">
        <UiTab value="in-progress">Em Andamento</UiTab>
        <UiTab value="pendencies">Pendências</UiTab>
        <UiTab v-if="canEditStatus" value="consulted">Consultados</UiTab>
        <UiTab value="released">Liberados</UiTab>
        <UiTab value="issued">RGs Emitidos</UiTab>
        <UiTab value="issued-antecedents">Antecedentes Emitidos</UiTab>
        <UiTab value="errors">Erros</UiTab>
      </UiTabs>

      <!-- Painel de Resumo de Pendências (exclusivo da aba Pendências) -->
      <IirgdPendenciesSummary
        v-if="isPendenciesGroup"
        v-model:selected-priority="selectedPriority"
        v-model:selected-status="selectedPendencyStatus"
        :loading="pending"
        :summary="pendencySummary"
      />

      <UiCard variant="outline">
        <template #header>
          <div class="d-flex flex-wrap align-center w-100 ga-2">
            <UiIcon class="text-primary" left name="recordsList" />
            <span class="font-weight-medium">
              Demandas: {{ titles[group] }}
              <template v-if="isPendenciesGroup && selectedPendencyStatus">
                — {{ IIRGD_PENDENCY_TYPE_CONFIG[selectedPendencyStatus].shortLabel }}
              </template>
            </span>
            <UiChip class="flex-shrink-0" color="primary" size="sm" variant="solid">
              {{ displayTotalItems }}
            </UiChip>

            <div class="ml-auto d-flex flex-wrap align-center" style="gap: 8px">
              <UiBtnToggle
                v-if="isPendenciesGroup"
                v-model="pendenciesViewMode"
                color="primary"
                density="compact"
                mandatory
                variant="outlined"
              >
                <UiButton prepend-icon="viewColumns" size="sm" value="board" variant="ghost">
                  Quadro
                </UiButton>
                <UiButton prepend-icon="table" size="sm" value="table" variant="ghost">
                  Tabela
                </UiButton>
              </UiBtnToggle>

              <UiButton
                v-if="canBatchEdit && selectedDemandIds.length > 0"
                color="primary"
                prepend-icon="edit"
                size="sm"
                variant="solid"
                @click="openBatchModal"
              >
                Alterar Status ({{ selectedDemandIds.length }})
              </UiButton>
              <UiButton
                v-if="group === 'errors'"
                color="error"
                prepend-icon="printer"
                size="sm"
                variant="solid"
                @click="isErrorReportModalOpen = true"
              >
                Relatório de Erros
              </UiButton>
              <UiActionButton
                action="refresh"
                :loading="pending"
                tooltip="Atualizar lista"
                variant="soft"
                @click="refresh"
              />
              <UiButton
                v-if="group === 'in-progress'"
                color="primary"
                prepend-icon="playlistAdd"
                variant="tonal"
                @click="isBatchDemandModalOpen = true"
              >
                Inserir em Lote
              </UiButton>
              <UiButton
                v-if="group === 'in-progress'"
                color="primary"
                prepend-icon="add"
                @click="isNewDemandModalOpen = true"
              >
                Nova Demanda
              </UiButton>
            </div>
          </div>
        </template>

        <div class="px-4 pt-4 pb-2">
          <UiRow>
            <UiCol cols="12" sm="8">
              <UiInput
                v-model="searchQuery"
                clearable
                hide-details
                icon="search"
                label="Buscar"
                placeholder="Buscar por Nome, RG ou CPF"
              />
            </UiCol>
            <UiCol cols="12" sm="4">
              <UiSelect
                v-model="stationCode"
                clearable
                hide-details
                :items="['Todos', ...IIRGD_STATION_CODES]"
                placeholder="Filtrar por Posto"
              />
            </UiCol>
          </UiRow>
        </div>

        <!-- Barra de Ações em Lote -->
        <div
          v-if="canBatchEdit && selectedDemandIds.length > 0"
          class="d-flex flex-wrap align-center justify-space-between ga-2 px-4 py-2 mx-4 mb-3 rounded-lg border bg-surface-variant"
        >
          <div class="d-flex align-center ga-2">
            <UiIcon class="text-primary" name="check" />
            <span class="text-body-2 font-weight-medium">
              <strong>{{ selectedDemandIds.length }}</strong>
              {{ selectedDemandIds.length === 1 ? 'demanda selecionada' : 'demandas selecionadas' }}
            </span>
          </div>
          <div class="d-flex align-center ga-2">
            <UiButton size="sm" variant="ghost" @click="clearSelection"> Limpar seleção </UiButton>
            <UiButton
              v-if="group === 'errors'"
              color="error"
              prepend-icon="printer"
              size="sm"
              variant="soft"
              @click="isErrorReportModalOpen = true"
            >
              Relatório das Selecionadas
            </UiButton>
            <UiButton
              color="primary"
              prepend-icon="edit"
              size="sm"
              variant="solid"
              @click="openBatchModal"
            >
              Alterar Status em Lote
            </UiButton>
          </div>
        </div>

        <!-- Visualização em Quadro Kanban (aba Pendências) -->
        <IirgdPendenciesBoard
          v-if="isPendenciesGroup && pendenciesViewMode === 'board'"
          :blocked-demands-map="blockedDemandsMap"
          :can-batch-edit="canBatchEdit"
          :can-edit-status="canEditStatus || isIirgdUser"
          :columns="pendencyColumns"
          :has-active-filters="hasActiveFilters"
          :loading="pending"
          :selected-ids="selectedDemandIds"
          @clear-filters="clearFilters"
          @copy-rg="copySingleRg"
          @open-status-modal="openStatusModal"
          @toggle-select="toggleSelectRow"
          @toggle-select-column="toggleSelectColumn"
        />

        <!-- Visualização em Tabela -->
        <UiTable v-else :headers="tableHeaders" :items="tableDemands" :loading="pending">
          <template #empty>
            <UiEmptyState
              compact
              :description="
                hasActiveFilters
                  ? 'Nenhuma demanda corresponde aos filtros selecionados nesta etapa.'
                  : 'Não há demandas registradas nesta etapa no momento.'
              "
              icon="recordsList"
              :title="`Nenhuma demanda em ${titles[group] || 'lista'}`"
            >
              <UiButton
                v-if="hasActiveFilters"
                color="secondary"
                prepend-icon="clear"
                size="xs"
                variant="soft"
                @click="clearFilters"
              >
                Limpar filtros
              </UiButton>
              <UiButton
                v-if="group === 'in-progress'"
                color="primary"
                prepend-icon="add"
                size="xs"
                variant="solid"
                @click="isNewDemandModalOpen = true"
              >
                Nova Demanda
              </UiButton>
            </UiEmptyState>
          </template>

          <template #header-select>
            <div class="d-flex justify-center">
              <UiCheckbox
                :disabled="tableDemands.length === 0"
                hide-details
                :indeterminate="isSomePageSelected"
                :model-value="isAllPageSelected"
                size="sm"
                @update:model-value="toggleSelectAllPage"
              />
            </div>
          </template>

          <template #item-select="{ item }">
            <div class="d-flex justify-center" @click.stop>
              <UiCheckbox
                hide-details
                :model-value="isRowSelected(item.id)"
                size="sm"
                @update:model-value="toggleSelectRow(item.id)"
              />
            </div>
          </template>
          <template #item-station_code="{ item }">
            <UiChip color="blue-grey" label size="sm" variant="soft">
              {{ item.station_code }}
            </UiChip>
          </template>
          <template #item-document_type_id="{ item }">
            {{ item.iirgd_document_types?.name || '-' }}
          </template>
          <template #item-name="{ item }">
            <div class="d-flex align-center gap-2">
              <NuxtLink
                class="text-decoration-none text-primary font-weight-bold"
                :to="APP_ROUTES.iirgd.detail(item.id)"
              >
                {{ formatCitizenName(item.iirgd_citizens?.name) || 'Cidadão não identificado' }}
              </NuxtLink>
              <UiChip v-if="item.priority === 'delay'" color="error" size="xs" variant="solid">
                Atraso
              </UiChip>
              <UiChip
                v-else-if="item.priority === 'alert'"
                color="warning"
                size="xs"
                variant="solid"
              >
                Alerta
              </UiChip>
            </div>
          </template>
          <template #item-rg="{ item }">
            <div v-if="item.iirgd_citizens?.rg" class="d-flex align-center ga-1">
              <span>{{ padAndFormatRg(item.iirgd_citizens.rg, true) }}</span>
              <UiButton
                color="secondary"
                icon="copy"
                size="xs"
                title="Copiar RG"
                variant="ghost"
                @click="copySingleRg(padAndFormatRg(item.iirgd_citizens.rg, true))"
              />
            </div>
            <div v-else-if="item.iirgd_citizens?.other_document" class="d-flex align-center ga-1">
              <span>{{ item.iirgd_citizens.other_document }}</span>
              <UiChip color="orange" label size="xs" variant="soft">Outro Estado</UiChip>
            </div>
            <span v-else>-</span>
          </template>
          <template #item-cpf="{ item }">
            {{ item.iirgd_citizens?.cpf || '-' }}
          </template>
          <template #item-status="{ item }">
            <div class="d-flex align-center ga-1">
              <UiChip
                :color="IIRGD_STATUS_COLORS[item.status as IirgdDemandStatus] || 'grey'"
                size="sm"
                :style="canOpenInlineStatusModal(item) ? 'cursor: pointer' : ''"
                variant="soft"
                @click="canOpenInlineStatusModal(item) ? openStatusModal(item) : undefined"
              >
                {{ IIRGD_STATUS_LABELS[item.status as IirgdDemandStatus] || item.status }}
                <UiIcon v-if="canOpenInlineStatusModal(item)" class="ml-1" name="edit" size="xs" />
              </UiChip>
              <UiChip
                v-if="blockedDemandsMap.get(item.id)?.isBlocked"
                color="warning"
                size="xs"
                title="Aguardando conclusão de demanda anterior deste cidadão"
                variant="soft"
              >
                <UiIcon class="mr-1" name="alert" size="xs" />
                Aguardando anterior
              </UiChip>
            </div>
          </template>
          <template #item-observation="{ item }">
            <span
              v-if="item.observation"
              class="text-body-2 text-truncate d-inline-block"
              style="max-width: 250px"
              :title="item.observation"
            >
              {{ item.observation }}
            </span>
            <span v-else class="text-medium-emphasis">-</span>
          </template>
          <template #item-created_at="{ item }">
            <div class="d-flex flex-column align-end">
              <span class="text-caption text-medium-emphasis">
                {{ new Date(item.created_at).toLocaleString('pt-BR') }}
              </span>
              <span
                v-if="isPendenciesGroup"
                class="text-caption font-weight-medium"
                :class="
                  item.priority === 'delay'
                    ? 'text-error'
                    : item.priority === 'alert'
                      ? 'text-warning'
                      : 'text-medium-emphasis'
                "
              >
                {{ formatOpenDaysLabel(Number(item.openDays ?? 0)) }}
              </span>
            </div>
          </template>
        </UiTable>

        <template v-if="showTablePagination" #actions>
          <UiPagination
            v-model="currentPage"
            class="mt-2"
            :length="displayTotalPages"
            size="sm"
            :total-visible="5"
          />
        </template>
      </UiCard>

      <!-- Chunk RGs -->
      <UiCard
        v-if="group === 'consulted' && consultadosRgsChunks.length"
        class="mt-6"
        variant="outline"
      >
        <template #header>
          <div class="d-flex flex-wrap align-center w-100 ga-2">
            <UiIcon class="text-primary" left name="copy" />
            <span class="font-weight-medium">RGs para Sistema Externo</span>
          </div>
        </template>
        <UiList bg-color="transparent" class="pa-0" size="sm">
          <UiListItem
            v-for="(chunk, index) in consultadosRgsChunks"
            :key="index"
            :title="chunk.text"
          >
            <template #append>
              <UiButton
                color="primary"
                icon="copy"
                size="sm"
                variant="ghost"
                @click="copyChunk(chunk.text)"
              />
              <UiButton
                class="ml-2"
                color="success"
                icon="check"
                size="sm"
                variant="ghost"
                @click="openReleaseModal(chunk.demands)"
              />
            </template>
          </UiListItem>
        </UiList>
      </UiCard>

      <!-- Modais -->
      <IirgdErrorReportModal
        v-if="group === 'errors'"
        v-model="isErrorReportModalOpen"
        :search-query="searchQuery"
        :selected-demands="selectedDemandsPreview"
        :station-filter="stationCode"
        :total-filtered-count="totalItems"
      />

      <IirgdNewDemandModal
        v-if="group === 'in-progress'"
        v-model="isNewDemandModalOpen"
        @created="refresh"
      />

      <IirgdBatchDemandModal
        v-if="group === 'in-progress'"
        v-model="isBatchDemandModalOpen"
        @created="refresh"
      />

      <!-- Modal de Liberação de Lote -->
      <UiModal v-model="releaseModal.isOpen" max-width="600px" title="Liberar Demandas">
        <UiAlert v-if="releaseModal.error" class="mb-4" size="sm" type="error" variant="soft">
          {{ releaseModal.error }}
        </UiAlert>
        <p class="mb-4 text-body-2 text-medium-emphasis">
          As seguintes demandas serão atualizadas para <strong>Liberado</strong>:
        </p>
        <UiTable
          :headers="[
            { text: 'RG', value: 'rg' },
            { text: 'CPF', value: 'cpf' },
            { text: 'Nome', value: 'name' },
          ]"
          :items="releaseModal.demands"
        >
          <template #item-rg="{ item }">{{
            item.iirgd_citizens?.rg ? padAndFormatRg(item.iirgd_citizens.rg, true) : '-'
          }}</template>
          <template #item-name="{ item }">{{
            formatCitizenName(item.iirgd_citizens?.name) || '-'
          }}</template>
        </UiTable>
        <template #actions>
          <UiButton variant="ghost" @click="releaseModal.isOpen = false">Cancelar</UiButton>
          <UiButton
            color="success"
            :loading="releaseModal.isSaving"
            variant="solid"
            @click="confirmRelease"
          >
            Confirmar Liberação
          </UiButton>
        </template>
      </UiModal>

      <!-- Modal de Mudança de Status Inline -->
      <UiModal v-model="statusModal.isOpen" max-width="480px" title="Alterar Status">
        <UiAlert v-if="statusModal.error" class="mb-4" size="sm" type="error" variant="soft">
          {{ statusModal.error }}
        </UiAlert>

        <UiAlert
          v-if="statusModal.demand && blockedDemandsMap.get(statusModal.demand.id)?.isBlocked"
          class="mb-3"
          size="sm"
          type="warning"
          variant="soft"
        >
          Alteração de status bloqueada: este cidadão possui uma solicitação anterior ainda não
          concluída.
        </UiAlert>

        <p class="mb-4 text-body-2 text-medium-emphasis">
          Selecione o novo status para a demanda de
          <strong>{{
            formatCitizenName(statusModal.demand?.iirgd_citizens?.name) || 'Desconhecido'
          }}</strong
          >:
        </p>
        <UiSelect
          v-model="statusModal.newStatus"
          class="mb-3"
          :disabled="
            Boolean(statusModal.demand && blockedDemandsMap.get(statusModal.demand.id)?.isBlocked)
          "
          item-title="title"
          item-value="value"
          :items="inlineStatusOptions"
          label="Novo Status"
        />

        <IirgdOtherPendingObservationField
          v-model="statusModal.observation"
          :hint="
            statusModal.newStatus === 'unknown_error'
              ? 'Descreva o motivo do erro desconhecido.'
              : 'Opcional. Registre observações sobre este status.'
          "
          :is-other-pending="statusModal.newStatus === 'other_pending'"
          label="Observação"
          placeholder="Ex: Motivo do erro ou observações sobre a solicitação..."
          :reset-key="`${statusModal.isOpen}-${statusModal.demand?.id || ''}`"
          :rows="3"
        />
        <template #actions>
          <UiButton variant="ghost" @click="statusModal.isOpen = false">Cancelar</UiButton>
          <UiButton
            color="primary"
            :disabled="
              Boolean(statusModal.demand && blockedDemandsMap.get(statusModal.demand.id)?.isBlocked)
            "
            :loading="statusModal.isSaving"
            variant="solid"
            @click="confirmStatusChange"
          >
            Salvar
          </UiButton>
        </template>
      </UiModal>

      <!-- Modal de Alteração de Status em Lote -->
      <UiModal v-model="batchModal.isOpen" max-width="520px" title="Alterar Status em Lote">
        <UiAlert v-if="batchModal.error" class="mb-4" size="sm" type="error" variant="soft">
          {{ batchModal.error }}
        </UiAlert>

        <p class="mb-3 text-body-2 text-medium-emphasis">
          Você está prestes a atualizar o status de
          <strong>
            {{ selectedDemandIds.length }}
            {{
              selectedDemandIds.length === 1 ? 'demanda selecionada' : 'demandas selecionadas'
            }} </strong
          >.
        </p>

        <!-- Preview de selecionados -->
        <div
          v-if="selectedDemandsPreview.length > 0"
          class="mb-4 pa-3 rounded-lg border bg-surface-variant text-caption"
        >
          <div class="font-weight-medium mb-1">Demandas selecionadas:</div>
          <div class="text-medium-emphasis">
            {{
              selectedDemandsPreview
                .slice(0, 5)
                .map((d) => formatCitizenName(d.iirgd_citizens?.name) || 'Sem nome')
                .join(', ')
            }}
            <span v-if="selectedDemandIds.length > 5">
              e mais {{ selectedDemandIds.length - 5 }} outra(s)...
            </span>
          </div>
        </div>

        <UiSelect
          v-model="batchModal.newStatus"
          class="mb-3"
          item-title="title"
          item-value="value"
          :items="batchStatusOptions"
          label="Novo Status *"
          placeholder="Selecione o novo status"
        />

        <IirgdOtherPendingObservationField
          v-model="batchModal.observation"
          hint="Opcional. Se informada, esta observação será registrada para todas as demandas selecionadas."
          :is-other-pending="batchModal.newStatus === 'other_pending'"
          label="Observação"
          placeholder="Ex: Atualização em lote autorizada pela gestão..."
          :reset-key="batchModal.isOpen"
          :rows="3"
        />

        <template #actions>
          <UiButton
            :disabled="batchModal.isSaving"
            variant="ghost"
            @click="batchModal.isOpen = false"
          >
            Cancelar
          </UiButton>
          <UiButton
            color="primary"
            :disabled="!batchModal.newStatus"
            :loading="batchModal.isSaving"
            variant="solid"
            @click="confirmBatchStatusChange"
          >
            Confirmar Alteração
          </UiButton>
        </template>
      </UiModal>
    </UiContainer>
  </div>
</template>
