<script setup lang="ts">
  import DemandDocumentsTab from '~/components/demands/DemandDocumentsTab.vue'
  import DemandPlanningTab from '~/components/demands/DemandPlanningTab.vue'
  import DemandItemsTab from '~/components/demands/DemandItemsTab.vue'
  import DemandSuppliersTab from '~/components/demands/DemandSuppliersTab.vue'
  import DemandAddProductModal from '~/components/demands/DemandAddProductModal.vue'
  import DemandEditPlanningModal from '~/components/demands/DemandEditPlanningModal.vue'
  import DemandEditBiddingDocsModal from '~/components/demands/DemandEditBiddingDocsModal.vue'
  import DemandReplaceEstablishmentModal from '~/components/demands/DemandReplaceEstablishmentModal.vue'
  import DemandSupplierSnapshotModal from '~/components/demands/DemandSupplierSnapshotModal.vue'
  import CreateContractingNoticeModal from '~/components/contracting-notices/CreateContractingNoticeModal.vue'
  import CreateEtpModal from '~/components/etps/CreateEtpModal.vue'
  import CreateTrModal from '~/components/trs/CreateTrModal.vue'
  import { useContractingNotices } from '~/composables/useContractingNotices'
  import { useEtps } from '~/composables/useEtps'
  import { useTrs } from '~/composables/useTrs'
  import { useZodForm } from '~/composables/useZodForm'
  import { demandResponsibleSchema } from '~/schemas/forms/demand'
  import { demandItemFormSchema } from '~/schemas/forms/demand-item'
  import {
    formatCurrency,
    formatDemandModality,
    splitDateTime,
    combineDateTime,
    validateOfferOpeningRules,
  } from '~/utils/formatters'
  import { checkDemandClassExceedsAnnualCeiling } from '~/utils/demandModality'
  import { findSameRootSuppliers, formatCnpjRoot, getCnpjRoot } from '~/utils/cnpj'
  import type { DemandProductRow } from '~/composables/useDemandProducts'
  import DemandItemExecutionStatusModal from '~/components/demands/DemandItemExecutionStatusModal.vue'
  import DemandItemsBatchExecutionStatusModal from '~/components/demands/DemandItemsBatchExecutionStatusModal.vue'
  import DemandDisputeReportModal from '~/components/demands/DemandDisputeReportModal.vue'
  import DemandCommitmentsReportModal from '~/components/demands/DemandCommitmentsReportModal.vue'
  import DemandCommitmentExtractsModal from '~/components/demands/DemandCommitmentExtractsModal.vue'
  import DemandTechnicalCapacityModal from '~/components/demands/DemandTechnicalCapacityModal.vue'
  import SupplierCommitmentsBatchModal from '~/components/demands/SupplierCommitmentsBatchModal.vue'
  import DemandConvocationEmailModal from '~/components/demands/DemandConvocationEmailModal.vue'
  import DemandTermsOfReferenceTableModal from '~/components/demands/DemandTermsOfReferenceTableModal.vue'
  import DemandBidIntervalsTableModal from '~/components/demands/DemandBidIntervalsTableModal.vue'
  import DemandClassBalanceTableModal from '~/components/demands/DemandClassBalanceTableModal.vue'
  import DemandTablesHubModal from '~/components/demands/DemandTablesHubModal.vue'
  import {
    areAllBidIntervalsConfigured,
    getPendingBidIntervalItems,
  } from '~/utils/demandBidIntervalsTable'
  import { downloadDemandFolderBatch } from '~/utils/demandFolderBatch'
  import { downloadDemandCatalogCsv } from '~/utils/demandCatalogCsv'
  import { downloadDemandFinancialDocsCsv } from '~/utils/demandFinancialDocsCsv'
  import { resolveDemandBudgetCodes } from '~/constants/demand-budget'
  import { useRowSelection } from '~/composables/useRowSelection'
  import {
    type DemandTab,
    getDemandDefaultTab,
    isValidDemandTab,
    resolveInitialDemandTab,
  } from '~/utils/demandTabs'
  import { useDemandReports, type DemandWithClassProductsRow } from '~/composables/useDemandReports'
  import type { CommitmentRow } from '~/composables/useCommitments'
  import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'
  definePageMeta({ middleware: ['uge'] })
  const route = useRoute()
  const router = useRouter()
  const toast = useToast()
  const { logAction } = useLogger()
  const { profile, fetchAllProfiles } = useProfile()
  const { isAdmin, canEditDemand } = usePermissions()
  const { fetchCommitmentsByDemand } = useCommitments()

  const { updateDemandItemWithDependencies } = useDemandProducts()

  const { fetchAllActiveProducts } = useProducts()
  const { fetchAllActiveProductClasses } = useProductClasses()
  const { fetchAllActiveExpenseNatures } = useExpenseNatures()
  const { fetchUnits, resolveOrCreateUnit } = useMeasurementUnits()
  const { fetchAllActiveSuppliers } = useSuppliers()
  const { getBecProductUrl, fetchProductClassAnnualCeilings, getCeilingForYear } =
    useSystemSettings()
  const { fetchDemandsForClassSpending, resolveDemandYear } = useDemandReports()

  const demandId = route.params.id as string

  const {
    demand,
    demandPending,
    refreshDemand,
    updateDemand,
    isPlanningIncomplete,
    isReadyForCompletion,
    responsibles,
    refreshResponsibles: _refreshResponsibles,
    isAddingResponsible,
    addResponsible,
    removeResponsible,
    items,
    itemsPending,
    itemsError,
    refreshItems,
    isReordering,
    moveItemUp,
    moveItemDown,
    removeItem,
    winningSuppliersSummary,
  } = useDemandDetail(demandId)

  const canWorkOnDemand = computed(() => canEditDemand(demand.value, responsibles.value))

  const { fetchEtpByDemandId } = useEtps()
  const { data: demandEtp, refresh: refreshDemandEtp } = useAsyncData(
    () => `demand-etp-${demandId}`,
    () => fetchEtpByDemandId(demandId),
  )
  const isCreateEtpModalOpen = ref(false)
  const handleEtpCreated = async () => {
    await refreshDemandEtp()
  }

  const { fetchTrByDemandId } = useTrs()
  const { data: demandTr, refresh: refreshDemandTr } = useAsyncData(
    () => `demand-tr-${demandId}`,
    () => fetchTrByDemandId(demandId),
  )
  const isCreateTrModalOpen = ref(false)
  const handleTrCreated = async () => {
    await refreshDemandTr()
  }

  const { fetchContractingNoticeByDemandId } = useContractingNotices()
  const { data: demandContractingNotice, refresh: refreshDemandContractingNotice } = useAsyncData(
    () => `demand-contracting-notice-${demandId}`,
    () => fetchContractingNoticeByDemandId(demandId),
  )
  const isCreateContractingNoticeModalOpen = ref(false)
  const handleContractingNoticeCreated = async () => {
    await refreshDemandContractingNotice()
  }

  const filledDocumentsCount = computed(() => {
    let count = 0
    if (demand.value?.dfd_number) count += 1
    if (demand.value?.reserve_note_number) count += 1
    if (demandEtp.value) count += 1
    if (demandTr.value) count += 1
    if (demand.value?.modality !== 'bidding' && demandContractingNotice.value) count += 1
    if (demand.value?.risk_matrix_number) count += 1
    return count
  })

  const resolvedBudgetCodes = computed(() => resolveDemandBudgetCodes(demand.value))

  // Modal de Edição Rápida de Planejamento (extraído para DemandEditPlanningModal.vue)
  const isEditPlanningModalOpen = ref(false)

  const openEditPlanning = () => {
    ensureSpendingData()
    if (demand.value) {
      isEditPlanningModalOpen.value = true
    }
  }

  // Modal de Edição de Documentos da Licitação (extraído para DemandEditBiddingDocsModal.vue)
  const isEditBiddingDocsModalOpen = ref(false)

  const openEditBiddingDocs = () => {
    if (!demand.value) return
    isEditBiddingDocsModalOpen.value = true
  }

  // Modal de Edição dos Dados do Aviso de Contratação e Disputa
  const editBiddingNoticeModal = useModal({
    bidding_notice_number: '',
    dispute_number: '',
    dispute_date: '',
    offer_opening_date: '',
    offer_opening_time: '',
  })

  const openEditBiddingNoticeModal = () => {
    if (!demand.value) return
    const { date, time } = splitDateTime(demand.value.offer_opening_date)
    editBiddingNoticeModal.open({
      bidding_notice_number: demand.value.bidding_notice_number || '',
      dispute_number: demand.value.dispute_number || '',
      dispute_date: demand.value.dispute_date
        ? String(demand.value.dispute_date).split('T')[0]
        : '',
      offer_opening_date: date,
      offer_opening_time: time,
    })
  }

  const saveBiddingNoticeData = async () => {
    editBiddingNoticeModal.startSaving()
    editBiddingNoticeModal.error.value = ''
    try {
      const p = editBiddingNoticeModal.payload.value
      let offerOpening: string | null = null

      if (p.offer_opening_date || p.offer_opening_time) {
        const offerDate = p.offer_opening_date?.trim()
        const offerTime = p.offer_opening_time?.trim()
        if (!offerDate || !offerTime) {
          throw new Error('Informe tanto a data quanto a hora de abertura de ofertas.')
        }
        const dateError = validateOfferOpeningRules(
          offerDate,
          offerTime,
          p.dispute_date,
          undefined,
          Boolean(demand.value?.is_historical),
        )
        if (dateError) {
          throw new Error(dateError)
        }
        offerOpening = combineDateTime(offerDate, offerTime)
      }

      if (demand.value?.status === 'dispute') {
        if (!p.bidding_notice_number?.trim()) {
          throw new Error('O número do aviso de contratação é obrigatório na fase de disputa.')
        }
        if (!p.dispute_number?.trim()) {
          throw new Error('O número da disputa é obrigatório na fase de disputa.')
        }
        if (!p.dispute_date) {
          throw new Error('A data da disputa é obrigatória na fase de disputa.')
        }
        if (!offerOpening) {
          throw new Error(
            'A data e hora de abertura de ofertas são obrigatórias na fase de disputa.',
          )
        }
      }

      await updateDemand({
        bidding_notice_number: p.bidding_notice_number?.trim() || null,
        dispute_number: p.dispute_number?.trim() || null,
        dispute_date: p.dispute_date || null,
        offer_opening_date: offerOpening,
      })
      await refreshDemand()
      editBiddingNoticeModal.close()
    } catch (err: unknown) {
      editBiddingNoticeModal.error.value = err instanceof Error ? err.message : String(err)
    } finally {
      editBiddingNoticeModal.stopSaving()
    }
  }

  useHead({
    title: computed(() => (demand.value ? `Demanda: ${demand.value.name}` : 'Detalhes da Demanda')),
  })

  // Fetch all active products for the autocomplete
  const { data: allProducts, refresh: refreshProducts } = useAsyncData(
    'all-active-products',
    async () => {
      return await fetchAllActiveProducts()
    },
  )

  const { data: expenseNatures } = useAsyncData('active-expense-natures', async () => {
    return await fetchAllActiveExpenseNatures()
  })

  const { data: productClasses } = useAsyncData('active-product-classes', async () => {
    return await fetchAllActiveProductClasses()
  })

  const { data: allActiveSuppliers } = useAsyncData('all-active-suppliers-demand', async () => {
    return await fetchAllActiveSuppliers()
  })

  // Modal Adicionar Produto (extraído para DemandAddProductModal.vue)
  const isModalOpen = ref(false)

  // Add Responsible Modal State
  const isResponsibleModalOpen = ref(false)
  const responsibleError = ref('')

  const {
    errors: respErrors,
    defineField: respDefine,
    resetForm: respReset,
    handleSubmit: respSubmit,
  } = useZodForm(demandResponsibleSchema, {
    user_id: '',
  })
  const [responsibleUserId, respUserIdProps] = respDefine('user_id')

  const handleAddResponsible = respSubmit(async (values) => {
    responsibleError.value = ''
    const success = await addResponsible(values.user_id)
    if (success) {
      isResponsibleModalOpen.value = false
    } else {
      responsibleError.value = 'Falha ao adicionar responsável.'
    }
  })

  const openResponsibleModal = () => {
    respReset()
    responsibleError.value = ''
    isResponsibleModalOpen.value = true
  }

  const { data: allProfiles } = useAsyncData('all-profiles', async () => {
    return await fetchAllProfiles()
  })

  const availableProfiles = computed(() => {
    if (!allProfiles.value) return []
    const responsibleIds = responsibles.value?.map((r) => r.user_id) || []
    return allProfiles.value.filter((p) => !responsibleIds.includes(p.id))
  })

  // We need all measurement units for editing/adding items
  const { data: allMeasurementUnits, refresh: refreshAllMeasurementUnits } = useAsyncData(
    'all-measurement-units',
    async () => {
      return await fetchUnits()
    },
  )

  // --- CONTROLE DE SALDO POR CLASSE NO CADASTRO DE PRODUTO ---
  const ceilingsMap = ref<Record<string, number>>({})
  const allDemandsForSpending = ref<DemandWithClassProductsRow[]>([])
  const isSpendingDataLoading = ref(false)
  const isSpendingDataLoaded = ref(false)

  const ensureSpendingData = async () => {
    if (isSpendingDataLoaded.value || isSpendingDataLoading.value) return
    isSpendingDataLoading.value = true
    try {
      const [ceilings, demandsList] = await Promise.all([
        fetchProductClassAnnualCeilings(),
        fetchDemandsForClassSpending(),
      ])
      if (ceilings) ceilingsMap.value = ceilings
      if (demandsList) allDemandsForSpending.value = demandsList
      isSpendingDataLoaded.value = true
    } catch (err) {
      console.error('Erro ao carregar dados de gastos por classe:', err)
    } finally {
      isSpendingDataLoading.value = false
    }
  }

  const demandYear = computed<number>(() => {
    if (!demand.value) return new Date().getFullYear()
    return resolveDemandYear(demand.value)
  })

  const demandClassCeilingCheck = computed(() => {
    const ceilingInfo =
      typeof getCeilingForYear === 'function'
        ? getCeilingForYear(ceilingsMap.value, demandYear.value)
        : { amount: 65492.11, isConfigured: true }
    return checkDemandClassExceedsAnnualCeiling(items.value || [], ceilingInfo.amount)
  })

  const syncDemandModalityWithClassCeiling = async () => {
    await ensureSpendingData()
    const check = demandClassCeilingCheck.value
    if (check.isExceeded && demand.value && demand.value.modality !== 'bidding') {
      await updateDemand({ modality: 'bidding' })
      await refreshDemand()
      const classSummary = check.exceedingClasses
        .map((c) => `${c.label} (${formatCurrency(c.totalAmount)})`)
        .join(', ')
      toast.warning(
        `A soma dos itens da classe ${classSummary} ultrapassou o teto anual (${formatCurrency(check.ceilingAmount)}). A modalidade da demanda foi alterada automaticamente para Pregão.`,
      )
    }
  }

  watch(
    () => isModalOpen.value,
    (open) => {
      if (open) {
        ensureSpendingData()
      }
    },
  )

  const openAddModal = () => {
    ensureSpendingData()
    isModalOpen.value = true
  }

  const handleDemandProductAdded = async () => {
    await refreshAllMeasurementUnits()
    await refreshProducts()
    await refreshItems()
    await syncDemandModalityWithClassCeiling()
  }

  const isEditItemModalOpen = ref(false)
  const editItemSaving = ref(false)
  const editItemError = ref('')

  const {
    errors: eiErrors,
    defineField: eiDefine,
    resetForm: eiReset,
    handleSubmit: eiSubmit,
  } = useZodForm(demandItemFormSchema, {
    productId: '',
    quantity: 1,
    reference_price: null,
    bid_interval: undefined,
    bid_interval_type: undefined,
    searchUnitText: '',
    aliasId: null,
  })

  const [_eiProductId] = eiDefine('productId')
  const [eiQuantity, eiQuantityProps] = eiDefine('quantity')
  const [eiReferencePrice, eiReferencePriceProps] = eiDefine('reference_price')
  const [eiBidInterval, eiBidIntervalProps] = eiDefine('bid_interval')
  const [eiBidIntervalType, eiBidIntervalTypeProps] = eiDefine('bid_interval_type')
  const [eiSearchUnitText, eiSearchUnitTextProps] = eiDefine('searchUnitText')
  const [eiAliasId, eiAliasIdProps] = eiDefine('aliasId')

  const editItemFormMeta = ref({
    id: '',
    productName: '',
  })

  const editItemAvailableUnits = computed(() => {
    return (
      allMeasurementUnits.value?.map((u) => ({
        ...u,
        displayName: u.legacy_alias ? `${u.name} (Legado: ${u.legacy_alias})` : u.name,
      })) || []
    )
  })

  const editItemAvailableAliases = computed(() => {
    if (!eiSearchUnitText.value) return []
    const query = eiSearchUnitText.value.trim().toLowerCase()
    const unit = allMeasurementUnits.value?.find(
      (u) => u.name.trim().toLowerCase() === query || u.id === eiSearchUnitText.value,
    )
    return unit?.measurement_unit_aliases || []
  })

  const openEditItemModal = (item: {
    id: string
    quantity: number | string
    reference_price?: number | string | null
    bid_interval?: number | string | null
    bid_interval_type?: 'percentage' | 'monetary' | null
    product_id?: string
    product?: { id?: string; name: string }
    unit_id?: string | null
    alias_id?: string | null
    measurement_units?: { id?: string; name?: string } | null
    measurement_unit_aliases?: { id?: string; code?: number; name?: string } | null
  }) => {
    eiReset({
      values: {
        productId: item.product_id || item.product?.id || '',
        quantity: Number(item.quantity),
        reference_price: item.reference_price != null ? Number(item.reference_price) : null,
        bid_interval: item.bid_interval != null ? Number(item.bid_interval) : undefined,
        bid_interval_type: item.bid_interval_type ?? undefined,
        searchUnitText:
          item.measurement_units?.name ||
          (item.unit_id
            ? allMeasurementUnits.value?.find((u) => u.id === item.unit_id)?.name || ''
            : ''),
        aliasId: item.alias_id || null,
      },
    })
    editItemFormMeta.value = {
      id: item.id,
      productName: item.product?.name || 'Produto',
    }
    editItemError.value = ''
    isEditItemModalOpen.value = true
  }

  const saveEditItem = eiSubmit(async (values) => {
    editItemSaving.value = true
    editItemError.value = ''
    try {
      await updateDemandItemWithDependencies({
        itemId: editItemFormMeta.value.id,
        demandId: demandId,
        productId: values.productId,
        quantity: values.quantity,
        referencePrice: values.reference_price,
        bidInterval: values.bid_interval ?? null,
        bidIntervalType: values.bid_interval_type ?? null,
        finalUnitId: await resolveOrCreateUnit(values.searchUnitText),
        finalAliasId: values.aliasId || null,
      })

      await refreshAllMeasurementUnits()
      await refreshItems()
      await syncDemandModalityWithClassCeiling()
      isEditItemModalOpen.value = false
    } catch (err: unknown) {
      editItemError.value = err instanceof Error ? err.message : String(err)
    } finally {
      editItemSaving.value = false
    }
  })
  const {
    statusList,
    getNextStatus,
    getPreviousStatus,
    revertModal,
    openRevertModal,
    confirmRevertStatus,
    isReturnRequesting,
    requestReturn,
    advanceModal,
    targetStatus,
    openAdvanceModal,
    confirmAdvanceStatus,
  } = useDemandWorkflow(demandId, demand, items, refreshItems)

  const disputeSummary = computed(() => {
    if (!items.value) return { winnersCount: 0, failedCount: 0, desertedCount: 0, total: 0 }
    let winnersCount = 0
    let failedCount = 0
    let desertedCount = 0

    for (const item of items.value) {
      const res = getItemDisputeResult(item)
      if (res.outcome === 'winner') winnersCount++
      else if (res.outcome === 'failed') failedCount++
      else if (res.outcome === 'deserted') desertedCount++
    }

    return {
      winnersCount,
      failedCount,
      desertedCount,
      total: items.value.length,
    }
  })

  // --- RELATÓRIO DE HOMOLOGAÇÃO DA DISPUTA ---
  const isReportModalOpen = ref(false)

  // --- COLUNAS DA TABELA DE PRODUTOS ---
  const isExecutionPhase = computed(() => {
    return demand.value?.status === 'homologation' || demand.value?.status === 'completed'
  })

  const demandProductHeaders = computed(() => {
    const isQuotation = demand.value?.status === 'quotation'
    const isPreDispute = demand.value?.status === 'planning' || demand.value?.status === 'quotation'

    const baseHeaders = []

    if (isExecutionPhase.value && canWorkOnDemand.value) {
      baseHeaders.push({
        text: '',
        value: 'select',
        align: 'center' as const,
        width: 48,
        sortable: false,
      })
    }

    baseHeaders.push(
      {
        text: '#',
        value: 'order',
        align: 'center' as const,
        sortable: false,
        width: isQuotation && canWorkOnDemand.value ? 88 : 50,
      },
      { text: 'Produto', value: 'product' },
      { text: 'BEC', value: 'cat_bec', align: 'center' as const, width: 110 },
      { text: 'Unidade / Apresentação', value: 'units', width: 220 },
      { text: 'Qtd.', value: 'quantity', align: 'center' as const, width: 70 },
      {
        text: 'Referência',
        value: 'reference_values',
        align: 'right' as const,
        width: 140,
      },
    )

    if (!isPreDispute) {
      baseHeaders.push({
        text: 'Disputa / Vencedor',
        value: 'dispute_result',
        align: 'right' as const,
        width: 220,
      })
    }

    if (isExecutionPhase.value) {
      baseHeaders.push({
        text: 'Execução',
        value: 'execution_status',
        align: 'center' as const,
        width: 170,
      })
    }

    if (isQuotation && canWorkOnDemand.value) {
      baseHeaders.push({
        text: 'Ações',
        value: 'actions',
        align: 'right' as const,
        width: 80,
      })
    }

    return baseHeaders
  })

  // --- FILTRO POR FORNECEDOR VENCEDOR (ABA DE ITENS) ---
  const selectedWinningSupplierId = ref<string | null>(null)

  const winningSupplierFilterOptions = computed(() => {
    return [
      { title: 'Todos os vencedores', value: null },
      ...winningSuppliersSummary.value.map((s) => ({
        title: `${s.company_name} (${s.wonCount} ${s.wonCount === 1 ? 'item' : 'itens'})`,
        value: s.id,
      })),
    ]
  })

  const filteredDemandItems = computed(() => {
    if (!items.value) return []
    if (!selectedWinningSupplierId.value) return items.value

    return items.value.filter((item) => {
      const res = getItemDisputeResult(item)
      return (
        res.outcome === 'winner' && res.winningBid?.supplier_id === selectedWinningSupplierId.value
      )
    })
  })

  const getItemOriginalIndex = (itemId: string): number => {
    if (!items.value) return 0
    const idx = items.value.findIndex((it) => it.id === itemId)
    return idx >= 0 ? idx + 1 : 0
  }

  // --- SELEÇÃO EM LOTE DE ITENS PARA EXECUÇÃO ---
  const eligibleExecutionItems = computed(() => {
    return (filteredDemandItems.value || []).filter(
      (it) => getItemDisputeResult(it).outcome === 'winner',
    )
  })

  const {
    selectedIds: selectedItemIds,
    selectedIdSet: selectedItemIdSet,
    isAllPageSelected,
    isSomePageSelected,
    isRowSelected,
    toggleSelectRow,
    toggleSelectAllPage,
    clearSelection,
  } = useRowSelection<DemandProductRow>(eligibleExecutionItems, (item) => item.id)

  const selectedItemsForBatch = computed(() => {
    if (!items.value || selectedItemIds.value.length === 0) return []
    return items.value.filter((i) => selectedItemIdSet.value.has(i.id))
  })

  const isBatchExecutionModalOpen = ref(false)
  const openBatchExecutionModal = () => {
    if (selectedItemIds.value.length === 0) return
    isBatchExecutionModalOpen.value = true
  }

  const handleBatchExecutionSaved = async () => {
    clearSelection()
    demandCommitmentsList.value = []
    await refreshItems()
  }

  // --- MODAL DE STATUS DE EXECUÇÃO DO ITEM ---
  const isExecutionStatusModalOpen = ref(false)
  const selectedItemForExecutionStatus = ref<DemandProductRow | null>(null)

  const openExecutionStatusModal = (item: DemandProductRow) => {
    selectedItemForExecutionStatus.value = item
    isExecutionStatusModalOpen.value = true
  }

  const handleExecutionStatusSaved = async () => {
    demandCommitmentsList.value = []
    await refreshItems()
  }

  // --- MODAL DE GERENCIAMENTO EM LOTE DE EMPENHOS POR FORNECEDOR & NATUREZA ---
  const isCommitmentsBatchModalOpen = ref(false)
  const selectedSupplierForCommitments = ref<WinningSupplierSummaryItem | null>(null)

  const openCommitmentsBatchModal = (supplier: WinningSupplierSummaryItem) => {
    selectedSupplierForCommitments.value = supplier
    isCommitmentsBatchModalOpen.value = true
  }

  const handleCommitmentsBatchSaved = async () => {
    demandCommitmentsList.value = []
    await refreshItems()
  }

  // --- MODAL DE E-MAIL DE CONVOCAÇÃO DO FORNECEDOR ---
  const isConvocationEmailModalOpen = ref(false)
  const selectedSupplierForConvocationEmail = ref<WinningSupplierSummaryItem | null>(null)

  const openConvocationEmailModal = (supplier: WinningSupplierSummaryItem) => {
    selectedSupplierForConvocationEmail.value = supplier
    isConvocationEmailModalOpen.value = true
  }

  // --- DETECÇÃO E SUBSTITUIÇÃO DE ESTABELECIMENTO (MATRIZ / FILIAL - MESMA FAIXA DE CNPJ) ---
  const getRelatedEstablishments = (supplier: { id: string; cnpj: string }) => {
    if (!allActiveSuppliers.value || !supplier.cnpj) return []
    return findSameRootSuppliers(supplier.cnpj, allActiveSuppliers.value, supplier.id)
  }

  const demandSameRootDivergences = computed(() => {
    const groups = new Map<string, WinningSupplierSummaryItem[]>()
    for (const s of winningSuppliersSummary.value) {
      const root = getCnpjRoot(s.cnpj)
      if (!root) continue
      const existing = groups.get(root) || []
      existing.push(s)
      groups.set(root, existing)
    }
    return Array.from(groups.entries())
      .filter(([, list]) => list.length > 1)
      .map(([root, suppliers]) => ({
        root,
        formattedRoot: formatCnpjRoot(root),
        suppliers,
      }))
  })

  // Modal de Substituição de Estabelecimento (extraído para DemandReplaceEstablishmentModal.vue)
  const isReplaceEstablishmentModalOpen = ref(false)
  const selectedSupplierForReplacement = ref<WinningSupplierSummaryItem | null>(null)
  const relatedEstablishmentsForReplacement = computed(() => {
    if (!selectedSupplierForReplacement.value) return []
    return getRelatedEstablishments(selectedSupplierForReplacement.value)
  })

  const openReplaceEstablishmentModal = (supplier: WinningSupplierSummaryItem) => {
    selectedSupplierForReplacement.value = supplier
    isReplaceEstablishmentModalOpen.value = true
  }

  // Modal de Ajuste da Razão Social do Fornecedor (extraído para DemandSupplierSnapshotModal.vue)
  const isEditSupplierSnapshotModalOpen = ref(false)
  const selectedSupplierForSnapshot = ref<WinningSupplierSummaryItem | null>(null)

  const openEditSupplierSnapshotModal = (supplier: WinningSupplierSummaryItem) => {
    selectedSupplierForSnapshot.value = supplier
    isEditSupplierSnapshotModalOpen.value = true
  }

  const handleGenerateReport = () => {
    isReportModalOpen.value = true
  }

  const handleGenerateInfoTable = () => {
    toast.info('Geração de tabela para informação em desenvolvimento.')
  }

  const isTablesHubModalOpen = ref(false)
  const handleOpenTablesHub = () => {
    isTablesHubModalOpen.value = true
    logAction(
      'OPEN_TABLES_HUB',
      `Abriu a Central de Tabelas e Modelos na demanda "${demand.value?.name || demandId}"`,
    )
  }

  const isTermsTableModalOpen = ref(false)
  const handleGenerateTermsTable = () => {
    isTermsTableModalOpen.value = true
  }

  const isBidIntervalsTableModalOpen = ref(false)
  const canGenerateBidIntervalsTable = computed(() => {
    return areAllBidIntervalsConfigured(items.value || [])
  })
  const pendingBidIntervalsCount = computed(() => {
    return getPendingBidIntervalItems(items.value || []).length
  })
  const handleGenerateBidIntervalsTable = () => {
    if (!canGenerateBidIntervalsTable.value) {
      if (!items.value || items.value.length === 0) {
        toast.warning('A demanda não possui itens cadastrados.')
        return
      }
      toast.warning(
        `Informe o intervalo de lances de todos os itens antes de gerar a tabela. Há ${pendingBidIntervalsCount.value} item(ns) pendente(s).`,
      )
      return
    }
    isBidIntervalsTableModalOpen.value = true
    logAction(
      'GENERATE_BID_INTERVALS_TABLE',
      `Abriu a tabela de intervalos entre lances na demanda "${demand.value?.name || demandId}"`,
    )
  }

  const isClassBalanceTableModalOpen = ref(false)
  const handleGenerateClassBalanceTable = () => {
    isClassBalanceTableModalOpen.value = true
    logAction(
      'GENERATE_CLASS_BALANCE_TABLE',
      `Abriu a tabela de saldo por classe de materiais na demanda "${demand.value?.name || demandId}"`,
    )
  }

  const isGeneratingFolderBatch = ref(false)
  const handleDownloadFolderBatch = async () => {
    if (!demand.value) return
    isGeneratingFolderBatch.value = true
    try {
      const { fetchDemandBatchSubfolders } = useSystemSettings()
      const subfolders = await fetchDemandBatchSubfolders()
      downloadDemandFolderBatch({
        demand: demand.value,
        subfolders,
      })
      await logAction(
        'GENERATE_FOLDER_BATCH_SCRIPT',
        `Script batch de criação de pastas gerado para a demanda "${demand.value.name}" (${demand.value.internal_process_number || 'Sem processo interno'})`,
        profile.value?.id,
      )
      toast.success('Arquivo batch (.bat) gerado com sucesso!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao gerar arquivo batch de pastas.')
    } finally {
      isGeneratingFolderBatch.value = false
    }
  }

  const handleExportCatalogCsv = async () => {
    const list = items.value || []
    if (list.length === 0) {
      toast.warning('A demanda não possui itens para exportação.')
      return
    }

    try {
      downloadDemandCatalogCsv({
        demand: demand.value || {},
        items: list,
      })
      await logAction(
        'EXPORT_DEMAND_CATALOG_CSV',
        `Exportou catálogo CSV (${list.length} itens) da demanda "${demand.value?.name || demandId}"`,
        profile.value?.id,
      )
      toast.success('Catálogo CSV exportado com sucesso!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao exportar catálogo CSV.')
    }
  }

  const isExportingFinancialDocs = ref(false)

  const handleExportFinancialDocsCsv = async () => {
    if (isExportingFinancialDocs.value) return
    isExportingFinancialDocs.value = true

    try {
      const demandCommitments = await fetchCommitmentsByDemand(demandId)
      const baseDemand = demand.value || {}
      const downloaded = downloadDemandFinancialDocsCsv({
        demand: baseDemand,
        commitments: demandCommitments,
      })

      if (!downloaded) {
        toast.info(
          'Nenhum documento financeiro (NE, NL, PD, OB) encontrado nesta demanda para exportação.',
        )
        return
      }

      const processNumber =
        baseDemand.internal_process_number ||
        baseDemand.process_number ||
        baseDemand.name ||
        demandId
      await logAction(
        'EXPORT_DEMAND_FINANCIAL_DOCS_CSV',
        `Exportou lista CSV de documentos SIAFEM (NE, NL, PD, OB) da demanda "${baseDemand.name || demandId}" (${processNumber})`,
        profile.value?.id,
      )
      toast.success('Lista de documentos SIAFEM baixada com sucesso!')
    } catch (err: unknown) {
      console.error('Erro ao exportar documentos SIAFEM:', err)
      toast.error(
        err instanceof Error ? err.message : 'Erro ao exportar documentos financeiros da demanda.',
      )
    } finally {
      isExportingFinancialDocs.value = false
    }
  }

  // --- RELATÓRIO DE EXECUÇÃO DOS EMPENHOS ---
  const isCommitmentsReportModalOpen = ref(false)
  const demandCommitmentsList = ref<CommitmentRow[]>([])
  const isLoadingCommitmentsReport = ref(false)

  const handleOpenCommitmentsReportModal = async () => {
    if (isLoadingCommitmentsReport.value) return
    isLoadingCommitmentsReport.value = true
    try {
      demandCommitmentsList.value = await fetchCommitmentsByDemand(demandId)
      isCommitmentsReportModalOpen.value = true
    } catch (err: unknown) {
      console.error('Erro ao carregar empenhos da demanda:', err)
      toast.error('Erro ao carregar dados dos empenhos para o relatório.')
    } finally {
      isLoadingCommitmentsReport.value = false
    }
  }

  // --- RELATÓRIO DE EXTRATOS DO EMPENHO (ATIVOS) ---
  const isCommitmentExtractsModalOpen = ref(false)
  const isLoadingCommitmentExtracts = ref(false)

  const handleOpenCommitmentExtractsModal = async () => {
    if (isLoadingCommitmentExtracts.value) return
    isLoadingCommitmentExtracts.value = true
    try {
      if (demandCommitmentsList.value.length === 0) {
        demandCommitmentsList.value = await fetchCommitmentsByDemand(demandId)
      }
      isCommitmentExtractsModalOpen.value = true
      logAction(
        'GENERATE_DEMAND_COMMITMENT_EXTRACTS_REPORT',
        `Aberto relatório de extratos de empenho da demanda "${demand.value?.name || demandId}"`,
      )
    } catch (err: unknown) {
      console.error('Erro ao carregar empenhos para extratos:', err)
      toast.error('Erro ao carregar dados dos empenhos para os extratos.')
    } finally {
      isLoadingCommitmentExtracts.value = false
    }
  }

  // --- ATESTADO DE CAPACIDADE TÉCNICA POR FORNECEDOR ---
  const isTechnicalCapacityModalOpen = ref(false)
  const selectedSupplierForTechnicalCapacity = ref<WinningSupplierSummaryItem | null>(null)

  const handleOpenTechnicalCapacityModal = (supplier?: WinningSupplierSummaryItem | null) => {
    selectedSupplierForTechnicalCapacity.value = supplier || null
    isTechnicalCapacityModalOpen.value = true
    logAction(
      'GENERATE_TECHNICAL_CAPACITY_CERTIFICATE',
      `Aberto atestado de capacidade técnica para o fornecedor "${supplier?.company_name || 'Geral'}" na demanda "${demand.value?.name || demandId}"`,
    )
  }

  // --- NAVEGAÇÃO POR ABAS E RESUMO FINANCEIRO ---
  const initialQueryTab = route.query.tab
  const userSelectedTab = ref(isValidDemandTab(initialQueryTab))
  const activeTab = ref<DemandTab>(resolveInitialDemandTab(initialQueryTab, demand.value?.status))

  watch(
    () => demand.value?.status,
    (status) => {
      if (!userSelectedTab.value && !isValidDemandTab(route.query.tab)) {
        activeTab.value = getDemandDefaultTab(status)
      }
    },
    { immediate: true },
  )

  watch(activeTab, (newTab) => {
    userSelectedTab.value = true
    if (route.query.tab !== newTab) {
      router.replace({
        query: {
          ...route.query,
          tab: newTab,
        },
      })
    }
  })

  watch(
    () => route.query.tab,
    (queryTab) => {
      if (isValidDemandTab(queryTab) && queryTab !== activeTab.value) {
        userSelectedTab.value = true
        activeTab.value = queryTab
      }
    },
  )

  const totalEstimatedAmount = computed(() => {
    if (!items.value) return 0
    return items.value.reduce((acc, item) => {
      const price = Number(item.reference_price) || 0
      const qty = Number(item.quantity) || 0
      return acc + price * qty
    }, 0)
  })

  const totalHomologatedAmount = computed(() => {
    return winningSuppliersSummary.value.reduce((acc, s) => acc + s.totalAmountWon, 0)
  })

  const totalHomologatedEstimatedAmount = computed(() => {
    if (!items.value) return 0
    return items.value.reduce((acc, item) => {
      const dispute = getItemDisputeResult(item)
      if (dispute.outcome !== 'winner') return acc
      const price = Number(item.reference_price) || 0
      const qty = Number(item.quantity) || 0
      return acc + price * qty
    }, 0)
  })

  const totalSavings = computed(() => {
    if (totalHomologatedEstimatedAmount.value <= 0 || totalHomologatedAmount.value <= 0) return null
    const diff = totalHomologatedEstimatedAmount.value - totalHomologatedAmount.value
    if (diff <= 0) return null
    const percent = (diff / totalHomologatedEstimatedAmount.value) * 100
    return {
      amount: diff,
      percentage: percent,
    }
  })

  const currentStatusIndex = computed(() => {
    if (!demand.value) return 0
    const idx = statusList.indexOf(demand.value.status)
    return idx >= 0 ? idx : 0
  })

  interface DemandNextStepGuidance {
    key: string
    type: 'info' | 'warning' | 'success'
    title: string
    description: string
    actionLabel: string
    actionIcon: string
    onAction: () => void
  }

  const missingPlanningFields = computed<string[]>(() => {
    if (!demand.value || demand.value.status !== 'planning') return []
    const missing: string[] = []
    if (!demand.value.process_number) missing.push('Processo Oficial')
    if (!demand.value.internal_process_number) missing.push('Processo Interno')
    if (!demand.value.id_pca) missing.push('ID PCA')
    if (!demand.value.type) missing.push('Tipo')
    if (!demand.value.modality) missing.push('Modalidade')
    if (!demand.value.contract_number) missing.push('Nº Contratação')
    if (!demand.value.siafem_number) missing.push('Nº SIAFEM')
    return missing
  })

  const nextStepGuidance = computed<DemandNextStepGuidance | null>(() => {
    if (
      !demand.value ||
      demand.value.status === 'completed' ||
      demand.value.status === 'cancelled' ||
      isReadyForCompletion.value
    ) {
      return null
    }

    if (demand.value.status === 'planning') {
      if (isPlanningIncomplete.value) {
        return {
          key: 'complete-planning',
          type: 'warning',
          title: 'Complete os dados do planejamento',
          description:
            missingPlanningFields.value.length > 0
              ? `Pendente: ${missingPlanningFields.value.join(', ')}.`
              : 'Preencha os campos obrigatórios do planejamento para avançar.',
          actionLabel: canWorkOnDemand.value ? 'Preencher Planejamento' : 'Ver Planejamento',
          actionIcon: 'edit',
          onAction: () => {
            if (canWorkOnDemand.value) {
              openEditPlanning()
            } else {
              activeTab.value = 'planning'
            }
          },
        }
      }

      if ((items.value?.length || 0) === 0) {
        return {
          key: 'add-first-item',
          type: 'info',
          title: 'Cadastre os itens da demanda',
          description:
            'Adicione ao menos um item para habilitar a geração do ETP, Termo de Referência e cotação.',
          actionLabel: 'Adicionar Item',
          actionIcon: 'add',
          onAction: () => {
            activeTab.value = 'items'
            if (canWorkOnDemand.value) openAddModal()
          },
        }
      }

      if (!demandEtp.value || !demandTr.value) {
        return {
          key: 'prepare-documents',
          type: 'info',
          title: 'Elabore os documentos da contratação',
          description:
            'Os itens já estão cadastrados. Gere o ETP e o Termo de Referência na aba Documentos.',
          actionLabel: 'Abrir Documentos',
          actionIcon: 'document',
          onAction: () => {
            activeTab.value = 'documents'
          },
        }
      }
    }

    if (
      demand.value.status === 'homologation' &&
      winningSuppliersSummary.value.some((s) => s.hasPendingCommitments)
    ) {
      return {
        key: 'pending-commitments',
        type: 'info',
        title: 'Emita as Notas de Empenho pendentes',
        description: 'Há itens homologados aguardando emissão ou conclusão de Nota de Empenho.',
        actionLabel: 'Ver Empenhos',
        actionIcon: 'company',
        onAction: () => {
          activeTab.value = 'suppliers'
        },
      }
    }

    return null
  })
