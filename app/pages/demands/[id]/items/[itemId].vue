<script setup lang="ts">
  import { useZodForm } from '~/composables/useZodForm'
  import { demandItemFormSchema } from '~/schemas/forms/demand-item'
  import { demandBidFormSchema, type DemandBidFormInput } from '~/schemas/forms/demand-bid'
  import type { SupplierRow } from '~/composables/useSuppliers'
  import type { UnitRow } from '~/composables/useMeasurementUnits'
  import {
    DEMAND_ITEM_EXECUTION_FLOW,
    DEMAND_ITEM_EXECUTION_STATUS_LABELS,
    DEMAND_ITEM_EXECUTION_STATUS_COLORS,
    DEMAND_ITEM_EXECUTION_STATUS_ICONS,
    type DemandItemExecutionStatus,
  } from '~/constants/demand-item-status'
  import DemandItemExecutionStatusModal from '~/components/demands/DemandItemExecutionStatusModal.vue'
  import DemandItemBatchBidsModal from '~/components/demands/DemandItemBatchBidsModal.vue'
  import {
    buildCnpjRootCountMap,
    cleanCnpjDigits,
    findSameRootSuppliers,
    formatCnpjRoot,
    getCnpjEstablishmentInfo,
    getCnpjRoot,
  } from '~/utils/cnpj'
  import { formatUnitPrice, formatCurrency, formatCnpj } from '~/utils/formatters'
  import { filterSupplierOption } from '~/utils/supplierFilter'
  definePageMeta({ middleware: ['uge'] })
  const route = useRoute()
  const router = useRouter()

  const {
    fetchDemandProducts,
    fetchDemandItemDetails,
    updateDemandItemWithDependencies,
    fetchDemandItemStatusHistory,
  } = useDemandProducts()
  const { fetchUnits, resolveOrCreateUnit } = useMeasurementUnits()
  const { getBecProductUrl } = useSystemSettings()

  const demandId = route.params.id as string
  const itemId = computed(() => route.params.itemId as string)

  // Fetch Demand Products (Items List for Navigation)
  const { data: demandItems, refresh: refreshDemandItems } = useAsyncData(
    `demand-items-${demandId}`,
    async () => {
      return await fetchDemandProducts(demandId)
    },
  )

  // Navigation Computeds
  const currentItemIndex = computed(() => {
    if (!demandItems.value || !itemId.value) return -1
    return demandItems.value.findIndex((it) => it.id === itemId.value)
  })

  const previousItem = computed(() => {
    if (!demandItems.value || currentItemIndex.value <= 0) return null
    return demandItems.value[currentItemIndex.value - 1] ?? null
  })

  const nextItem = computed(() => {
    if (
      !demandItems.value ||
      currentItemIndex.value === -1 ||
      currentItemIndex.value >= demandItems.value.length - 1
    ) {
      return null
    }
    return demandItems.value[currentItemIndex.value + 1] ?? null
  })

  const previousItemName = computed(() => {
    if (!previousItem.value) return ''
    return (
      previousItem.value.product_name_snapshot ||
      previousItem.value.product?.name ||
      'Item Anterior'
    )
  })

  const nextItemName = computed(() => {
    if (!nextItem.value) return ''
    return nextItem.value.product_name_snapshot || nextItem.value.product?.name || 'Próximo Item'
  })

  const goToItem = (targetItemId?: string) => {
    if (!targetItemId) return
    router.push(APP_ROUTES.demands.item(demandId, targetItemId))
  }

  // Fetch Demand Product (Item) Details
  const {
    data: item,
    pending,
    error,
    refresh,
  } = useAsyncData(
    () => `demand-item-${itemId.value}`,
    async () => {
      return await fetchDemandItemDetails(itemId.value)
    },
    { watch: [itemId] },
  )

  // Basic fallback
  if (error.value) {
    console.error(error.value)
  }

  const totalReferenceAmount = computed(() => {
    if (!item.value) return 0
    const qty = Number(item.value.quantity) || 0
    const price = Number(item.value.reference_price) || 0
    return qty * price
  })

  // Edit logic
  const isEditing = ref(false)
  const isSaving = ref(false)
  const editError = ref('')
  const {
    errors: eiErrors,
    defineField: eiDefine,
    resetForm: eiReset,
    handleSubmit: eiSubmit,
  } = useZodForm(demandItemFormSchema, {
    quantity: 1,
    searchUnitText: '',
    aliasId: null,
    reference_price: null,
    bid_interval: undefined,
    bid_interval_type: undefined,
  })

  const [eiQuantity, eiQuantityProps] = eiDefine('quantity')
  const [eiSearchUnit, eiSearchUnitProps] = eiDefine('searchUnitText')
  const [eiAliasId, eiAliasIdProps] = eiDefine('aliasId')
  const [eiReferencePrice, eiReferencePriceProps] = eiDefine('reference_price')
  const [eiBidInterval, eiBidIntervalProps] = eiDefine('bid_interval')
  const [eiBidIntervalType, eiBidIntervalTypeProps] = eiDefine('bid_interval_type')
  const availableUnits = ref<
    Array<{ id: string; name: string; displayName?: string; legacy_alias?: string | null }>
  >([])
  const unitsDataWithAliases = ref<UnitRow[]>([])

  const availableAliases = computed(() => {
    if (!eiSearchUnit.value) return []
    const query = eiSearchUnit.value.trim().toLowerCase()
    const unit = unitsDataWithAliases.value.find(
      (u) => u.name.trim().toLowerCase() === query || u.id === eiSearchUnit.value,
    )
    return unit?.measurement_unit_aliases || []
  })

  const openEditModal = async () => {
    if (!item.value) return
    eiReset({
      values: {
        quantity: Number(item.value.quantity),
        searchUnitText: item.value.measurement_units?.name || '',
        aliasId: item.value.alias_id || null,
        reference_price: item.value.reference_price ? Number(item.value.reference_price) : null,
        bid_interval: item.value.bid_interval != null ? Number(item.value.bid_interval) : undefined,
        bid_interval_type:
          (item.value.bid_interval_type as 'percentage' | 'monetary' | null) ?? undefined,
      },
    })

    // Fetch all units so user can search or suggest new ones
    const unitsData = await fetchUnits()

    if (unitsData) {
      unitsDataWithAliases.value = unitsData
      availableUnits.value = unitsData.map((u) => ({
        ...u,
        displayName: u.legacy_alias ? `${u.name} (Legado: ${u.legacy_alias})` : u.name,
      }))
    }

    editError.value = ''
    isEditing.value = true
  }

  const closeEditModal = () => {
    isEditing.value = false
  }

  const saveItem = eiSubmit(async (values) => {
    isSaving.value = true
    editError.value = ''
    try {
      await updateDemandItemWithDependencies({
        itemId: itemId.value,
        demandId,
        productId: item.value?.product_id || undefined,
        quantity: values.quantity,
        referencePrice: values.reference_price,
        bidInterval: values.bid_interval ?? null,
        bidIntervalType: values.bid_interval_type ?? null,
        finalUnitId: await resolveOrCreateUnit(values.searchUnitText || ''),
        finalAliasId: values.aliasId || null,
      })

      await refresh()
      await invalidateParentDemandItems()
      closeEditModal()
    } catch (err: unknown) {
      editError.value = err instanceof Error ? err.message : String(err)
    } finally {
      isSaving.value = false
    }
  })
  // --- Bids Logic ---
  const { fetchBidsByProduct, addBid, updateBidStatus, removeBid } = useProductBids()
  const { fetchAllActiveSuppliers, createSupplierFast } = useSuppliers()

  const {
    data: bids,
    refresh: refreshBids,
    pending: bidsPending,
  } = useAsyncData(
    () => `item-bids-${itemId.value}`,
    async () => {
      return await fetchBidsByProduct(itemId.value)
    },
    { watch: [itemId] },
  )

  const winningBid = computed(() => getWinningBid(bids.value))

  const getBidPosition = (bidId: string): number | null => {
    if (!bids.value) return null
    const classifiedBids = bids.value.filter((b) => b.status !== 'disqualified')
    const idx = classifiedBids.findIndex((b) => b.id === bidId)
    return idx >= 0 ? idx + 1 : null
  }

  const canManageBidStatus = computed(() => item.value?.demand?.status === 'dispute')

  const canRegisterBids = computed(() => item.value?.demand?.status === 'dispute')

  const canRemoveBid = computed(() => item.value?.demand?.status === 'dispute')

  // --- Execution Status Logic (Post-Homologation) ---
  const isHomologatedOrCompleted = computed(
    () =>
      item.value?.demand?.status === 'homologation' || item.value?.demand?.status === 'completed',
  )

  const isDisputeClosed = computed(() => isHomologatedOrCompleted.value)

  const hasExecution = computed(() => isHomologatedOrCompleted.value && !!winningBid.value)

  const currentExecutionStatus = computed<DemandItemExecutionStatus>(() => {
    return (item.value?.execution_status || 'homologated') as DemandItemExecutionStatus
  })

  const {
    data: statusHistory,
    refresh: refreshStatusHistory,
    pending: statusHistoryPending,
  } = useAsyncData(
    () => `item-status-history-${itemId.value}`,
    async () => {
      if (!itemId.value) return []
      return await fetchDemandItemStatusHistory(itemId.value)
    },
    { watch: [itemId] },
  )

  const isExecutionStatusModalOpen = ref(false)

  const openExecutionStatusModal = () => {
    isExecutionStatusModalOpen.value = true
  }

  const handleExecutionStatusSaved = async () => {
    await refresh()
    await refreshStatusHistory()
  }

  const getStepStatus = (statusStep: DemandItemExecutionStatus) => {
    if (currentExecutionStatus.value === 'error') {
      return 'error'
    }
    const flow = DEMAND_ITEM_EXECUTION_FLOW
    const currentIndex = flow.indexOf(currentExecutionStatus.value)
    const stepIndex = flow.indexOf(statusStep)
    if (stepIndex < currentIndex) return 'completed'
    if (stepIndex === currentIndex) return 'current'
    return 'pending'
  }

  const suppliers = ref<SupplierRow[]>([])
  const fetchSuppliersList = async () => {
    const list = await fetchAllActiveSuppliers()
    suppliers.value = list
  }

  onMounted(async () => {
    await Promise.all([fetchSuppliersList(), refresh(), refreshBids()])
  })

  const isBidModalOpen = ref(false)
  const isBidSaving = ref(false)
  const isBidSavingAndContinuing = ref(false)
  const bidError = ref('')

  const isBatchBidModalOpen = ref(false)

  const openBatchBidModal = () => {
    if (!canRegisterBids.value) {
      toast.warning('O registro de lances é permitido apenas durante a fase de Disputa.')
      return
    }
    isBatchBidModalOpen.value = true
  }

  const handleBatchBidsSaved = async () => {
    await refreshBids()
    await invalidateParentDemandItems()
    await fetchSuppliersList()
  }

  // Disqualification Modal State
  const isDisqualifyModalOpen = ref(false)
  const isStatusUpdating = ref(false)
  const statusUpdateError = ref('')
  const disqualificationReason = ref('')
  const selectedBidForStatus = ref<{
    id: string
    amount: number
    supplierName: string
  } | null>(null)

  const invalidateParentDemandItems = async () => {
    try {
      await refreshDemandItems()
    } catch {
      // NuxtApp context might not be active in isolated unit test environments
    }
  }

  const openDisqualifyModal = (bid: {
    id: string
    amount: number
    disqualification_reason?: string | null
    suppliers?: { company_name?: string } | null
  }) => {
    selectedBidForStatus.value = {
      id: bid.id,
      amount: bid.amount,
      supplierName: bid.suppliers?.company_name || 'Fornecedor',
    }
    disqualificationReason.value = bid.disqualification_reason || ''
    statusUpdateError.value = ''
    isDisqualifyModalOpen.value = true
  }

  const closeDisqualifyModal = () => {
    isDisqualifyModalOpen.value = false
    selectedBidForStatus.value = null
    disqualificationReason.value = ''
    statusUpdateError.value = ''
  }

  const confirmDisqualifyBid = async () => {
    if (!selectedBidForStatus.value) return
    isStatusUpdating.value = true
    statusUpdateError.value = ''
    try {
      await updateBidStatus(
        selectedBidForStatus.value.id,
        'disqualified',
        disqualificationReason.value,
      )
      await refreshBids()
      await invalidateParentDemandItems()
      closeDisqualifyModal()
    } catch (err: unknown) {
      statusUpdateError.value = err instanceof Error ? err.message : String(err)
    } finally {
      isStatusUpdating.value = false
    }
  }

  const isBidAboveReference = (bidAmount: number | string): boolean => {
    const refPrice = item.value?.reference_price
    if (refPrice == null) return false
    const numRef = Number(refPrice)
    if (Number.isNaN(numRef) || numRef <= 0) return false
    return Math.round(Number(bidAmount) * 10000) > Math.round(numRef * 10000)
  }

  const handleClassifyBid = async (bid: { id: string; amount: number | string } | string) => {
    const bidId = typeof bid === 'string' ? bid : bid.id
    const bidAmount =
      typeof bid === 'object' ? bid.amount : (bids.value?.find((b) => b.id === bidId)?.amount ?? 0)

    if (isBidAboveReference(bidAmount)) {
      toast.error('Não é possível classificar um lance com valor superior ao valor referencial.')
      return
    }

    isStatusUpdating.value = true
    try {
      await updateBidStatus(bidId, 'classified', null)
      await refreshBids()
      await invalidateParentDemandItems()
    } catch (err: unknown) {
      console.error('Erro ao classificar lance', err)
    } finally {
      isStatusUpdating.value = false
    }
  }

  // Bid form state
  const {
    errors: bidErrors,
    defineField: bidDefine,
    resetForm: bidReset,
    handleSubmit: bidSubmit,
  } = useZodForm(demandBidFormSchema, {
    isNewSupplier: false,
    supplierId: null,
    newSupplierCnpj: '',
    newSupplierName: '',
    newSupplierEmail: '',
    amount: '' as unknown as number,
  })

  const [bidIsNew, bidIsNewProps] = bidDefine('isNewSupplier')
  const [bidSupplierId, bidSupplierIdProps] = bidDefine('supplierId')
  const [bidCnpj, bidCnpjProps] = bidDefine('newSupplierCnpj')
  const [bidName, bidNameProps] = bidDefine('newSupplierName')
  const [bidEmail, bidEmailProps] = bidDefine('newSupplierEmail')
  const [bidAmount, bidAmountProps] = bidDefine('amount')

  const toast = useToast()
  const supplierAutocompleteRef = ref<{ focus?: () => void; $el?: HTMLElement } | null>(null)
  const lastSubmittedBidInfo = ref<{ supplierName: string; amount: number } | null>(null)

  const latestRegisteredBid = computed(() => {
    if (!bids.value || bids.value.length === 0) return null
    return (
      [...bids.value].sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0
        return dateB - dateA
      })[0] || null
    )
  })

  const latestBidDisplay = computed(() => {
    if (lastSubmittedBidInfo.value) {
      return lastSubmittedBidInfo.value
    }
    if (latestRegisteredBid.value) {
      return {
        supplierName: latestRegisteredBid.value.suppliers?.company_name || 'Fornecedor',
        amount: Number(latestRegisteredBid.value.amount),
      }
    }
    return null
  })

  const getSupplierOption = (item: unknown): SupplierRow | null => {
    if (!item || typeof item !== 'object') return null
    if ('raw' in item && item.raw && typeof item.raw === 'object') {
      return item.raw as SupplierRow
    }
    return item as SupplierRow
  }

  const getSupplierTitle = (supplierItem: unknown, itemProps?: Record<string, unknown>): string => {
    const supplier = getSupplierOption(supplierItem)
    if (supplier?.company_name) return supplier.company_name
    if (itemProps?.title && typeof itemProps.title === 'string') return itemProps.title
    return ''
  }

  const getSupplierSubtitle = (supplierItem: unknown): string | undefined => {
    const supplier = getSupplierOption(supplierItem)
    if (supplier?.cnpj) {
      const info = getCnpjEstablishmentInfo(supplier.cnpj)
      const base = info ? `${formatCnpj(supplier.cnpj)} • ${info.label}` : formatCnpj(supplier.cnpj)
      if (supplier.former_company_names && supplier.former_company_names.length > 0) {
        return `${base} • Antes: ${supplier.former_company_names.join(', ')}`
      }
      return base
    }
    return undefined
  }

  const suppliersByRootMap = computed(() => buildCnpjRootCountMap(suppliers.value))

  const hasMultipleEstablishments = (cnpj: string | null | undefined): boolean => {
    const root = getCnpjRoot(cnpj)
    if (!root) return false
    return (suppliersByRootMap.value.get(root)?.length ?? 0) > 1
  }

  const getSupplierEstablishmentInfo = (supplierItem: unknown) => {
    const supplier = getSupplierOption(supplierItem)
    return getCnpjEstablishmentInfo(supplier?.cnpj)
  }

  const selectedBidSupplier = computed(
    () => suppliers.value.find((s) => s.id === bidSupplierId.value) || null,
  )

  const bidSupplierNameSnapshot = ref('')

  watch(selectedBidSupplier, (sup) => {
    bidSupplierNameSnapshot.value = sup?.company_name || ''
  })

  const selectedBidSupplierInfo = computed(() =>
    getCnpjEstablishmentInfo(selectedBidSupplier.value?.cnpj),
  )

  const selectedBidSupplierSiblings = computed(() => {
    if (!selectedBidSupplier.value) return []
    return findSameRootSuppliers(selectedBidSupplier.value.cnpj, suppliers.value, {
      excludeId: selectedBidSupplier.value.id,
    })
  })

  const demandParticipatingSupplierIds = computed(() => {
    const ids = new Set<string>()
    for (const demandItem of demandItems.value || []) {
      for (const bid of demandItem.demand_product_bids || []) {
        if (bid.supplier_id) ids.add(bid.supplier_id)
      }
    }
    for (const bid of bids.value || []) {
      if (bid.supplier_id) ids.add(bid.supplier_id)
    }
    return ids
  })

  const siblingsAlreadyInDemand = computed(() =>
    selectedBidSupplierSiblings.value.filter((s) => demandParticipatingSupplierIds.value.has(s.id)),
  )

  const newBidExactSupplierMatch = computed(() => {
    const clean = cleanCnpjDigits(bidCnpj.value)
    if (clean.length !== 14) return null
    return suppliers.value.find((s) => cleanCnpjDigits(s.cnpj) === clean) || null
  })

  const newBidSameRootSuppliers = computed(() => {
    if (!bidCnpj.value || cleanCnpjDigits(bidCnpj.value).length < 8) return []
    return findSameRootSuppliers(bidCnpj.value, suppliers.value, {
      excludeExactCnpj: true,
    })
  })

  const switchBidSupplierTo = (targetSupplierId: string) => {
    bidIsNew.value = false
    bidSupplierId.value = targetSupplierId
  }

  const copyFromRelatedSupplierInBid = (related: SupplierRow) => {
    bidName.value = related.company_name
    if (!bidEmail.value && related.email) {
      bidEmail.value = related.email
    }
  }

  const focusSupplierField = async () => {
    await nextTick()
    setTimeout(() => {
      if (supplierAutocompleteRef.value) {
        if (typeof supplierAutocompleteRef.value.focus === 'function') {
          supplierAutocompleteRef.value.focus()
        }
        const input = supplierAutocompleteRef.value.$el?.querySelector?.('input')
        input?.focus?.()
      }
    }, 50)
  }

  const openBidModal = async () => {
    if (!canRegisterBids.value) {
      bidError.value = 'O registro de lances é permitido apenas durante a fase de Disputa.'
      return
    }
    lastSubmittedBidInfo.value = null
    bidSupplierNameSnapshot.value = ''
    bidReset({
      values: {
        isNewSupplier: false,
        supplierId: null,
        newSupplierCnpj: '',
        newSupplierName: '',
        newSupplierEmail: '',
        amount: '' as unknown as number,
      },
    })
    bidError.value = ''
    isBidModalOpen.value = true
    await focusSupplierField()
  }

  const handleBidModalKeyDown = async (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      if (!isBidSaving.value && !isBidSavingAndContinuing.value) {
        await saveBid(true)
      }
    }
  }

  const handleAmountKeyDown = async (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      if (!isBidSaving.value && !isBidSavingAndContinuing.value) {
        await saveBid(false)
      }
    }
  }

  const closeBidModal = () => {
    isBidModalOpen.value = false
  }

  const executeSaveBid = async (values: DemandBidFormInput, keepOpen: boolean) => {
    if (!canRegisterBids.value) {
      bidError.value = 'O registro de lances é permitido apenas durante a fase de Disputa.'
      return
    }
    if (keepOpen) {
      isBidSavingAndContinuing.value = true
    } else {
      isBidSaving.value = true
    }
    bidError.value = ''
    try {
      let finalSupplierId = values.supplierId
      if (values.isNewSupplier) {
        const sup = await createSupplierFast({
          cnpj: values.newSupplierCnpj!,
          name: values.newSupplierName!,
          email: values.newSupplierEmail || undefined,
        })
        finalSupplierId = sup.id
        await fetchSuppliersList()
      }

      const customSnapshot = values.isNewSupplier
        ? values.newSupplierName?.trim() || null
        : bidSupplierNameSnapshot.value?.trim() || null

      await addBid(itemId.value, finalSupplierId!, values.amount, {
        referencePrice: item.value?.reference_price,
        supplierNameSnapshot: customSnapshot,
      })
      await refreshBids()
      await invalidateParentDemandItems()
      toast.success('Lance registrado com sucesso!')

      let registeredSupplierName = ''
      if (values.isNewSupplier) {
        registeredSupplierName = values.newSupplierName || 'Fornecedor'
      } else {
        const found = suppliers.value.find((s) => s.id === finalSupplierId)
        registeredSupplierName = customSnapshot || found?.company_name || 'Fornecedor'
      }
      lastSubmittedBidInfo.value = {
        supplierName: registeredSupplierName,
        amount: Number(values.amount),
      }

      if (keepOpen) {
        bidReset({
          values: {
            isNewSupplier: false,
            supplierId: null,
            newSupplierCnpj: '',
            newSupplierName: '',
            newSupplierEmail: '',
            amount: '' as unknown as number,
          },
        })
        await focusSupplierField()
      } else {
        closeBidModal()
      }
    } catch (err: unknown) {
      bidError.value = err instanceof Error ? err.message : String(err)
    } finally {
      isBidSaving.value = false
      isBidSavingAndContinuing.value = false
    }
  }

  const saveBid = (keepOpen = false) => bidSubmit((values) => executeSaveBid(values, keepOpen))()

  const confirmRemoveBid = async (bidId: string) => {
    if (!canRemoveBid.value) {
      toast.warning('Não é possível remover lances após o encerramento da fase de disputa.')
      return
    }
    if (!(await toast.confirm('Deseja realmente remover este lance?'))) return
    try {
      await removeBid(bidId)
      await refreshBids()
      await invalidateParentDemandItems()
      toast.success('Lance removido com sucesso.')
    } catch (err) {
      console.error('Erro ao remover lance', err)
      toast.error('Erro ao remover lance.')
    }
  }

  const goBackToDemand = () => {
    router.push({ path: APP_ROUTES.demands.detail(demandId), query: { tab: 'items' } })
  }

  watch(itemId, () => {
    isEditing.value = false
    isBidModalOpen.value = false
    isDisqualifyModalOpen.value = false
    isExecutionStatusModalOpen.value = false
    editError.value = ''
    bidError.value = ''
    lastSubmittedBidInfo.value = null
  })