</script>

<template>
  <UiContainer>
    <!-- Breadcrumb Compacto -->
    <div class="d-flex align-center ga-2 mb-3 text-caption text-medium-emphasis">
      <UiButton
        prepend-icon="arrowLeft"
        size="xs"
        :to="APP_ROUTES.demands.index"
        variant="ghost"
        @click="router.push(APP_ROUTES.demands.index)"
      >
        Demandas
      </UiButton>
      <template v-if="demand">
        <span>/</span>
        <span class="font-weight-medium text-high-emphasis">
          {{ demand.process_number || demand.internal_process_number || 'Nova Demanda' }}
        </span>
      </template>
    </div>

    <!-- Indicador de Carregamento da Demanda -->
    <div v-if="demandPending" class="text-center py-10">
      <UiProgressCircular color="primary" indeterminate size="48" width="3" />
    </div>

    <template v-else-if="demand">
      <!-- Workspace Header (Proposta 1: Limpo, Guiado e Sem Ruído) -->
      <UiCard class="mb-4" variant="outline">
        <!-- Linha 1: Título + Status + 2 Ações Principais -->
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
          <div class="d-flex flex-wrap align-center ga-2 flex-grow-1" style="min-width: 240px">
            <h1 class="text-h6 font-weight-bold text-wrap ma-0">{{ demand.name }}</h1>
            <UiChip
              class="flex-shrink-0"
              :color="getDemandStatusColor(demand.status)"
              size="sm"
              variant="solid"
            >
              {{ formatDemandStatus(demand.status) }}
            </UiChip>
            <UiChip
              v-if="demand.is_historical"
              class="flex-shrink-0"
              color="blue-grey"
              label
              size="xs"
              variant="soft"
            >
              Histórica
            </UiChip>
          </div>

          <div class="d-flex flex-wrap align-center justify-end ga-2 ml-auto">
            <!-- Menu Unificado: Ações, Tabelas, Relatórios & Retorno -->
            <UiMenu>
              <template #activator="{ props: menuProps }">
                <UiButton
                  v-bind="menuProps"
                  append-icon="chevronDown"
                  class="text-none font-weight-medium"
                  color="default"
                  data-testid="btn-demand-reports-menu"
                  prepend-icon="document"
                  size="sm"
                  variant="outline"
                >
                  Ações & Relatórios
                </UiButton>
              </template>
              <UiCard elevation="4" min-width="280" rounded="lg">
                <UiList nav size="sm">
                  <UiListItem
                    data-testid="menu-item-tables-hub"
                    prepend-icon="table"
                    subtitle="TR, Intervalos de lances, Saldo por classe"
                    title="Tabelas & Modelos (Compras.gov.br)"
                    @click="handleOpenTablesHub"
                  />
                  <UiDivider class="my-1" />
                  <UiListItem
                    v-if="['homologation', 'completed', 'dispute'].includes(demand.status)"
                    prepend-icon="document"
                    subtitle="Ata e homologação de vencedores"
                    title="Relatório da Disputa"
                    @click="handleGenerateReport"
                  />
                  <UiListItem
                    v-if="
                      demand.status === 'completed' ||
                      winningSuppliersSummary.some((s) => s.commitments?.length > 0)
                    "
                    data-testid="menu-item-commitments-report"
                    :loading="isLoadingCommitmentsReport"
                    prepend-icon="finances"
                    subtitle="Detalhamento de empenhos e documentos SIAFEM"
                    title="Relatório de Empenhos"
                    @click="handleOpenCommitmentsReportModal"
                  />
                  <UiListItem
                    v-if="
                      demand.status === 'completed' ||
                      winningSuppliersSummary.some((s) => s.commitments?.length > 0)
                    "
                    data-testid="menu-item-commitment-extracts"
                    :loading="isLoadingCommitmentExtracts"
                    prepend-icon="receipt"
                    subtitle="Extratos de empenhos ativos para publicação"
                    title="Extratos de Empenhos"
                    @click="handleOpenCommitmentExtractsModal"
                  />
                  <UiListItem
                    v-if="demand.status === 'completed' || winningSuppliersSummary.length > 0"
                    data-testid="menu-item-technical-capacity-certificate"
                    prepend-icon="certificate"
                    subtitle="Atestado formal de capacidade técnica por fornecedor"
                    title="Atestado de Capacidade Técnica"
                    @click="handleOpenTechnicalCapacityModal(winningSuppliersSummary[0])"
                  />
                  <UiDivider class="my-1" />
                  <UiListItem
                    data-testid="menu-item-export-catalog-csv"
                    prepend-icon="download"
                    subtitle="Planilha com itens da demanda"
                    title="Exportar Catálogo (CSV)"
                    @click="handleExportCatalogCsv"
                  />
                  <UiListItem
                    data-testid="menu-item-export-financial-docs-csv"
                    :loading="isExportingFinancialDocs"
                    prepend-icon="download"
                    subtitle="Lista de NE, NL, PD e OB para o SIAFEM.net"
                    title="Documentos SIAFEM (CSV)"
                    @click="handleExportFinancialDocsCsv"
                  />
                  <UiListItem
                    :loading="isGeneratingFolderBatch"
                    prepend-icon="folder"
                    subtitle="Script de pastas da contratação"
                    title="Criar Pastas (.bat)"
                    @click="handleDownloadFolderBatch"
                  />
                  <template
                    v-if="
                      (isAdmin || canWorkOnDemand) &&
                      getPreviousStatus(demand.status) &&
                      demand.status !== 'cancelled'
                    "
                  >
                    <UiDivider class="my-1" />
                    <UiListItem
                      v-if="isAdmin"
                      data-testid="menu-item-revert-status"
                      prepend-icon="arrowLeftBold"
                      subtitle="Voltar etapa da demanda"
                      :title="`Retornar para ${formatDemandStatus(getPreviousStatus(demand.status) || '')}`"
                      @click="openRevertModal"
                    />
                    <UiListItem
                      v-else-if="canWorkOnDemand"
                      data-testid="menu-item-request-return"
                      :disabled="demand.is_return_requested || isReturnRequesting"
                      prepend-icon="arrowLeftBold"
                      :subtitle="
                        demand.is_return_requested
                          ? 'Aguardando revisão do administrador'
                          : 'Notificar administrador para retorno'
                      "
                      :title="
                        demand.is_return_requested ? 'Retorno Solicitado' : 'Solicitar Retorno'
                      "
                      @click="requestReturn"
                    />
                  </template>
                </UiList>
              </UiCard>
            </UiMenu>

            <!-- Botão Protagonista: Próxima Etapa -->
            <UiTooltip
              v-if="getNextStatus(demand.status)"
              :disabled="canWorkOnDemand && !isPlanningIncomplete"
              :text="
                !canWorkOnDemand
                  ? 'Apenas os responsáveis pela demanda podem avançar etapas'
                  : 'Preencha todos os Dados do Planejamento para avançar'
              "
            >
              <template #activator="{ props }">
                <span v-bind="props" class="d-inline-flex align-center">
                  <UiButton
                    v-if="demand.status === 'dispute'"
                    class="text-none font-weight-medium"
                    color="success"
                    :disabled="!canWorkOnDemand"
                    prepend-icon="checkCircle"
                    size="sm"
                    variant="solid"
                    @click="openAdvanceModal"
                  >
                    Finalizar Disputa
                  </UiButton>
                  <UiButton
                    v-else
                    class="text-none font-weight-medium"
                    color="success"
                    :disabled="!canWorkOnDemand || isPlanningIncomplete"
                    prepend-icon="arrowRightBold"
                    size="sm"
                    variant="solid"
                    @click="openAdvanceModal"
                  >
                    Avançar para {{ formatDemandStatus(getNextStatus(demand.status) || '') }}
                  </UiButton>
                </span>
              </template>
            </UiTooltip>
          </div>
        </div>

        <!-- Linha 2: Stepper Horizontal Linear Fino (6 Etapas em Linha Única) -->
        <div class="demand-stepper-scroll mb-4">
          <div class="demand-stepper" data-testid="demand-detail-stepper">
            <div
              v-for="(step, idx) in statusList"
              :key="step"
              class="demand-stepper__step"
              :class="{
                'demand-stepper__step--done':
                  idx < currentStatusIndex || demand.status === 'completed',
                'demand-stepper__step--current':
                  idx === currentStatusIndex && demand.status !== 'completed',
              }"
            >
              <span
                v-if="idx > 0"
                class="demand-stepper__connector demand-stepper__connector--left"
                :class="{
                  'demand-stepper__connector--active':
                    idx <= currentStatusIndex || demand.status === 'completed',
                }"
              />
              <span
                v-if="idx < statusList.length - 1"
                class="demand-stepper__connector demand-stepper__connector--right"
                :class="{
                  'demand-stepper__connector--active':
                    idx < currentStatusIndex || demand.status === 'completed',
                }"
              />
              <span class="demand-stepper__node">
                <UiIcon
                  v-if="idx < currentStatusIndex || demand.status === 'completed'"
                  name="check"
                  size="14"
                />
                <span v-else>{{ idx + 1 }}</span>
              </span>
              <span class="demand-stepper__label">{{ formatDemandStatus(step) }}</span>
            </div>
          </div>
        </div>

        <!-- Linha 3: Faixa Contextual "Próximo Passo" -->
        <div
          v-if="nextStepGuidance"
          class="demand-next-step rounded-lg pa-3 mb-4 d-flex flex-wrap align-center justify-space-between ga-3"
          :class="`demand-next-step--${nextStepGuidance.type}`"
          data-testid="demand-next-step-banner"
        >
          <div class="d-flex align-center ga-2 flex-grow-1" style="min-width: 220px">
            <UiIcon
              :color="nextStepGuidance.type"
              :name="nextStepGuidance.type === 'warning' ? 'alertCircle' : 'info'"
              size="18"
            />
            <div class="text-body-2">
              <strong>{{ nextStepGuidance.title }}:</strong>
              <span class="text-medium-emphasis ml-1">{{ nextStepGuidance.description }}</span>
            </div>
          </div>
          <UiButton
            :color="nextStepGuidance.type"
            data-testid="btn-next-step-action"
            :prepend-icon="nextStepGuidance.actionIcon"
            size="xs"
            variant="solid"
            @click="nextStepGuidance.onAction"
          >
            {{ nextStepGuidance.actionLabel }}
          </UiButton>
        </div>

        <!-- Linha 4: 4 Micro-Cards de Resumo (Hierarquia Limpa) -->
        <div class="demand-summary-grid pt-3 border-top">
          <div
            class="demand-summary-tile cursor-pointer"
            title="Abrir dados do processo"
            @click="activeTab = 'planning'"
          >
            <span class="text-caption text-medium-emphasis">Processo & Modalidade</span>
            <span class="text-body-2 font-weight-bold text-primary text-truncate">
              {{ demand.process_number || 'Aguardando autuação' }}
            </span>
            <span class="text-caption text-medium-emphasis text-truncate">
              {{ demand.type === 'consumption' ? 'Consumo' : 'Permanente' }} ·
              {{ formatDemandModality(demand.modality) }}
            </span>
          </div>

          <div
            class="demand-summary-tile cursor-pointer"
            title="Abrir itens da demanda"
            @click="activeTab = 'items'"
          >
            <span class="text-caption text-medium-emphasis">Itens & Orçamento</span>
            <span class="text-body-2 font-weight-bold tabular-nums">
              {{ items?.length || 0 }} {{ (items?.length || 0) === 1 ? 'item' : 'itens' }}
            </span>
            <span class="text-caption text-medium-emphasis text-truncate">
              PTRES {{ resolvedBudgetCodes.ptres }}
              <template v-if="demand.contract_number">
                · Contr. {{ demand.contract_number }}</template
              >
            </span>
          </div>

          <div
            class="demand-summary-tile cursor-pointer"
            title="Abrir fornecedores e empenhos"
            @click="activeTab = 'suppliers'"
          >
            <span class="text-caption text-medium-emphasis">Valores</span>
            <span class="text-body-2 font-weight-bold tabular-nums">
              {{
                totalHomologatedAmount > 0
                  ? formatCurrency(totalHomologatedAmount)
                  : totalEstimatedAmount > 0
                    ? formatCurrency(totalEstimatedAmount)
                    : 'Sem valores'
              }}
            </span>
            <span class="text-caption text-medium-emphasis text-truncate">
              <template v-if="totalHomologatedAmount > 0">
                Homologado (Est. {{ formatCurrency(totalEstimatedAmount) }})
              </template>
              <template v-else-if="totalEstimatedAmount > 0">Valor estimado</template>
              <template v-else>Cadastre preços de referência</template>
            </span>
          </div>

          <div
            class="demand-summary-tile cursor-pointer"
            title="Gerenciar responsáveis"
            @click="activeTab = 'planning'"
          >
            <span class="text-caption text-medium-emphasis">Responsáveis</span>
            <div class="d-flex align-center ga-1 mt-1">
              <template v-if="responsibles?.length">
                <UiTooltip
                  v-for="resp in responsibles.slice(0, 4)"
                  :key="resp?.user_id"
                  :text="resp?.profiles?.name || 'Responsável'"
                >
                  <template #activator="{ props: tooltipProps }">
                    <UiAvatar
                      v-bind="tooltipProps"
                      class="text-caption text-white"
                      color="primary"
                      size="24"
                      style="margin-left: -4px; border: 2px solid rgb(var(--v-theme-surface))"
                    >
                      <UiImg
                        v-if="resp?.profiles?.avatar_url"
                        :alt="resp?.profiles?.name || 'Responsável'"
                        class="rounded-circle"
                        cover
                        :src="resp.profiles.avatar_url"
                      />
                      <span v-else>{{
                        (resp?.profiles?.name || 'U').charAt(0).toUpperCase()
                      }}</span>
                    </UiAvatar>
                  </template>
                </UiTooltip>
                <span v-if="responsibles.length > 4" class="text-caption font-weight-bold ml-1">
                  +{{ responsibles.length - 4 }}
                </span>
              </template>
              <span v-else class="text-caption text-primary font-weight-medium">
                + Definir responsável
              </span>
            </div>
          </div>
        </div>
      </UiCard>

      <!-- Alerta de Conclusão da Demanda quando todos os empenhos estão finalizados -->
      <UiAlert
        v-if="isReadyForCompletion"
        border="start"
        class="mb-4"
        data-testid="alert-ready-for-completion"
        icon="checkCircle"
        type="success"
        variant="soft"
      >
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 w-100">
          <div>
            <div class="font-weight-bold text-subtitle-2">
              Todas as notas de empenho foram finalizadas!
            </div>
            <div class="text-body-2 text-grey-darken-1">
              Todos os empenhos desta demanda constam como concluídos ou cancelados. A demanda já
              pode ser concluída.
            </div>
          </div>
          <UiButton
            v-if="canWorkOnDemand"
            color="success"
            data-testid="btn-advance-to-completed"
            prepend-icon="checkCircle"
            size="sm"
            @click="openAdvanceModal"
          >
            Avançar para Concluída
          </UiButton>
        </div>
      </UiAlert>

      <!-- Navegação por Abas em Pílulas -->
      <div class="demand-tabs-scroll mb-4">
        <div class="demand-tabs" data-testid="demand-workspace-tabs" role="tablist">
          <button
            class="demand-tab"
            :class="{ 'demand-tab--active': activeTab === 'planning' }"
            data-testid="tab-demand-planning"
            role="tab"
            type="button"
            @click="activeTab = 'planning'"
          >
            <UiIcon name="searchDocument" size="16" />
            <span>Processo & Planejamento</span>
            <span v-if="isPlanningIncomplete" class="demand-tab__badge demand-tab__badge--warning">
              Pendente
            </span>
          </button>

          <button
            class="demand-tab"
            :class="{ 'demand-tab--active': activeTab === 'items' }"
            data-testid="tab-demand-items"
            role="tab"
            type="button"
            @click="activeTab = 'items'"
          >
            <UiIcon name="recordsList" size="16" />
            <span>Itens da Demanda</span>
            <span class="demand-tab__badge tabular-nums">{{ items?.length || 0 }}</span>
          </button>

          <button
            class="demand-tab"
            :class="{ 'demand-tab--active': activeTab === 'documents' }"
            data-testid="tab-demand-documents"
            role="tab"
            type="button"
            @click="activeTab = 'documents'"
          >
            <UiIcon name="document" size="16" />
            <span>Documentos</span>
            <span
              class="demand-tab__badge tabular-nums"
              :class="{ 'demand-tab__badge--success': filledDocumentsCount === 5 }"
            >
              {{ filledDocumentsCount }}/5
            </span>
          </button>

          <button
            class="demand-tab"
            :class="{ 'demand-tab--active': activeTab === 'suppliers' }"
            data-testid="tab-demand-suppliers"
            role="tab"
            type="button"
            @click="activeTab = 'suppliers'"
          >
            <UiIcon name="company" size="16" />
            <span>Fornecedores & Empenhos</span>
            <span
              v-if="winningSuppliersSummary.length > 0"
              class="demand-tab__badge demand-tab__badge--success tabular-nums"
            >
              {{ winningSuppliersSummary.length }}
            </span>
          </button>
        </div>
      </div>

      <!-- ABA 1: PROCESSO & PLANEJAMENTO -->
      <div v-show="activeTab === 'planning'">
        <DemandPlanningTab
          :can-work-on-demand="canWorkOnDemand"
          :demand="demand"
          :demand-class-ceiling-check="demandClassCeilingCheck"
          :is-admin="isAdmin"
          :is-planning-incomplete="isPlanningIncomplete"
          :missing-planning-fields="missingPlanningFields"
          :resolved-budget-codes="resolvedBudgetCodes"
          :responsibles="responsibles || []"
          @edit-bidding-docs="openEditBiddingDocs"
          @edit-bidding-notice="openEditBiddingNoticeModal"
          @edit-planning="openEditPlanning"
          @open-responsible-modal="openResponsibleModal"
          @remove-responsible="removeResponsible"
        />
      </div>

      <!-- ABA 2: ITENS DA DEMANDA -->
      <div v-show="activeTab === 'items'">
        <DemandItemsTab
          v-model:selected-winning-supplier-id="selectedWinningSupplierId"
          :can-work-on-demand="canWorkOnDemand"
          :demand="demand"
          :demand-id="demandId"
          :demand-product-headers="demandProductHeaders"
          :dispute-summary="disputeSummary"
          :eligible-execution-items="eligibleExecutionItems"
          :filtered-demand-items="filteredDemandItems"
          :get-bec-product-url="getBecProductUrl"
          :get-item-original-index="getItemOriginalIndex"
          :is-all-page-selected="isAllPageSelected"
          :is-execution-phase="isExecutionPhase"
          :is-reordering="isReordering"
          :is-row-selected="isRowSelected"
          :is-some-page-selected="isSomePageSelected"
          :items="items || []"
          :items-error="itemsError"
          :items-pending="itemsPending"
          :selected-item-ids="selectedItemIds"
          :winning-supplier-filter-options="winningSupplierFilterOptions"
          :winning-suppliers-summary="winningSuppliersSummary"
          @clear-selection="clearSelection"
          @move-item-down="moveItemDown"
          @move-item-up="moveItemUp"
          @open-add-modal="openAddModal"
          @open-batch-execution="openBatchExecutionModal"
          @open-edit-item="openEditItemModal"
          @open-execution-status="openExecutionStatusModal"
          @open-tables-hub="handleOpenTablesHub"
          @refresh-items="refreshItems"
          @remove-item="removeItem($event.id, $event.name)"
          @toggle-select-all="toggleSelectAllPage"
          @toggle-select-row="toggleSelectRow"
        />
      </div>

      <!-- ABA 3: DOCUMENTOS -->
      <div v-show="activeTab === 'documents'">
        <DemandDocumentsTab
          :can-work-on-demand="canWorkOnDemand"
          :demand="demand || null"
          :demand-contracting-notice="demandContractingNotice || null"
          :demand-etp="demandEtp || null"
          :demand-tr="demandTr || null"
          :products-count="items?.length || 0"
          @create-contracting-notice="isCreateContractingNoticeModalOpen = true"
          @create-etp="isCreateEtpModalOpen = true"
          @create-tr="isCreateTrModalOpen = true"
          @edit-bidding-docs="openEditBiddingDocs"
          @open-tables-hub="handleOpenTablesHub"
        />
      </div>

      <!-- ABA 4: FORNECEDORES & EMPENHOS -->
      <div v-show="activeTab === 'suppliers'">
        <DemandSuppliersTab
          :can-work-on-demand="canWorkOnDemand"
          :demand="demand"
          :demand-id="demandId"
          :demand-same-root-divergences="demandSameRootDivergences"
          :get-related-establishments="getRelatedEstablishments"
          :is-exporting-financial-docs="isExportingFinancialDocs"
          :is-loading-commitment-extracts="isLoadingCommitmentExtracts"
          :is-loading-commitments-report="isLoadingCommitmentsReport"
          :items-pending="itemsPending"
          :total-homologated-amount="totalHomologatedAmount"
          :total-savings="totalSavings"
          :winning-suppliers-summary="winningSuppliersSummary"
          @export-financial-docs-csv="handleExportFinancialDocsCsv"
          @open-commitment-extracts="handleOpenCommitmentExtractsModal"
          @open-commitments-batch="openCommitmentsBatchModal"
          @open-commitments-report="handleOpenCommitmentsReportModal"
          @open-convocation-email="openConvocationEmailModal"
          @open-edit-supplier-snapshot="openEditSupplierSnapshotModal"
          @open-replace-establishment="openReplaceEstablishmentModal"
          @open-technical-capacity="handleOpenTechnicalCapacityModal"
        />
      </div>
    </template>

    <div v-else class="py-8">
      <UiAlert type="error" variant="soft">Demanda não encontrada.</UiAlert>
    </div>

    <!-- Modal Editar Item -->
    <UiModal
      v-model="isEditItemModalOpen"
      max-width="500px"
      persistent
      title="Editar Item da Demanda"
      transparent-header
    >
      <UiAlert v-if="editItemError" class="mb-4" size="sm" type="error" variant="soft">
        {{ editItemError }}
      </UiAlert>

      <p class="text-body-1 font-weight-bold mb-4">{{ editItemFormMeta.productName }}</p>

      <UiInput
        v-model.number="eiQuantity"
        v-bind="eiQuantityProps"
        :error-messages="eiErrors.quantity"
        label="Quantidade"
        min="1"
        type="number"
      />

      <UiInput
        v-model="eiReferencePrice"
        v-bind="eiReferencePriceProps"
        :error-messages="eiErrors.reference_price"
        inputmode="decimal"
        label="Valor Referencial (R$)"
        placeholder="0,00"
      />

      <div class="d-flex align-center mt-2 mb-4">
        <UiSelect
          v-model="eiBidIntervalType"
          v-bind="eiBidIntervalTypeProps"
          class="mr-2 flex-grow-1"
          :error-messages="eiErrors.bid_interval_type"
          :items="[
            { title: 'Percentual (%)', value: 'percentage' },
            { title: 'Monetário (R$)', value: 'monetary' },
          ]"
          label="Tipo de Intervalo"
          size="md"
          variant="outline"
        />
        <UiInput
          v-model="eiBidInterval"
          v-bind="eiBidIntervalProps"
          class="flex-grow-1"
          :error-messages="eiErrors.bid_interval"
          inputmode="decimal"
          label="Valor do Intervalo"
          placeholder="Ex: 0,05 ou 3"
        />
      </div>

      <MeasurementUnitSelect
        v-model="eiSearchUnitText"
        v-bind="eiSearchUnitTextProps"
        class="mb-4"
        :error-messages="eiErrors.searchUnitText"
        :items="editItemAvailableUnits"
      />

      <UiAutocomplete
        v-if="editItemAvailableAliases.length > 0"
        v-model="eiAliasId"
        v-bind="eiAliasIdProps"
        class="mb-4"
        clearable
        :error-messages="eiErrors.aliasId"
        :item-title="(item: Record<string, unknown>) => `${item.code} - ${item.name}`"
        item-value="id"
        :items="editItemAvailableAliases"
        label="Registro Alternativo (Alias)"
        placeholder="Selecione o registro alternativo..."
        size="md"
        variant="outline"
      />

      <template #actions>
        <UiButton :disabled="editItemSaving" variant="ghost" @click="isEditItemModalOpen = false"
          >Cancelar</UiButton
        >
        <UiButton color="primary" :loading="editItemSaving" @click="saveEditItem">Salvar</UiButton>
      </template>
    </UiModal>
    <!-- Modal Adicionar Produto -->
    <DemandAddProductModal
      v-model="isModalOpen"
      :all-demands-for-spending="allDemandsForSpending"
      :all-measurement-units="allMeasurementUnits || []"
      :all-products="allProducts || []"
      :ceilings-map="ceilingsMap"
      :current-items="items || []"
      :demand-id="demandId"
      :demand-modality="demand?.modality"
      :demand-year="demandYear"
      :expense-natures="expenseNatures || []"
      :is-spending-data-loading="isSpendingDataLoading"
      :product-classes="productClasses || []"
      @added="handleDemandProductAdded"
    />

    <!-- Modal Adicionar Responsável -->
    <UiModal
      v-model="isResponsibleModalOpen"
      max-width="400px"
      title="Adicionar Responsável"
      transparent-header
    >
      <UiAlert v-if="responsibleError" class="mb-4" size="sm" type="error" variant="soft">
        {{ responsibleError }}
      </UiAlert>
      <UiSelect
        v-model="responsibleUserId"
        v-bind="respUserIdProps"
        :error-messages="respErrors.user_id"
        item-title="name"
        item-value="id"
        :items="availableProfiles"
        label="Selecione o Usuário"
      />
      <template #actions>
        <UiButton
          :disabled="isAddingResponsible"
          variant="ghost"
          @click="isResponsibleModalOpen = false"
          >Cancelar</UiButton
        >
        <UiButton color="primary" :loading="isAddingResponsible" @click="handleAddResponsible"
          >Adicionar</UiButton
        >
      </template>
    </UiModal>

    <!-- Modal Avançar Status -->
    <UiModal
      v-model="advanceModal.isOpen.value"
      max-width="500px"
      :title="
        targetStatus === 'homologation'
          ? 'Finalizar Fase de Disputa'
          : `Avançar para: ${formatDemandStatus(targetStatus)}`
      "
      transparent-header
    >
      <UiAlert v-if="advanceModal.error.value" class="mb-4" size="sm" type="error" variant="soft">
        {{ advanceModal.error.value }}
      </UiAlert>

      <div v-if="targetStatus === 'quotation'">
        <UiAlert class="mb-4" size="sm" type="info" variant="soft">
          A demanda avançará da etapa de <strong>Planejamento</strong> para
          <strong>Cotação</strong>. Nesta próxima etapa você poderá inserir os produtos, unidades de
          medida e valores referenciais.
        </UiAlert>
        <p class="text-body-2">Confirma o avanço desta demanda para a fase de Cotação?</p>
      </div>

      <div v-if="targetStatus === 'bidding_notice'">
        <UiAlert class="mb-4" size="sm" type="info" variant="soft">
          Os dados abaixo são opcionais nesta etapa e podem ser informados agora ou posteriormente
          nos detalhes da demanda.
        </UiAlert>

        <UiInput
          v-model="advanceModal.payload.value.bidding_notice_number"
          label="Aviso de Contratação"
        />
        <UiInput
          v-model="advanceModal.payload.value.dispute_number"
          class="mt-3"
          label="Nº Disputa"
        />
        <UiInput
          v-model="advanceModal.payload.value.dispute_date"
          class="mt-3"
          label="Data da Disputa"
          type="date"
        />
        <UiRow class="mt-2">
          <UiCol class="py-0" cols="12" sm="6">
            <UiInput
              v-model="advanceModal.payload.value.offer_opening_date"
              label="Data de Abertura"
              type="date"
            />
          </UiCol>
          <UiCol class="py-0" cols="12" sm="6">
            <UiInput
              v-model="advanceModal.payload.value.offer_opening_time"
              label="Hora de Abertura"
              type="time"
            />
          </UiCol>
        </UiRow>
      </div>

      <div v-if="targetStatus === 'dispute'">
        <UiAlert class="mb-4" size="sm" type="warning" variant="soft">
          Todos os dados abaixo são obrigatórios para avançar para a fase de Disputa.
        </UiAlert>

        <UiInput
          v-model="advanceModal.payload.value.bidding_notice_number"
          label="Aviso de Contratação *"
          required
        />
        <UiInput
          v-model="advanceModal.payload.value.dispute_number"
          class="mt-3"
          label="Nº Disputa *"
          required
        />
        <UiInput
          v-model="advanceModal.payload.value.dispute_date"
          class="mt-3"
          label="Data da Disputa *"
          required
          type="date"
        />
        <UiRow class="mt-2">
          <UiCol class="py-0" cols="12" sm="6">
            <UiInput
              v-model="advanceModal.payload.value.offer_opening_date"
              label="Data de Abertura *"
              required
              type="date"
            />
          </UiCol>
          <UiCol class="py-0" cols="12" sm="6">
            <UiInput
              v-model="advanceModal.payload.value.offer_opening_time"
              label="Hora de Abertura *"
              required
              type="time"
            />
          </UiCol>
        </UiRow>
      </div>

      <div v-if="targetStatus === 'homologation'">
        <UiAlert class="mb-4" color="info" size="sm" variant="soft">
          Ao finalizar a disputa, os lances e desclassificações serão congelados e o processo
          entrará na fase de Homologação.
        </UiAlert>

        <p class="text-body-2 mb-3">
          Confira o resumo da apuração dos itens da demanda antes de confirmar:
        </p>

        <UiCard class="pa-3 mb-3 bg-surface-variant" variant="soft">
          <div class="d-flex flex-column ga-2">
            <div class="d-flex align-center justify-space-between text-body-2">
              <span>Total de Itens:</span>
              <strong>{{ disputeSummary.total }}</strong>
            </div>
            <div class="d-flex align-center justify-space-between text-body-2 text-success">
              <span>Itens com Vencedor:</span>
              <strong>{{ disputeSummary.winnersCount }}</strong>
            </div>
            <div class="d-flex align-center justify-space-between text-body-2 text-error">
              <span>Itens Fracassados:</span>
              <strong>{{ disputeSummary.failedCount }}</strong>
            </div>
            <div class="d-flex align-center justify-space-between text-body-2 text-warning">
              <span>Itens Desertos:</span>
              <strong>{{ disputeSummary.desertedCount }}</strong>
            </div>
          </div>
        </UiCard>

        <UiInput
          v-model="advanceModal.payload.value.contract_number"
          hint="Opcional. Se já possuir número de Contrato/Ata."
          label="Número da Contratação (Contrato/Ata)"
        />
      </div>

      <div v-if="targetStatus === 'completed'">
        <p class="text-body-1">Tem certeza que deseja concluir esta demanda?</p>
      </div>

      <template #actions>
        <UiButton
          :disabled="advanceModal.isSaving.value"
          variant="ghost"
          @click="advanceModal.close()"
          >Cancelar</UiButton
        >
        <UiButton
          color="success"
          :loading="advanceModal.isSaving.value"
          @click="confirmAdvanceStatus"
        >
          {{ targetStatus === 'homologation' ? 'Sim, Finalizar Disputa' : 'Confirmar Avanço' }}
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal Editar Dados do Aviso de Contratação e Disputa -->
    <UiModal
      v-model="editBiddingNoticeModal.isOpen.value"
      max-width="500px"
      title="Editar Dados do Aviso de Contratação e Disputa"
      transparent-header
    >
      <UiAlert
        v-if="editBiddingNoticeModal.error.value"
        class="mb-4"
        size="sm"
        type="error"
        variant="soft"
      >
        {{ editBiddingNoticeModal.error.value }}
      </UiAlert>

      <UiInput
        v-model="editBiddingNoticeModal.payload.value.bidding_notice_number"
        label="Aviso de Contratação"
      />
      <UiInput
        v-model="editBiddingNoticeModal.payload.value.dispute_number"
        class="mt-3"
        label="Nº Disputa"
      />
      <UiInput
        v-model="editBiddingNoticeModal.payload.value.dispute_date"
        class="mt-3"
        label="Data da Disputa"
        type="date"
      />
      <UiRow class="mt-2">
        <UiCol class="py-0" cols="12" sm="6">
          <UiInput
            v-model="editBiddingNoticeModal.payload.value.offer_opening_date"
            label="Data de Abertura"
            type="date"
          />
        </UiCol>
        <UiCol class="py-0" cols="12" sm="6">
          <UiInput
            v-model="editBiddingNoticeModal.payload.value.offer_opening_time"
            label="Hora de Abertura"
            type="time"
          />
        </UiCol>
      </UiRow>

      <template #actions>
        <UiButton
          :disabled="editBiddingNoticeModal.isSaving.value"
          variant="ghost"
          @click="editBiddingNoticeModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="primary"
          :loading="editBiddingNoticeModal.isSaving.value"
          @click="saveBiddingNoticeData"
        >
          Salvar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal Retornar Status -->
    <UiModal
      v-model="revertModal.isOpen.value"
      max-width="500px"
      title="Confirmar Retorno de Fase"
      transparent-header
    >
      <UiAlert v-if="revertModal.error.value" class="mb-4" size="sm" type="error" variant="soft">
        {{ revertModal.error.value }}
      </UiAlert>

      <p class="text-body-1">
        Tem certeza que deseja retornar esta demanda para a fase
        <strong>{{ formatDemandStatus(getPreviousStatus(demand?.status || '') || '') }}</strong
        >?
      </p>
      <p class="text-body-2 text-warning mt-2">
        Isto reabrirá a possibilidade de edição dos itens (dependendo da fase) e limpará qualquer
        solicitação de retorno pendente.
      </p>

      <template #actions>
        <UiButton
          :disabled="revertModal.isSaving.value"
          variant="ghost"
          @click="revertModal.close()"
          >Cancelar</UiButton
        >
        <UiButton
          color="orange-darken-3"
          :loading="revertModal.isSaving.value"
          @click="confirmRevertStatus"
          >Confirmar Retorno</UiButton
        >
      </template>
    </UiModal>

    <!-- Modal Editar Planejamento -->
    <DemandEditPlanningModal
      v-model="isEditPlanningModalOpen"
      :ceiling-check="demandClassCeilingCheck"
      :demand="demand"
      @saved="refreshDemand"
    />

    <!-- Modal: Editar Documentos da Contratação (inclusive demandas finalizadas) -->
    <DemandEditBiddingDocsModal
      v-model="isEditBiddingDocsModalOpen"
      :demand="demand"
      @saved="refreshDemand"
    />

    <!-- Modal do Relatório de Homologação da Disputa -->
    <DemandDisputeReportModal v-model="isReportModalOpen" :demand="demand" :items="items" />

    <!-- Modal do Relatório de Execução dos Empenhos -->
    <DemandCommitmentsReportModal
      v-model="isCommitmentsReportModalOpen"
      :commitments="demandCommitmentsList"
      :demand="demand"
      :items="items"
    />

    <!-- Modal do Relatório de Extratos do Empenho (Ativos) -->
    <DemandCommitmentExtractsModal
      v-model="isCommitmentExtractsModalOpen"
      :commitments="demandCommitmentsList"
      :demand="demand"
      :items="items"
    />

    <!-- Modal do Atestado de Capacidade Técnica -->
    <DemandTechnicalCapacityModal
      v-model="isTechnicalCapacityModalOpen"
      :available-suppliers="winningSuppliersSummary"
      :demand="demand"
      :initial-supplier="selectedSupplierForTechnicalCapacity"
    />

    <!-- Modal de Atualização de Status de Execução do Item -->
    <DemandItemExecutionStatusModal
      v-model="isExecutionStatusModalOpen"
      :item="selectedItemForExecutionStatus"
      @saved="handleExecutionStatusSaved"
    />

    <!-- Modal de Atualização de Status de Execução em Lote de Itens -->
    <DemandItemsBatchExecutionStatusModal
      v-model="isBatchExecutionModalOpen"
      :items="selectedItemsForBatch"
      @saved="handleBatchExecutionSaved"
    />

    <!-- Modal de Gerenciamento de Empenhos em Lote por Fornecedor & Natureza -->
    <SupplierCommitmentsBatchModal
      v-model="isCommitmentsBatchModalOpen"
      :demand-id="demandId"
      :items="items || []"
      :supplier="selectedSupplierForCommitments"
      @saved="handleCommitmentsBatchSaved"
    />

    <!-- Modal de E-mail de Convocação do Fornecedor Vencedor -->
    <DemandConvocationEmailModal
      v-model="isConvocationEmailModalOpen"
      :demand="demand"
      :supplier="selectedSupplierForConvocationEmail"
    />

    <!-- Modal Central de Tabelas e Modelos (Compras.gov.br) -->
    <DemandTablesHubModal
      v-model="isTablesHubModalOpen"
      :demand="demand"
      :items="items || []"
      @open-bid-intervals-table="handleGenerateBidIntervalsTable"
      @open-class-balance-table="handleGenerateClassBalanceTable"
      @open-info-table="handleGenerateInfoTable"
      @open-terms-table="handleGenerateTermsTable"
    />

    <!-- Modal de Tabela para Termo de Referência (Compras.gov.br) -->
    <DemandTermsOfReferenceTableModal
      v-model="isTermsTableModalOpen"
      :demand-title="demand?.name"
      :items="items || []"
    />

    <!-- Modal de Tabela de Intervalos entre Lances (Compras.gov.br) -->
    <DemandBidIntervalsTableModal
      v-model="isBidIntervalsTableModalOpen"
      :demand-title="demand?.name"
      :items="items || []"
    />

    <!-- Modal de Tabela de Saldo por Classe de Materiais -->
    <DemandClassBalanceTableModal
      v-model="isClassBalanceTableModalOpen"
      :demand="demand"
      :items="items || []"
    />

    <!-- Modal de Substituição de Estabelecimento (Matriz ↔ Filial) na Demanda -->
    <DemandReplaceEstablishmentModal
      v-model="isReplaceEstablishmentModalOpen"
      :demand-id="demandId"
      :related-establishments="relatedEstablishmentsForReplacement"
      :supplier="selectedSupplierForReplacement"
      @replaced="refreshItems"
    />

    <!-- Modal de Ajuste da Razão Social do Fornecedor nesta Demanda (Snapshot Histórico) -->
    <DemandSupplierSnapshotModal
      v-model="isEditSupplierSnapshotModalOpen"
      :demand-id="demandId"
      :supplier="selectedSupplierForSnapshot"
      @updated="refreshItems"
    />

    <CreateEtpModal
      v-model="isCreateEtpModalOpen"
      :demand-id="demandId"
      :demand-name="demand?.name || null"
      :products-count="items?.length || 0"
      @created="handleEtpCreated"
    />

    <CreateTrModal
      v-model="isCreateTrModalOpen"
      :demand-id="demandId"
      :demand-name="demand?.name || null"
      :products-count="items?.length || 0"
      @created="handleTrCreated"
    />

    <CreateContractingNoticeModal
      v-model="isCreateContractingNoticeModalOpen"
      :demand-id="demandId"
      :demand-modality="demand?.modality || null"
      :demand-name="demand?.name || null"
      :products-count="items?.length || 0"
      :suggested-notice-number="demand?.bidding_notice_number || null"
      @created="handleContractingNoticeCreated"
    />
  </UiContainer>
</template>

<style scoped>
  .tabular-nums {
    font-variant-numeric: tabular-nums;
  }

  .demand-stepper-scroll {
    overflow-x: auto;
    padding: 4px 2px;
  }

  .demand-stepper {
    display: grid;
    grid-template-columns: repeat(6, minmax(100px, 1fr));
    align-items: start;
    width: 100%;
  }

  .demand-stepper__step {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 2px 4px;
  }

  .demand-stepper__connector {
    position: absolute;
    top: 15px;
    height: 2px;
    width: 50%;
    background-color: rgba(var(--v-border-color), 0.28);
    z-index: 0;
  }

  .demand-stepper__connector--left {
    left: 0;
  }

  .demand-stepper__connector--right {
    right: 0;
  }

  .demand-stepper__connector--active {
    background-color: rgb(var(--v-theme-success));
  }

  .demand-stepper__node {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 9999px;
    font-size: 0.72rem;
    font-weight: 700;
    background-color: rgb(var(--v-theme-surface));
    border: 2px solid rgba(var(--v-border-color), 0.35);
    color: rgba(var(--v-theme-on-surface), 0.6);
  }

  .demand-stepper__step--done .demand-stepper__node {
    background-color: rgb(var(--v-theme-success));
    border-color: rgb(var(--v-theme-success));
    color: rgb(var(--v-theme-on-success));
  }

  .demand-stepper__step--current .demand-stepper__node {
    background-color: rgb(var(--v-theme-primary));
    border-color: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-on-primary));
    box-shadow: 0 0 0 4px rgba(var(--v-theme-primary), 0.18);
  }

  .demand-stepper__label {
    margin-top: 5px;
    font-size: 0.72rem;
    line-height: 1.25;
    font-weight: 500;
    color: rgba(var(--v-theme-on-surface), 0.7);
  }

  .demand-stepper__step--current .demand-stepper__label {
    font-weight: 700;
    color: rgb(var(--v-theme-primary));
  }

  .demand-next-step {
    border: 1px solid rgba(var(--v-border-color), 0.16);
  }

  .demand-next-step--warning {
    background-color: rgba(var(--v-theme-warning), 0.09);
    border-color: rgba(var(--v-theme-warning), 0.28);
  }

  .demand-next-step--info {
    background-color: rgba(var(--v-theme-info), 0.08);
    border-color: rgba(var(--v-theme-info), 0.25);
  }

  .demand-next-step--success {
    background-color: rgba(var(--v-theme-success), 0.08);
    border-color: rgba(var(--v-theme-success), 0.25);
  }

  .demand-summary-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  @media (max-width: 960px) {
    .demand-summary-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .demand-summary-tile {
    display: flex;
    flex-direction: column;
    padding: 8px 12px;
    border-radius: 8px;
    background-color: rgba(var(--v-theme-on-surface), 0.025);
    border: 1px solid rgba(var(--v-border-color), 0.12);
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;
  }

  .demand-summary-tile:hover {
    border-color: rgba(var(--v-theme-primary), 0.4);
    background-color: rgba(var(--v-theme-primary), 0.04);
  }

  .demand-tabs-scroll {
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .demand-tabs {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: max-content;
    padding: 4px;
    border-radius: 10px;
    background-color: rgba(var(--v-theme-on-surface), 0.04);
    border: 1px solid rgba(var(--v-border-color), 0.14);
  }

  .demand-tab {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 14px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: rgba(var(--v-theme-on-surface), 0.72);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background-color 0.15s ease,
      color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .demand-tab:hover {
    background-color: rgba(var(--v-theme-on-surface), 0.06);
    color: rgb(var(--v-theme-on-surface));
  }

  .demand-tab--active {
    background-color: rgb(var(--v-theme-surface));
    color: rgb(var(--v-theme-primary));
    font-weight: 700;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .demand-tab__badge {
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

  .demand-tab__badge--warning {
    background-color: rgba(var(--v-theme-warning), 0.2);
    color: rgb(var(--v-theme-warning));
  }

  .demand-tab__badge--success {
    background-color: rgba(var(--v-theme-success), 0.16);
    color: rgb(var(--v-theme-success));
  }
</style>