</script>

<template>
  <UiContainer>
    <!-- Barra Superior de Navegação -->
    <div class="mb-4 d-flex align-center justify-space-between flex-wrap ga-2">
      <UiButton prepend-icon="arrowLeft" variant="ghost" @click="goBackToDemand">
        Voltar para a Demanda
      </UiButton>

      <!-- Navegação Entre Produtos da Demanda -->
      <div v-if="demandItems && demandItems.length > 1" class="d-flex align-center ga-2">
        <UiChip color="primary" size="sm" variant="soft">
          Item {{ currentItemIndex + 1 }} de {{ demandItems.length }}
        </UiChip>
        <UiButton
          :disabled="!previousItem"
          prepend-icon="arrowLeft"
          size="sm"
          :title="previousItem ? `Anterior: ${previousItemName}` : 'Primeiro produto'"
          variant="outline"
          @click="goToItem(previousItem?.id)"
        >
          Anterior
        </UiButton>
        <UiButton
          append-icon="arrowRight"
          :disabled="!nextItem"
          size="sm"
          :title="nextItem ? `Próximo: ${nextItemName}` : 'Último produto'"
          variant="outline"
          @click="goToItem(nextItem?.id)"
        >
          Próximo
        </UiButton>
      </div>
    </div>

    <!-- Indicador de Carregamento -->
    <div v-if="pending" class="text-center py-10">
      <UiProgressCircular color="primary" indeterminate size="48" width="3" />
    </div>

    <template v-else-if="item">
      <!-- Card Principal de Identificação e Métricas do Item -->
      <UiCard class="mb-4" transparent-header>
        <template #header>
          <div class="d-flex flex-wrap align-center justify-space-between w-100 ga-3">
            <div class="d-flex flex-wrap align-center ga-2">
              <span class="text-h6 font-weight-bold text-wrap">
                {{ item.product_name_snapshot || item.product?.name || 'Produto' }}
              </span>
              <UiActionButton
                action="view"
                icon="externalLink"
                :to="APP_ROUTES.products.detail(item.product?.id || '')"
                tooltip="Ver Cadastro Original do Produto"
              />
              <UiChip
                v-if="item.product?.cat_bec"
                append-icon="externalLink"
                color="secondary"
                :href="getBecProductUrl(item.product.cat_bec)"
                rel="noopener noreferrer"
                size="sm"
                target="_blank"
                title="Abrir no catálogo BEC"
                variant="soft"
              >
                BEC: {{ item.product.cat_bec }}
              </UiChip>
              <UiChip v-if="item.product?.cat_mat" color="secondary" size="sm" variant="soft">
                CATMAT: {{ item.product.cat_mat }}
              </UiChip>
              <UiChip color="primary" size="sm" variant="solid">
                {{ item.unit_name_snapshot || item.measurement_units?.name || 'Unidade' }}
              </UiChip>
              <UiChip
                v-if="item.alias_name_snapshot || item.measurement_unit_aliases?.name"
                color="info"
                size="sm"
                variant="soft"
              >
                {{
                  item.alias_code_snapshot || item.measurement_unit_aliases?.code
                    ? `${item.alias_code_snapshot || item.measurement_unit_aliases?.code} - `
                    : ''
                }}{{ item.alias_name_snapshot || item.measurement_unit_aliases?.name }}
              </UiChip>
              <UiChip
                v-if="item.product?.product_classes?.name"
                color="blue-grey"
                size="sm"
                variant="soft"
              >
                Classe: {{ item.product.product_classes.name }}
              </UiChip>
            </div>

            <div>
              <UiButton
                v-if="item?.demand?.status === 'planning' || item?.demand?.status === 'quotation'"
                color="primary"
                prepend-icon="edit"
                size="sm"
                variant="soft"
                @click="openEditModal"
              >
                Editar Item
              </UiButton>
            </div>
          </div>
        </template>

        <div class="pa-4">
          <!-- Grid de Métricas Principais -->
          <UiRow density="compact">
            <!-- Métrica 1: Quantidade -->
            <UiCol cols="6" sm="3">
              <UiCard class="h-100" variant="outline">
                <div class="pa-3">
                  <div class="text-caption text-grey text-uppercase font-weight-medium">
                    Quantidade
                  </div>
                  <div class="text-h6 font-weight-bold text-primary mt-1">
                    {{ item.quantity }}
                  </div>
                  <div class="text-caption text-medium-emphasis">
                    {{ item.unit_name_snapshot || item.measurement_units?.name || 'unidades' }}
                  </div>
                </div>
              </UiCard>
            </UiCol>

            <!-- Métrica 2: Preço de Referência Unitário -->
            <UiCol cols="6" sm="3">
              <UiCard class="h-100" variant="outline">
                <div class="pa-3">
                  <div class="text-caption text-grey text-uppercase font-weight-medium">
                    Preço de Referência
                  </div>
                  <div class="text-h6 font-weight-bold text-high-emphasis mt-1">
                    {{ item.reference_price ? formatUnitPrice(item.reference_price) : '-' }}
                  </div>
                  <div class="text-caption text-medium-emphasis">Valor unitário estimado</div>
                </div>
              </UiCard>
            </UiCol>

            <!-- Métrica 3: Total Estimado -->
            <UiCol cols="6" sm="3">
              <UiCard class="h-100" variant="outline">
                <div class="pa-3">
                  <div class="text-caption text-grey text-uppercase font-weight-medium">
                    Total Estimado
                  </div>
                  <div class="text-h6 font-weight-bold text-teal mt-1">
                    {{ totalReferenceAmount > 0 ? formatCurrency(totalReferenceAmount) : '-' }}
                  </div>
                  <div class="text-caption text-medium-emphasis">Qtd. × Preço unitário</div>
                </div>
              </UiCard>
            </UiCol>

            <!-- Métrica 4: Intervalo entre Lances -->
            <UiCol cols="6" sm="3">
              <UiCard class="h-100" variant="outline">
                <div class="pa-3">
                  <div class="text-caption text-grey text-uppercase font-weight-medium">
                    Intervalo de Lances
                  </div>
                  <div
                    v-if="item.bid_interval == null || !item.bid_interval_type"
                    class="text-body-1 font-weight-bold text-error mt-1"
                  >
                    Não informado
                  </div>
                  <div v-else class="text-h6 font-weight-bold text-high-emphasis mt-1">
                    {{
                      item.bid_interval_type === 'percentage'
                        ? `${item.bid_interval}%`
                        : formatUnitPrice(item.bid_interval)
                    }}
                  </div>
                  <div class="text-caption text-medium-emphasis">
                    {{
                      item.bid_interval_type === 'percentage'
                        ? 'Decréscimo percentual'
                        : item.bid_interval_type === 'monetary'
                          ? 'Decréscimo em reais'
                          : 'Obrigatório para disputa'
                    }}
                  </div>
                </div>
              </UiCard>
            </UiCol>
          </UiRow>

          <!-- Características do Produto -->
          <div
            v-if="
              item.product &&
              'product_characteristics' in item.product &&
              Array.isArray(item.product.product_characteristics) &&
              item.product.product_characteristics.length > 0
            "
            class="mt-4 pa-3 rounded-lg bg-surface-variant"
          >
            <div class="d-flex align-center ga-2 mb-2">
              <UiIcon color="teal" name="categories" size="16" />
              <span class="text-caption font-weight-bold text-medium-emphasis text-uppercase">
                Características do Produto
              </span>
            </div>
            <div class="d-flex flex-wrap ga-2">
              <UiChip
                v-for="char in item.product.product_characteristics"
                :key="char.id"
                :color="char.key?.is_pending ? 'warning' : 'teal'"
                label
                size="sm"
                variant="soft"
              >
                <strong>{{ char.key?.name || 'Característica' }}:</strong>&nbsp;{{ char.value }}
              </UiChip>
            </div>
          </div>

          <!-- Metadados Discretos no Rodapé do Card -->
          <div
            class="d-flex align-center justify-space-between flex-wrap ga-2 mt-4 pt-3 border-t text-caption text-medium-emphasis"
          >
            <span>
              Adicionado em:
              {{ item.created_at ? new Date(item.created_at).toLocaleString('pt-BR') : '-' }}
            </span>
            <span class="font-monospace text-grey">ID: {{ item.id }}</span>
          </div>
        </div>
      </UiCard>

      <!-- Card de Acompanhamento da Execução (Pós-Homologação) -->
      <UiCard v-if="hasExecution" class="mb-4" variant="outline">
        <template #header>
          <div class="d-flex justify-space-between align-center w-100 flex-wrap ga-2">
            <div class="d-flex align-center flex-wrap ga-2">
              <span class="font-weight-bold">Acompanhamento da Execução</span>
              <UiChip
                :color="DEMAND_ITEM_EXECUTION_STATUS_COLORS[currentExecutionStatus]"
                size="sm"
                variant="flat"
              >
                <UiIcon
                  :name="DEMAND_ITEM_EXECUTION_STATUS_ICONS[currentExecutionStatus]"
                  size="14"
                  start
                />
                {{ DEMAND_ITEM_EXECUTION_STATUS_LABELS[currentExecutionStatus] }}
              </UiChip>
              <NuxtLink
                v-if="item?.commitment_number"
                class="text-decoration-none"
                :to="APP_ROUTES.commitments.detail(item.commitment_number)"
              >
                <UiChip
                  class="font-weight-medium font-monospace cursor-pointer"
                  color="purple"
                  size="sm"
                  title="Abrir página da Nota de Empenho"
                  variant="outline"
                >
                  <UiIcon name="document" size="14" start />
                  Empenho: {{ item.commitment_number }}
                </UiChip>
              </NuxtLink>
            </div>
            <div class="d-flex align-center flex-wrap ga-2">
              <UiButton
                v-if="item?.commitment_number"
                color="indigo"
                prepend-icon="externalLink"
                size="sm"
                :to="APP_ROUTES.commitments.detail(item.commitment_number)"
                variant="soft"
              >
                Gerenciar NE (NL / PD / OB)
              </UiButton>
              <UiButton
                color="primary"
                prepend-icon="editOutline"
                size="sm"
                @click="openExecutionStatusModal"
              >
                Atualizar Status
              </UiButton>
            </div>
          </div>
        </template>

        <!-- Alerta em caso de erro -->
        <UiAlert
          v-if="currentExecutionStatus === 'error'"
          class="mb-4"
          size="sm"
          type="error"
          variant="soft"
        >
          <div class="font-weight-bold mb-1">Pendência / Erro Registrado:</div>
          <div>{{ item?.execution_error_details || 'Nenhum detalhe informado.' }}</div>
        </UiAlert>

        <!-- Fluxo Sequencial de Execução -->
        <div class="mb-4 pa-3 rounded-lg bg-surface-variant">
          <div class="text-caption font-weight-bold mb-2 text-medium-emphasis text-uppercase">
            Fluxo de Execução
          </div>
          <div class="d-flex flex-wrap align-center ga-2">
            <template v-for="(step, idx) in DEMAND_ITEM_EXECUTION_FLOW" :key="step">
              <div class="d-flex align-center ga-1">
                <UiChip
                  :color="
                    getStepStatus(step) === 'completed'
                      ? 'success'
                      : getStepStatus(step) === 'current'
                        ? DEMAND_ITEM_EXECUTION_STATUS_COLORS[step]
                        : 'default'
                  "
                  size="xs"
                  :variant="getStepStatus(step) === 'current' ? 'solid' : 'soft'"
                >
                  <UiIcon v-if="getStepStatus(step) === 'completed'" name="check" size="12" start />
                  <span class="font-weight-medium">
                    {{ idx + 1 }}. {{ DEMAND_ITEM_EXECUTION_STATUS_LABELS[step] }}
                  </span>
                </UiChip>
                <UiIcon
                  v-if="idx < DEMAND_ITEM_EXECUTION_FLOW.length - 1"
                  class="text-medium-emphasis"
                  name="next"
                  size="14"
                />
              </div>
            </template>
          </div>
        </div>

        <!-- Histórico de Transições -->
        <div class="mt-4">
          <div class="text-subtitle-2 font-weight-bold mb-3">Histórico de Transições</div>

          <div v-if="statusHistoryPending" class="text-center py-4">
            <UiProgressCircular color="primary" indeterminate size="24" />
          </div>

          <div
            v-else-if="!statusHistory || statusHistory.length === 0"
            class="text-body-2 text-medium-emphasis text-center py-3"
          >
            Nenhuma alteração de status registrada no histórico ainda.
          </div>

          <UiTimeline v-else density="compact" side="end">
            <UiTimelineItem
              v-for="entry in statusHistory"
              :key="entry.id"
              :dot-color="DEMAND_ITEM_EXECUTION_STATUS_COLORS[entry.status]"
              size="x-small"
            >
              <div class="d-flex flex-column ga-1">
                <div class="d-flex align-center flex-wrap ga-2">
                  <UiChip
                    :color="DEMAND_ITEM_EXECUTION_STATUS_COLORS[entry.status]"
                    size="xs"
                    variant="flat"
                  >
                    <UiIcon
                      :name="DEMAND_ITEM_EXECUTION_STATUS_ICONS[entry.status]"
                      size="12"
                      start
                    />
                    {{ DEMAND_ITEM_EXECUTION_STATUS_LABELS[entry.status] }}
                  </UiChip>
                  <UiChip
                    v-if="entry.commitment_number"
                    class="font-weight-medium font-monospace"
                    color="purple"
                    size="xs"
                    variant="outlined"
                  >
                    <UiIcon name="document" size="10" start />
                    Empenho: {{ entry.commitment_number }}
                  </UiChip>
                  <span class="text-caption text-medium-emphasis">
                    {{ new Date(entry.created_at).toLocaleString('pt-BR') }}
                  </span>
                  <span v-if="entry.profiles?.name" class="text-caption text-medium-emphasis">
                    • por <strong>{{ entry.profiles.name }}</strong>
                  </span>
                </div>

                <div
                  v-if="entry.status === 'error' && entry.error_details"
                  class="text-caption text-error font-weight-medium border rounded pa-2 mt-1"
                >
                  <strong>Erro especificado:</strong> {{ entry.error_details }}
                </div>

                <div v-if="entry.observation" class="text-caption text-high-emphasis mt-1">
                  {{ entry.observation }}
                </div>
              </div>
            </UiTimelineItem>
          </UiTimeline>
        </div>
      </UiCard>

      <!-- Card de Lances Recebidos (Largura Total) -->
      <UiCard class="mb-4" variant="outline">
        <template #header>
          <div class="d-flex justify-space-between align-center w-100 flex-wrap ga-2">
            <div class="d-flex align-center ga-2">
              <span class="font-weight-bold">Lances Recebidos</span>
              <UiChip v-if="bids && bids.length > 0" color="primary" size="xs" variant="soft">
                {{ bids.length }} {{ bids.length === 1 ? 'lance' : 'lances' }}
              </UiChip>
            </div>
            <div class="d-flex align-center ga-2 flex-wrap">
              <UiChip
                v-if="item?.demand?.status === 'quotation'"
                color="warning"
                size="sm"
                variant="soft"
              >
                Lances permitidos apenas na Disputa
              </UiChip>
              <UiChip
                v-else-if="item?.demand?.status !== 'dispute'"
                color="info"
                size="sm"
                variant="soft"
              >
                Disputa finalizada (Somente leitura)
              </UiChip>
              <UiButton
                v-if="canRegisterBids"
                color="primary"
                prepend-icon="playlistAdd"
                size="sm"
                variant="outlined"
                @click="openBatchBidModal"
              >
                Lances em Lote
              </UiButton>
              <UiButton
                v-if="canRegisterBids"
                color="primary"
                prepend-icon="add"
                size="sm"
                @click="openBidModal"
              >
                Registrar Lance
              </UiButton>
            </div>
          </div>
        </template>

        <div v-if="bidsPending" class="text-center py-4">
          <UiProgressCircular color="primary" indeterminate size="32" />
        </div>

        <UiTable
          v-else
          :headers="[
            { text: 'Pos.', value: 'pos', align: 'center', sortable: false },
            { text: 'Fornecedor', value: 'supplier' },
            { text: 'Status', value: 'status', align: 'center' },
            { text: 'Valor do Lance', value: 'amount', align: 'right' },
            { text: 'Ações', value: 'actions', align: 'center', sortable: false },
          ]"
          :items="bids || []"
        >
          <template #empty>
            <div class="text-body-2 text-grey text-center py-4">
              Nenhum lance registrado para este item ainda.
            </div>
          </template>

          <template #item-pos="{ item: bid }">
            <UiChip
              v-if="getBidPosition(bid.id) !== null"
              :color="getBidPosition(bid.id) === 1 ? 'success' : 'default'"
              size="sm"
            >
              {{ getBidPosition(bid.id) }}º
            </UiChip>
            <span v-else class="text-grey">-</span>
          </template>

          <template #item-supplier="{ item: bid }">
            <div class="font-weight-bold">
              {{ bid.supplier_name_snapshot || bid.suppliers?.company_name }}
            </div>
            <div
              v-if="
                bid.supplier_name_snapshot &&
                bid.suppliers?.company_name &&
                bid.supplier_name_snapshot !== bid.suppliers.company_name
              "
              class="text-caption text-medium-emphasis"
            >
              Razão Social atual: <strong>{{ bid.suppliers.company_name }}</strong>
            </div>
            <div class="d-flex align-center flex-wrap ga-1 text-caption text-grey">
              <span>{{ formatCnpj(bid.suppliers?.cnpj) }}</span>
              <UiChip
                v-if="getCnpjEstablishmentInfo(bid.suppliers?.cnpj)"
                :color="
                  getCnpjEstablishmentInfo(bid.suppliers?.cnpj)?.isBranch ? 'warning' : 'default'
                "
                size="xs"
                variant="soft"
              >
                {{ getCnpjEstablishmentInfo(bid.suppliers?.cnpj)?.badgeLabel }}
              </UiChip>
              <UiCopyButton
                v-if="bid.suppliers?.cnpj"
                clean-digits-only
                color="secondary"
                size="xs"
                success-message="CNPJ copiado!"
                tooltip="Copiar CNPJ (apenas números)"
                :value="bid.suppliers?.cnpj"
              />
            </div>
          </template>

          <template #item-status="{ item: bid }">
            <div class="d-flex flex-column align-center">
              <UiChip
                :color="
                  getBidStatusColor(bid.status, {
                    isWinning: winningBid?.id === bid.id,
                    isDisputeClosed,
                  })
                "
                size="sm"
                variant="soft"
              >
                {{
                  formatBidStatus(bid.status, {
                    isWinning: winningBid?.id === bid.id,
                    isDisputeClosed,
                  })
                }}
              </UiChip>
              <div
                v-if="bid.status === 'disqualified' && bid.disqualification_reason"
                class="text-caption text-error mt-1 text-center"
              >
                {{ bid.disqualification_reason }}
              </div>
            </div>
          </template>

          <template #item-amount="{ item: bid }">
            <div
              class="font-weight-bold"
              :class="{
                'text-success': winningBid && winningBid.id === bid.id,
                'text-decoration-line-through text-grey': bid.status === 'disqualified',
              }"
            >
              {{ formatUnitPrice(bid.amount) }}
            </div>
          </template>

          <template #item-actions="{ item: bid }">
            <div class="d-flex align-center justify-center ga-1">
              <UiActionButton
                v-if="canManageBidStatus && bid.status !== 'disqualified'"
                action="disqualify"
                :disabled="isStatusUpdating"
                tooltip="Desclassificar Lance"
                @click="openDisqualifyModal(bid)"
              />
              <UiActionButton
                v-if="canManageBidStatus && bid.status === 'disqualified'"
                action="classify"
                :disabled="isStatusUpdating || isBidAboveReference(bid.amount)"
                :tooltip="
                  isBidAboveReference(bid.amount)
                    ? 'Não é possível classificar lance acima do valor referencial'
                    : 'Classificar Lance'
                "
                @click="handleClassifyBid(bid)"
              />
              <UiActionButton
                v-if="canRemoveBid"
                action="delete"
                tooltip="Remover Lance"
                @click="confirmRemoveBid(bid.id)"
              />
            </div>
          </template>
        </UiTable>
      </UiCard>
    </template>

    <!-- Navegação de Rodapé Entre Produtos -->
    <div
      v-if="demandItems && demandItems.length > 1"
      class="mt-6 pt-4 d-flex justify-space-between align-center border-t"
    >
      <UiButton
        :disabled="!previousItem"
        prepend-icon="arrowLeft"
        size="md"
        variant="outline"
        @click="goToItem(previousItem?.id)"
      >
        <span class="d-none d-sm-inline">{{ previousItem ? previousItemName : 'Anterior' }}</span>
        <span class="d-inline d-sm-none">Anterior</span>
      </UiButton>

      <span class="text-caption text-medium-emphasis">
        {{ currentItemIndex + 1 }} de {{ demandItems.length }} produtos
      </span>

      <UiButton
        append-icon="arrowRight"
        :disabled="!nextItem"
        size="md"
        variant="outline"
        @click="goToItem(nextItem?.id)"
      >
        <span class="d-none d-sm-inline">{{ nextItem ? nextItemName : 'Próximo' }}</span>
        <span class="d-inline d-sm-none">Próximo</span>
      </UiButton>
    </div>

    <!-- Modal Editar Item -->
    <UiModal
      v-model="isEditing"
      max-width="500px"
      title="Editar Item da Demanda"
      transparent-header
    >
      <UiAlert v-if="editError" class="mb-4" size="sm" type="error" variant="soft">
        {{ editError }}
      </UiAlert>

      <UiInput
        v-model.number="eiQuantity"
        v-bind="eiQuantityProps"
        :error-messages="eiErrors.quantity"
        label="Quantidade"
        type="number"
      />

      <UiInput
        v-model="eiReferencePrice"
        v-bind="eiReferencePriceProps"
        :error-messages="eiErrors.reference_price"
        inputmode="decimal"
        label="Valor Referencial (R$)"
        placeholder="0,0000"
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
        v-model="eiSearchUnit"
        v-bind="eiSearchUnitProps"
        class="mb-4"
        :error-messages="eiErrors.searchUnitText"
        :items="availableUnits"
      />

      <UiAutocomplete
        v-if="availableAliases.length > 0"
        v-model="eiAliasId"
        v-bind="eiAliasIdProps"
        class="mb-4"
        clearable
        :error-messages="eiErrors.aliasId"
        :item-title="(item: Record<string, unknown>) => `${item.code} - ${item.name}`"
        item-value="id"
        :items="availableAliases"
        label="Registro Alternativo (Alias)"
        placeholder="Selecione o registro alternativo..."
        size="md"
        variant="outline"
      />

      <template #actions>
        <UiButton :disabled="isSaving" variant="ghost" @click="closeEditModal">Cancelar</UiButton>
        <UiButton color="primary" :loading="isSaving" @click="saveItem"> Salvar </UiButton>
      </template>
    </UiModal>
    <!-- Modal Registrar Lance -->
    <UiModal
      v-model="isBidModalOpen"
      max-width="620px"
      title="Registrar Lance do Fornecedor"
      transparent-header
    >
      <div @keydown="handleBidModalKeyDown">
        <!-- Contexto do Produto Atual -->
        <UiCard class="mb-4 bg-surface-variant border" rounded="lg" variant="outline">
          <div class="pa-3">
            <div class="d-flex align-center justify-space-between ga-2 mb-2 flex-wrap">
              <div class="d-flex align-center ga-2 min-w-0">
                <UiIcon color="primary" name="product" size="20" />
                <span
                  class="font-weight-bold text-body-1 text-high-emphasis text-truncate"
                  :title="item?.product_name_snapshot || item?.product?.name"
                >
                  {{ item?.product_name_snapshot || item?.product?.name || 'Produto' }}
                </span>
              </div>
              <UiChip v-if="item?.quantity" color="secondary" size="xs" variant="soft">
                Qtd: {{ item.quantity }}
                {{ item.unit_name_snapshot || item.measurement_units?.name || 'un' }}
              </UiChip>
            </div>

            <div class="d-flex flex-wrap align-center ga-4 text-body-2 text-medium-emphasis">
              <div v-if="item?.reference_price != null">
                <span>Preço Ref.: </span>
                <strong class="text-high-emphasis">{{
                  formatUnitPrice(item.reference_price)
                }}</strong>
              </div>
              <div v-if="item?.bid_interval != null && item?.bid_interval_type">
                <span>Intervalo Mín.: </span>
                <strong class="text-high-emphasis">
                  {{
                    item.bid_interval_type === 'percentage'
                      ? `${item.bid_interval}%`
                      : formatUnitPrice(item.bid_interval)
                  }}
                </strong>
              </div>
            </div>
          </div>
        </UiCard>

        <!-- Último Lance Cadastrado para o Produto -->
        <UiCard v-if="latestBidDisplay" class="mb-4 border-info border" rounded="lg" variant="soft">
          <div class="pa-3 d-flex align-center justify-space-between flex-wrap ga-2">
            <div class="d-flex align-center ga-2 min-w-0">
              <UiIcon color="info" name="history" size="18" />
              <div>
                <div class="text-caption text-medium-emphasis font-weight-medium">
                  Último lance cadastrado
                </div>
                <div
                  class="font-weight-bold text-high-emphasis text-truncate"
                  :title="latestBidDisplay.supplierName"
                >
                  {{ latestBidDisplay.supplierName }}
                </div>
              </div>
            </div>
            <div class="text-right">
              <div class="text-caption text-medium-emphasis">Valor</div>
              <div class="text-body-1 font-weight-bold text-primary">
                {{ formatUnitPrice(latestBidDisplay.amount) }}
              </div>
            </div>
          </div>
        </UiCard>

        <UiAlert v-if="bidError" class="mb-4" size="sm" type="error" variant="soft">
          {{ bidError }}
        </UiAlert>

        <UiSwitch
          v-model="bidIsNew"
          v-bind="bidIsNewProps"
          class="mb-4"
          color="primary"
          :error-messages="bidErrors.isNewSupplier"
          hide-details
          label="Fornecedor não está na lista? Cadastrar Novo."
          size="sm"
        ></UiSwitch>

        <!-- Fornecedor Existente -->
        <template v-if="!bidIsNew">
          <UiAutocomplete
            ref="supplierAutocompleteRef"
            v-model="bidSupplierId"
            v-bind="bidSupplierIdProps"
            class="mb-3"
            color="primary"
            :custom-filter="filterSupplierOption"
            :error-messages="bidErrors.supplierId"
            item-title="company_name"
            item-value="id"
            :items="suppliers"
            label="Selecionar Fornecedor*"
            placeholder="Busque pela razão social ou CNPJ..."
            size="md"
            variant="outline"
          >
            <template #item="{ props: itemProps, item: supplierItem }">
              <UiListItem
                v-bind="itemProps"
                :subtitle="getSupplierSubtitle(supplierItem)"
                :title="getSupplierTitle(supplierItem, itemProps)"
              >
                <template #append>
                  <div class="d-flex align-center ga-1">
                    <UiChip
                      v-if="hasMultipleEstablishments(getSupplierOption(supplierItem)?.cnpj)"
                      color="warning"
                      size="xs"
                      variant="solid"
                    >
                      Matriz/Filial
                    </UiChip>
                    <UiChip
                      v-if="getSupplierEstablishmentInfo(supplierItem)"
                      :color="
                        getSupplierEstablishmentInfo(supplierItem)?.isBranch ? 'warning' : 'info'
                      "
                      size="xs"
                      variant="soft"
                    >
                      {{ getSupplierEstablishmentInfo(supplierItem)?.badgeLabel }}
                    </UiChip>
                  </div>
                </template>
              </UiListItem>
            </template>
          </UiAutocomplete>

          <!-- Seleção ou ajuste da Razão Social usada neste certame (Snapshot do Lance) -->
          <div
            v-if="
              selectedBidSupplier &&
              ((selectedBidSupplier.former_company_names &&
                selectedBidSupplier.former_company_names.length > 0) ||
                item?.demand?.is_historical)
            "
            class="mb-3 pa-3 rounded border bg-surface-variant"
          >
            <div class="text-caption font-weight-bold text-medium-emphasis mb-1">
              Razão Social neste Certame (Snapshot do Lance)
            </div>
            <div class="text-caption text-grey mb-2">
              Se esta licitação for antiga e a empresa utilizava outra denominação na época, escolha
              ou informe o nome vigente na disputa:
            </div>
            <UiInput
              v-model="bidSupplierNameSnapshot"
              class="mb-2"
              density="compact"
              hide-details
              label="Razão Social na época desta disputa"
              size="sm"
            />
            <div
              v-if="
                selectedBidSupplier.former_company_names &&
                selectedBidSupplier.former_company_names.length > 0
              "
              class="d-flex flex-wrap align-center ga-1"
            >
              <span class="text-caption text-medium-emphasis">Usar denominação:</span>
              <UiChip
                class="cursor-pointer"
                :color="
                  bidSupplierNameSnapshot === selectedBidSupplier.company_name
                    ? 'primary'
                    : 'default'
                "
                size="xs"
                :variant="
                  bidSupplierNameSnapshot === selectedBidSupplier.company_name ? 'solid' : 'soft'
                "
                @click="bidSupplierNameSnapshot = selectedBidSupplier.company_name"
              >
                Atual: {{ selectedBidSupplier.company_name }}
              </UiChip>
              <UiChip
                v-for="former in selectedBidSupplier.former_company_names"
                :key="former"
                class="cursor-pointer"
                :color="bidSupplierNameSnapshot === former ? 'primary' : 'secondary'"
                size="xs"
                :variant="bidSupplierNameSnapshot === former ? 'solid' : 'soft'"
                @click="bidSupplierNameSnapshot = former"
              >
                Anterior: {{ former }}
              </UiChip>
            </div>
          </div>

          <!-- Alerta Crítico: Outro CNPJ da mesma raiz já utilizado nesta demanda -->
          <UiAlert
            v-if="siblingsAlreadyInDemand.length > 0 && selectedBidSupplier"
            class="mb-3"
            size="sm"
            type="error"
            variant="soft"
          >
            <div class="font-weight-bold mb-1">
              Divergência de Matriz/Filial nesta Demanda ({{
                formatCnpjRoot(selectedBidSupplier.cnpj)
              }})
            </div>
            <div class="text-caption mb-2">
              Você selecionou
              <strong>{{ selectedBidSupplierInfo?.label || 'este estabelecimento' }}</strong>
              ({{ formatCnpj(selectedBidSupplier.cnpj) }}), mas outro CNPJ desta mesma empresa já
              possui lance registrado nesta licitação. Usar CNPJs distintos (Matriz vs Filial)
              dividirá os itens em Notas de Empenho separadas:
            </div>
            <div class="d-flex flex-column ga-1">
              <div
                v-for="sib in siblingsAlreadyInDemand"
                :key="sib.id"
                class="d-flex align-center justify-space-between flex-wrap ga-2 pa-2 rounded bg-surface border"
              >
                <div class="text-caption">
                  <strong>{{ getCnpjEstablishmentInfo(sib.cnpj)?.badgeLabel }}</strong> •
                  {{ formatCnpj(sib.cnpj) }} — {{ sib.company_name }}
                </div>
                <UiButton
                  color="error"
                  size="xs"
                  variant="solid"
                  @click="switchBidSupplierTo(sib.id)"
                >
                  Usar este CNPJ ({{ getCnpjEstablishmentInfo(sib.cnpj)?.label }})
                </UiButton>
              </div>
            </div>
          </UiAlert>

          <!-- Alerta Preventivo: Existem outros estabelecimentos (Matriz/Filial) cadastrados no sistema -->
          <UiAlert
            v-else-if="selectedBidSupplierSiblings.length > 0 && selectedBidSupplier"
            class="mb-3"
            size="sm"
            type="warning"
            variant="soft"
          >
            <div class="font-weight-bold mb-1">
              Atenção: Empresa possui Matriz e Filial cadastradas (Faixa
              {{ formatCnpjRoot(selectedBidSupplier.cnpj) }})
            </div>
            <div class="text-caption mb-2">
              Selecionado:
              <strong>{{ selectedBidSupplierInfo?.badgeLabel }}</strong> ({{
                formatCnpj(selectedBidSupplier.cnpj)
              }}). Confira se o documento da proposta refere-se a este estabelecimento ou a outro da
              mesma faixa:
            </div>
            <div class="d-flex flex-column ga-1">
              <div
                v-for="sib in selectedBidSupplierSiblings"
                :key="sib.id"
                class="d-flex align-center justify-space-between flex-wrap ga-2 pa-2 rounded bg-surface border"
              >
                <div class="text-caption">
                  <strong>{{ getCnpjEstablishmentInfo(sib.cnpj)?.badgeLabel }}</strong> •
                  {{ formatCnpj(sib.cnpj) }} — {{ sib.company_name }}
                </div>
                <UiButton
                  color="warning"
                  size="xs"
                  variant="outline"
                  @click="switchBidSupplierTo(sib.id)"
                >
                  Alternar para {{ getCnpjEstablishmentInfo(sib.cnpj)?.label }}
                </UiButton>
              </div>
            </div>
          </UiAlert>
        </template>

        <!-- Novo Fornecedor -->
        <template v-else>
          <UiInput
            v-model="bidCnpj"
            v-bind="bidCnpjProps"
            v-maska="'##.###.###/####-##'"
            :error-messages="bidErrors.newSupplierCnpj"
            label="CNPJ do Fornecedor*"
            placeholder="Apenas números"
          />

          <!-- Alerta: CNPJ exato já existe no sistema -->
          <UiAlert
            v-if="newBidExactSupplierMatch"
            class="mb-3"
            size="sm"
            type="warning"
            variant="soft"
          >
            <div class="d-flex align-center justify-space-between flex-wrap ga-2">
              <div class="text-caption">
                Este CNPJ (<strong>{{ formatCnpj(newBidExactSupplierMatch.cnpj) }}</strong> —
                {{ newBidExactSupplierMatch.company_name }}) já está cadastrado no sistema.
              </div>
              <UiButton
                color="primary"
                size="xs"
                variant="solid"
                @click="switchBidSupplierTo(newBidExactSupplierMatch.id)"
              >
                Selecionar Cadastro Existente
              </UiButton>
            </div>
          </UiAlert>

          <!-- Alerta: Mesma raiz de CNPJ (Matriz/Filial) encontrada no sistema -->
          <UiAlert
            v-else-if="newBidSameRootSuppliers.length > 0"
            class="mb-3"
            size="sm"
            type="info"
            variant="soft"
          >
            <div class="font-weight-bold mb-1">
              Mesma Faixa de CNPJ Detectada ({{ formatCnpjRoot(bidCnpj) }})
              <UiChip
                v-if="getCnpjEstablishmentInfo(bidCnpj)"
                class="ml-1"
                color="info"
                size="xs"
                variant="solid"
              >
                Novo: {{ getCnpjEstablishmentInfo(bidCnpj)?.badgeLabel }}
              </UiChip>
            </div>
            <div class="text-caption mb-2">
              Já existe(m) outro(s) estabelecimento(s) desta empresa no sistema. Verifique se deseja
              utilizar o cadastro existente ou reaproveitar a Razão Social para esta filial/matriz:
            </div>
            <div class="d-flex flex-column ga-1">
              <div
                v-for="rel in newBidSameRootSuppliers"
                :key="rel.id"
                class="d-flex align-center justify-space-between flex-wrap ga-2 pa-2 rounded bg-surface border"
              >
                <div class="text-caption">
                  <strong>{{ getCnpjEstablishmentInfo(rel.cnpj)?.badgeLabel }}</strong> •
                  {{ formatCnpj(rel.cnpj) }} — {{ rel.company_name }}
                </div>
                <div class="d-flex align-center ga-1">
                  <UiButton
                    color="secondary"
                    size="xs"
                    variant="outline"
                    @click="copyFromRelatedSupplierInBid(rel)"
                  >
                    Copiar Razão Social
                  </UiButton>
                  <UiButton
                    color="primary"
                    size="xs"
                    variant="solid"
                    @click="switchBidSupplierTo(rel.id)"
                  >
                    Usar {{ getCnpjEstablishmentInfo(rel.cnpj)?.label }}
                  </UiButton>
                </div>
              </div>
            </div>
          </UiAlert>

          <UiInput
            v-model="bidName"
            v-bind="bidNameProps"
            :error-messages="bidErrors.newSupplierName"
            label="Razão Social*"
            placeholder="Nome da empresa"
          />
          <UiInput
            v-model="bidEmail"
            v-bind="bidEmailProps"
            :error-messages="bidErrors.newSupplierEmail"
            label="E-mail de Contato"
            placeholder="email@empresa.com"
            type="email"
          />
        </template>

        <UiInput
          v-model="bidAmount"
          v-bind="bidAmountProps"
          class="mt-4"
          :error-messages="bidErrors.amount"
          inputmode="decimal"
          label="Valor do Lance (R$)*"
          placeholder="0,0000"
          @keydown="handleAmountKeyDown"
        />
      </div>

      <template #actions>
        <UiButton
          :disabled="isBidSaving || isBidSavingAndContinuing"
          variant="ghost"
          @click="closeBidModal"
        >
          Cancelar
        </UiButton>
        <UiSpacer />
        <UiButton
          color="primary"
          :disabled="isBidSaving"
          :loading="isBidSavingAndContinuing"
          variant="tonal"
          @click="saveBid(true)"
        >
          Salvar e Continuar Inserindo (Ctrl+Enter)
        </UiButton>
        <UiButton
          color="primary"
          :disabled="isBidSavingAndContinuing"
          :loading="isBidSaving"
          variant="solid"
          @click="saveBid(false)"
        >
          Salvar Lance
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal Desclassificar Lance -->
    <UiModal
      v-model="isDisqualifyModalOpen"
      max-width="500px"
      title="Desclassificar Lance"
      transparent-header
    >
      <UiAlert v-if="statusUpdateError" class="mb-4" size="sm" type="error" variant="soft">
        {{ statusUpdateError }}
      </UiAlert>

      <div v-if="selectedBidForStatus" class="mb-4">
        <div class="text-caption text-grey">Fornecedor</div>
        <div class="text-body-1 font-weight-bold">{{ selectedBidForStatus.supplierName }}</div>
        <div class="text-caption text-grey mt-2">Valor do Lance</div>
        <div class="text-body-1 font-weight-bold">
          {{ formatUnitPrice(selectedBidForStatus.amount) }}
        </div>
      </div>

      <UiTextarea
        v-model="disqualificationReason"
        label="Motivo / Justificativa da Desclassificação"
        placeholder="Descreva o motivo da desclassificação do lance (opcional)..."
        rows="3"
      />

      <template #actions>
        <UiButton :disabled="isStatusUpdating" variant="ghost" @click="closeDisqualifyModal">
          Cancelar
        </UiButton>
        <UiButton color="error" :loading="isStatusUpdating" @click="confirmDisqualifyBid">
          Desclassificar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal de Atualização de Status de Execução -->
    <DemandItemExecutionStatusModal
      v-model="isExecutionStatusModalOpen"
      :item="item"
      @saved="handleExecutionStatusSaved"
    />

    <!-- Modal Inserir Lances em Lote -->
    <DemandItemBatchBidsModal
      v-model="isBatchBidModalOpen"
      :can-register-bids="canRegisterBids"
      :demand-product-id="itemId"
      :is-historical-demand="Boolean(item?.demand?.is_historical)"
      :reference-price="item?.reference_price"
      @saved="handleBatchBidsSaved"
    />
  </UiContainer>
</template>
