<script setup lang="ts">
  import WarehouseSheetTransferModal from '~/components/warehouse-sheets/WarehouseSheetTransferModal.vue'
  import {
    isDemandEligibleForTransfer,
    isWarehouseSheetItemReadOnly,
    parseWarehouseQuantityInput,
    type CreateDemandForTransferInput,
    type WarehouseCatalogProduct,
    type WarehouseSheetDetail,
    type WarehouseSheetItemWithRelations,
  } from '~/composables/useWarehouseSheets'
  import type { DemandRow } from '~/composables/useDemands'
  import type { ExpenseNatureRow } from '~/composables/useExpenseNatures'
  import type { UnitRow } from '~/composables/useMeasurementUnits'
  import { warehouseSheetEditSchema } from '~/schemas/forms/warehouse-sheet'

  definePageMeta({
    middleware: ['uge'],
    roles: ['admin', 'uge'],
  })

  const route = useRoute()
  const toast = useToast()
  const { canEditDemand } = usePermissions()

  const {
    fetchSheetById,
    fetchCatalogProducts,
    updateSheetMetadata,
    addSheetItem,
    addMissingProductsFromNatures,
    updateSheetItem,
    removeSheetItem,
    refreshPreviousYearQuantities,
    transferItemsToExistingDemand,
    transferItemsToNewDemand,
  } = useWarehouseSheets()
  const { fetchExpenseNatures } = useExpenseNatures()
  const { fetchUnits } = useMeasurementUnits()
  const { fetchDemands } = useDemands()
  const { printWarehouseSheet, exportWarehouseSheetToCsv } = useWarehouseSheetReports()

  const sheetId = computed(() => String(route.params.id))

  const itemSearch = ref('')
  const showOtherNaturesProducts = ref(false)
  const productToAddId = ref<string | null>(null)
  const isAddingProduct = ref(false)
  const isRefreshingPrevQty = ref(false)
  const savingItemIds = ref<Set<string>>(new Set())
  const recentlySavedIds = ref<Set<string>>(new Set())
  const quantityDrafts = ref<Record<string, string>>({})
  const notesDrafts = ref<Record<string, string>>({})
  const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>()

  const clearItemDebounce = (key: string) => {
    const existing = debounceTimers.get(key)
    if (existing) {
      clearTimeout(existing)
      debounceTimers.delete(key)
    }
  }

  onBeforeUnmount(() => {
    for (const timer of debounceTimers.values()) {
      clearTimeout(timer)
    }
    debounceTimers.clear()
  })

  const transferModal = useFormModal()
  const editModal = useFormModal()
  const editTitle = ref('')
  const editDescription = ref('')

  const {
    data: loadedPayload,
    pending,
    refresh,
  } = useAsyncData(`warehouse-sheet-${sheetId.value}`, async () => {
    const [sheet, allProducts, naturesRes, units, demandsRes] = await Promise.all([
      fetchSheetById(sheetId.value),
      fetchCatalogProducts(),
      fetchExpenseNatures(1, 500),
      fetchUnits(),
      fetchDemands(1, 200, undefined, undefined, undefined, undefined, false),
    ])

    return {
      sheet,
      allProducts,
      natures: (naturesRes.data || []) as ExpenseNatureRow[],
      units: (units || []) as UnitRow[],
      demands: (demandsRes.data || []) as DemandRow[],
    }
  })

  const sheet = computed<WarehouseSheetDetail | null>(() => loadedPayload.value?.sheet || null)

  watch(
    () => sheet.value?.items,
    (items) => {
      if (!items) return
      const nextQty: Record<string, string> = { ...quantityDrafts.value }
      const nextNotes: Record<string, string> = { ...notesDrafts.value }
      for (const item of items) {
        if (!savingItemIds.value.has(item.id)) {
          nextQty[item.id] =
            item.requested_quantity !== null && item.requested_quantity !== undefined
              ? String(item.requested_quantity)
              : ''
          nextNotes[item.id] = item.notes ?? ''
        }
      }
      quantityDrafts.value = nextQty
      notesDrafts.value = nextNotes
    },
    { immediate: true },
  )

  useHead({
    title: computed(() =>
      sheet.value ? `${sheet.value.title} - Planilha Almoxarifado` : 'Planilha Almoxarifado',
    ),
  })

  const natureMap = computed<Map<string, ExpenseNatureRow>>(() => {
    const map = new Map<string, ExpenseNatureRow>()
    for (const n of loadedPayload.value?.natures || []) {
      map.set(n.id, n)
    }
    return map
  })

  const unitOptions = computed(() =>
    (loadedPayload.value?.units || [])
      .filter((u) => u.is_active)
      .map((u) => ({ title: u.name, value: u.id })),
  )

  const editableExistingDemands = computed<DemandRow[]>(() =>
    (loadedPayload.value?.demands || []).filter(
      (d) => isDemandEligibleForTransfer(d) && canEditDemand(d),
    ),
  )

  const existingProductIds = computed<Set<string>>(
    () => new Set((sheet.value?.items || []).map((i) => i.product_id)),
  )

  const addableProducts = computed<WarehouseCatalogProduct[]>(() => {
    const all = loadedPayload.value?.allProducts || []
    const natureSet = new Set(sheet.value?.expense_nature_ids || [])

    return all.filter((p) => {
      if (existingProductIds.value.has(p.id)) return false
      if (showOtherNaturesProducts.value) return true
      return natureSet.has(p.expense_nature_id)
    })
  })

  const addableProductOptions = computed(() =>
    addableProducts.value.map((p) => {
      const codes = [p.cat_mat ? `CATMAT ${p.cat_mat}` : '', p.cat_bec ? `CATBEC ${p.cat_bec}` : '']
        .filter(Boolean)
        .join(' | ')
      return {
        title: codes ? `${p.name} (${codes})` : p.name,
        value: p.id,
      }
    }),
  )

  const filteredItems = computed<WarehouseSheetItemWithRelations[]>(() => {
    const items = sheet.value?.items || []
    const q = itemSearch.value.trim().toLowerCase()
    if (!q) return items

    return items.filter((item) => {
      const name = (item.product?.name || '').toLowerCase()
      const catMat = String(item.product?.cat_mat || '')
      const catBec = String(item.product?.cat_bec || '')
      const notes = (item.notes || '').toLowerCase()
      return name.includes(q) || catMat.includes(q) || catBec.includes(q) || notes.includes(q)
    })
  })

  // Seleção múltipla (useRowSelection) apenas para itens elegíveis ao transporte
  const transferablePageItems = computed<WarehouseSheetItemWithRelations[]>(() =>
    filteredItems.value.filter(
      (item) => !isWarehouseSheetItemReadOnly(item) && Number(item.requested_quantity) > 0,
    ),
  )

  const {
    selectedIds,
    isAllPageSelected,
    isSomePageSelected,
    toggleSelectRow,
    toggleSelectAllPage,
    clearSelection,
  } = useRowSelection<WarehouseSheetItemWithRelations>(transferablePageItems)

  const readyToTransferItems = computed<WarehouseSheetItemWithRelations[]>(() =>
    (sheet.value?.items || []).filter(
      (item) => !isWarehouseSheetItemReadOnly(item) && Number(item.requested_quantity) > 0,
    ),
  )

  const selectedItemsForTransfer = computed<WarehouseSheetItemWithRelations[]>(() => {
    const idSet = new Set(selectedIds.value)
    return readyToTransferItems.value.filter((item) => idSet.has(item.id))
  })

  const selectedCount = computed<number>(() => selectedItemsForTransfer.value.length)

  const transferTargetItems = ref<WarehouseSheetItemWithRelations[]>([])

  const openTransferFromHeader = () => {
    const items =
      selectedCount.value > 0 ? selectedItemsForTransfer.value : readyToTransferItems.value
    if (items.length === 0) {
      toast.warning('Preencha a quantidade a comprar em pelo menos um item antes de transportar.')
      return
    }
    transferTargetItems.value = items
    transferModal.openAdd()
  }

  const openTransferForSelected = () => {
    if (selectedItemsForTransfer.value.length === 0) return
    transferTargetItems.value = selectedItemsForTransfer.value
    transferModal.openAdd()
  }

  const openTransferForSingleItem = (item: WarehouseSheetItemWithRelations) => {
    if (isWarehouseSheetItemReadOnly(item) || !(Number(item.requested_quantity) > 0)) return
    transferTargetItems.value = [item]
    transferModal.openAdd()
  }

  const totalItemsCount = computed(() => sheet.value?.items.length || 0)
  const filledItemsCount = computed(
    () => (sheet.value?.items || []).filter((i) => Number(i.requested_quantity) > 0).length,
  )
  const transferredItemsCount = computed(
    () => (sheet.value?.items || []).filter((i) => isWarehouseSheetItemReadOnly(i)).length,
  )

  const maxSortOrder = computed<number>(() =>
    (sheet.value?.items || []).reduce((max, item) => Math.max(max, item.sort_order || 0), 0),
  )

  const handleAddSingleProduct = async () => {
    if (!sheet.value || !productToAddId.value) return
    isAddingProduct.value = true
    try {
      const selectedProd = addableProducts.value.find((p) => p.id === productToAddId.value)
      const { addedExpenseNatureId } = await addSheetItem({
        sheetId: sheet.value.id,
        productId: productToAddId.value,
        referenceYear: sheet.value.reference_year,
        expenseNatureId: selectedProd?.expense_nature_id || null,
        fallbackUnitId: selectedProd?.product_units?.[0]?.unit_id || null,
        currentMaxSortOrder: maxSortOrder.value,
      })
      productToAddId.value = null
      if (addedExpenseNatureId) {
        toast.success(`Produto adicionado e natureza ${addedExpenseNatureId} incluída na planilha!`)
      } else {
        toast.success('Produto adicionado à planilha!')
      }
      await refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao adicionar produto.')
    } finally {
      isAddingProduct.value = false
    }
  }

  const handleAddMissingFromNatures = async () => {
    if (!sheet.value) return
    isAddingProduct.value = true
    try {
      const added = await addMissingProductsFromNatures({
        sheetId: sheet.value.id,
        expenseNatureIds: sheet.value.expense_nature_ids,
        referenceYear: sheet.value.reference_year,
        existingProductIds: Array.from(existingProductIds.value),
        currentMaxSortOrder: maxSortOrder.value,
      })
      if (added === 0) {
        toast.info('Todos os produtos ativos das naturezas selecionadas já estão na planilha.')
      } else {
        toast.success(`${added} produto(s) adicionado(s) à planilha!`)
        await refresh()
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao adicionar produtos.')
    } finally {
      isAddingProduct.value = false
    }
  }

  const markItemSaved = (itemId: string) => {
    recentlySavedIds.value = new Set(recentlySavedIds.value).add(itemId)
    setTimeout(() => {
      const next = new Set(recentlySavedIds.value)
      next.delete(itemId)
      recentlySavedIds.value = next
    }, 2000)
  }

  const saveItemField = async (
    item: WarehouseSheetItemWithRelations,
    patch: { requested_quantity?: number | null; unit_id?: string | null; notes?: string | null },
  ) => {
    if (isWarehouseSheetItemReadOnly(item)) return
    const nextSaving = new Set(savingItemIds.value)
    nextSaving.add(item.id)
    savingItemIds.value = nextSaving
    try {
      await updateSheetItem(item, patch)
      if (patch.requested_quantity !== undefined) {
        item.requested_quantity = patch.requested_quantity
        quantityDrafts.value[item.id] =
          patch.requested_quantity !== null ? String(patch.requested_quantity) : ''
        if (!patch.requested_quantity || patch.requested_quantity <= 0) {
          if (selectedIds.value.includes(item.id)) {
            toggleSelectRow(item.id)
          }
        }
      }
      if (patch.unit_id !== undefined) {
        item.unit_id = patch.unit_id
        const matchedUnit = loadedPayload.value?.units.find((u) => u.id === patch.unit_id)
        item.unit = matchedUnit ? { id: matchedUnit.id, name: matchedUnit.name } : null
      }
      if (patch.notes !== undefined) {
        item.notes = patch.notes
        notesDrafts.value[item.id] = patch.notes ?? ''
      }
      markItemSaved(item.id)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao salvar item.')
      await refresh()
    } finally {
      const doneSaving = new Set(savingItemIds.value)
      doneSaving.delete(item.id)
      savingItemIds.value = doneSaving
    }
  }

  const commitQuantity = async (item: WarehouseSheetItemWithRelations) => {
    clearItemDebounce(`qty:${item.id}`)
    const parsed = parseWarehouseQuantityInput(quantityDrafts.value[item.id])
    if (!parsed.valid) {
      toast.warning('Informe uma quantidade válida maior ou igual a zero.')
      quantityDrafts.value[item.id] =
        item.requested_quantity !== null && item.requested_quantity !== undefined
          ? String(item.requested_quantity)
          : ''
      return
    }
    const currentVal =
      item.requested_quantity !== null && item.requested_quantity !== undefined
        ? Number(item.requested_quantity)
        : null
    if (parsed.value === currentVal) return
    await saveItemField(item, { requested_quantity: parsed.value })
  }

  const handleQuantityInput = (item: WarehouseSheetItemWithRelations, val: unknown) => {
    quantityDrafts.value[item.id] = val === null || val === undefined ? '' : String(val)
    clearItemDebounce(`qty:${item.id}`)
    debounceTimers.set(
      `qty:${item.id}`,
      setTimeout(() => {
        commitQuantity(item)
      }, 600),
    )
  }

  const commitNotes = async (item: WarehouseSheetItemWithRelations) => {
    clearItemDebounce(`notes:${item.id}`)
    const nextNotes = (notesDrafts.value[item.id] || '').trim() || null
    const currentNotes = item.notes?.trim() || null
    if (nextNotes === currentNotes) return
    await saveItemField(item, { notes: nextNotes })
  }

  const handleNotesInput = (item: WarehouseSheetItemWithRelations, val: unknown) => {
    notesDrafts.value[item.id] = val === null || val === undefined ? '' : String(val)
    clearItemDebounce(`notes:${item.id}`)
    debounceTimers.set(
      `notes:${item.id}`,
      setTimeout(() => {
        commitNotes(item)
      }, 800),
    )
  }

  const handleRemoveItem = async (item: WarehouseSheetItemWithRelations) => {
    if (isWarehouseSheetItemReadOnly(item)) return
    try {
      const { removedExpenseNatureId } = await removeSheetItem(item)
      if (selectedIds.value.includes(item.id)) {
        toggleSelectRow(item.id)
      }
      if (removedExpenseNatureId) {
        toast.success(
          `Item removido e natureza ${removedExpenseNatureId} retirada da planilha por não possuir mais itens.`,
        )
      } else {
        toast.success('Item removido da planilha.')
      }
      await refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao remover item.')
    }
  }

  const handleRefreshPreviousQuantities = async () => {
    if (!sheet.value) return
    isRefreshingPrevQty.value = true
    try {
      const { updatedItemsCount, naturesSynced } = await refreshPreviousYearQuantities(sheet.value)
      if (updatedItemsCount > 0 && naturesSynced) {
        toast.success(
          `Histórico de ${sheet.value.reference_year} atualizado em ${updatedItemsCount} item(ns) e naturezas de despesa adequadas.`,
        )
      } else if (updatedItemsCount > 0) {
        toast.success(
          `Histórico de ${sheet.value.reference_year} atualizado em ${updatedItemsCount} item(ns).`,
        )
      } else if (naturesSynced) {
        toast.success('Naturezas de despesa adequadas aos itens da planilha.')
      } else {
        toast.success(
          `Quantidades de ${sheet.value.reference_year} e naturezas de despesa já estão atualizadas.`,
        )
      }
      await refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao recalcular quantidades.')
    } finally {
      isRefreshingPrevQty.value = false
    }
  }

  const handlePrint = async () => {
    if (!sheet.value) return
    const labels = sheet.value.expense_nature_ids.map((id) => {
      const n = natureMap.value.get(id)
      return n ? `${n.id} - ${n.name}` : id
    })
    await printWarehouseSheet(sheet.value, { expenseNatureLabels: labels })
  }

  const handleExportCsv = async () => {
    if (!sheet.value) return
    await exportWarehouseSheetToCsv(sheet.value)
    toast.success('Planilha exportada em CSV!')
  }

  const openEditModal = () => {
    if (!sheet.value) return
    editTitle.value = sheet.value.title
    editDescription.value = sheet.value.description || ''
    editModal.openAdd()
  }

  const handleSaveEdit = async () => {
    if (!sheet.value) return
    const parsed = warehouseSheetEditSchema.safeParse({
      title: editTitle.value,
      description: editDescription.value,
    })

    if (!parsed.success) {
      editModal.error.value = parsed.error.issues[0]?.message || 'Verifique os campos obrigatórios.'
      return
    }

    await editModal.executeSave(async () => {
      await updateSheetMetadata(sheet.value!.id, {
        title: parsed.data.title,
        description: parsed.data.description,
      })
      editModal.close()
      toast.success('Levantamento atualizado com sucesso!')
      await refresh()
    })
  }

  const handleTransferToExisting = async (demandId: string) => {
    if (!sheet.value) return
    await transferModal.executeSave(async () => {
      const count = await transferItemsToExistingDemand({
        sheetId: sheet.value!.id,
        items: transferTargetItems.value,
        demandId,
      })
      clearSelection()
      transferTargetItems.value = []
      transferModal.close()
      toast.success(`${count} item(ns) transportado(s) para o processo selecionado!`)
      await refresh()
    })
  }

  const handleTransferToNew = async (demandPayload: CreateDemandForTransferInput) => {
    if (!sheet.value) return
    await transferModal.executeSave(async () => {
      const { transferredCount } = await transferItemsToNewDemand({
        sheetId: sheet.value!.id,
        items: transferTargetItems.value,
        demand: demandPayload,
      })
      clearSelection()
      transferTargetItems.value = []
      transferModal.close()
      toast.success(`Novo processo criado com ${transferredCount} item(ns) transportado(s)!`)
      await refresh()
    })
  }
</script>

<template>
  <div>
    <UiPageHeader
      :back-to="APP_ROUTES.warehouseSheets.index"
      :subtitle="
        sheet
          ? `Base de compras: ${sheet.reference_year} → Planejamento para ${sheet.target_year}`
          : 'Carregando planilha...'
      "
      :title="sheet?.title || 'Planilha para Almoxarifado'"
    >
      <template v-if="sheet" #actions>
        <div class="d-flex align-center gap-2 flex-wrap">
          <UiButton
            color="default"
            prepend-icon="edit"
            size="sm"
            variant="outline"
            @click="openEditModal"
          >
            Editar Nome
          </UiButton>
          <UiButton
            color="default"
            :loading="isRefreshingPrevQty"
            prepend-icon="refresh"
            size="sm"
            variant="outline"
            @click="handleRefreshPreviousQuantities"
          >
            Recalcular {{ sheet.reference_year }}
          </UiButton>
          <UiButton
            color="default"
            prepend-icon="download"
            size="sm"
            variant="outline"
            @click="handleExportCsv"
          >
            CSV
          </UiButton>
          <UiButton
            color="primary"
            prepend-icon="printer"
            size="sm"
            variant="solid"
            @click="handlePrint"
          >
            Imprimir Planilha
          </UiButton>
          <UiButton
            color="success"
            :disabled="readyToTransferItems.length === 0"
            prepend-icon="transfer"
            size="sm"
            variant="solid"
            @click="openTransferFromHeader"
          >
            {{
              selectedCount > 0
                ? `Transportar Selecionados (${selectedCount})`
                : readyToTransferItems.length > 0
                  ? `Transportar para Processo (${readyToTransferItems.length})`
                  : 'Transportar para Processo'
            }}
          </UiButton>
        </div>
      </template>
    </UiPageHeader>

    <UiContainer>
      <div v-if="pending && !sheet" class="d-flex justify-center py-12">
        <UiProgressCircular color="primary" indeterminate size="42" width="3" />
      </div>

      <UiAlert v-else-if="!sheet" color="error" icon="alert" rounded="xl" variant="soft">
        Planilha não encontrada.
      </UiAlert>

      <template v-else>
        <!-- Resumo e Naturezas -->
        <UiCard border class="mb-5" elevation="0" rounded="xl">
          <div class="d-flex flex-column flex-md-row align-md-center justify-space-between gap-3">
            <div class="d-flex flex-wrap align-center gap-2">
              <UiChip color="primary" label size="sm" variant="solid">
                Comprado em {{ sheet.reference_year }} → Comprar em {{ sheet.target_year }}
              </UiChip>
              <UiChip
                v-for="natId in sheet.expense_nature_ids"
                :key="natId"
                color="default"
                label
                size="xs"
                variant="soft"
              >
                {{ natId }}
                <span v-if="natureMap.get(natId)"> — {{ natureMap.get(natId)?.name }}</span>
              </UiChip>
            </div>

            <div class="d-flex align-center gap-2 flex-wrap">
              <UiChip color="default" label size="xs" variant="outline">
                Total: {{ totalItemsCount }}
              </UiChip>
              <UiChip color="info" label size="xs" variant="soft">
                Preenchidos: {{ filledItemsCount }}
              </UiChip>
              <UiChip color="success" label size="xs" variant="soft">
                Transportados: {{ transferredItemsCount }}
              </UiChip>
            </div>
          </div>

          <div v-if="sheet.description" class="text-body-2 text-medium-emphasis mt-3">
            {{ sheet.description }}
          </div>
        </UiCard>

        <!-- Adição Rápida de Produtos -->
        <UiCard border class="mb-5" elevation="0" rounded="xl">
          <div class="d-flex flex-column gap-3">
            <div class="d-flex align-center justify-space-between flex-wrap gap-2">
              <div class="text-subtitle-2 font-weight-bold">Adicionar Produtos à Planilha</div>
              <div class="d-flex align-center gap-3 flex-wrap">
                <UiSwitch
                  v-model="showOtherNaturesProducts"
                  color="primary"
                  density="compact"
                  hide-details
                  label="Mostrar produtos de outras naturezas"
                />
                <UiButton
                  color="primary"
                  :loading="isAddingProduct"
                  prepend-icon="playlistAdd"
                  size="xs"
                  variant="soft"
                  @click="handleAddMissingFromNatures"
                >
                  Adicionar todos da(s) natureza(s)
                </UiButton>
              </div>
            </div>

            <div class="d-flex flex-column flex-sm-row align-sm-center gap-2">
              <div class="flex-grow-1">
                <UiAutocomplete
                  v-model="productToAddId"
                  clearable
                  density="compact"
                  hide-details
                  item-title="title"
                  item-value="value"
                  :items="addableProductOptions"
                  label="Pesquisar produto para incluir..."
                  placeholder="Digite o nome, CATMAT ou CATBEC..."
                  size="sm"
                />
              </div>
              <UiButton
                color="primary"
                :disabled="!productToAddId"
                :loading="isAddingProduct"
                prepend-icon="add"
                size="sm"
                variant="solid"
                @click="handleAddSingleProduct"
              >
                Adicionar
              </UiButton>
            </div>
          </div>
        </UiCard>

        <!-- Barra de Ação em Lote para Transporte -->
        <UiAlert
          v-if="selectedCount > 0"
          border="start"
          class="mb-4"
          color="primary"
          icon="transfer"
          rounded="xl"
          variant="soft"
        >
          <div class="d-flex align-center justify-space-between flex-wrap gap-3">
            <span class="text-body-2 font-weight-medium">
              <strong>{{ selectedCount }}</strong>
              {{ selectedCount === 1 ? 'item selecionado' : 'itens selecionados' }} pronto(s) para
              transporte.
            </span>
            <div class="d-flex align-center gap-2">
              <UiButton color="default" size="xs" variant="ghost" @click="clearSelection">
                Limpar seleção
              </UiButton>
              <UiButton
                color="primary"
                prepend-icon="transfer"
                size="sm"
                variant="solid"
                @click="openTransferForSelected"
              >
                Transportar para Processo ({{ selectedCount }})
              </UiButton>
            </div>
          </div>
        </UiAlert>

        <!-- Tabela de Itens da Planilha -->
        <UiCard border elevation="0" rounded="xl">
          <template #header>
            <div
              class="d-flex flex-column flex-sm-row align-sm-center justify-space-between w-100 gap-3"
            >
              <div class="d-flex align-center gap-2">
                <UiIcon color="primary" name="table" size="20" />
                <span class="text-subtitle-1 font-weight-bold">Itens da Planilha</span>
                <UiChip color="default" label size="xs" variant="soft">
                  {{ filteredItems.length }}
                </UiChip>
              </div>
              <div class="flex-grow-1" style="min-width: 240px; max-width: 340px">
                <UiInput
                  v-model="itemSearch"
                  clearable
                  density="compact"
                  hide-details
                  placeholder="Filtrar itens na tabela..."
                  prepend-inner-icon="search"
                  size="sm"
                />
              </div>
            </div>
          </template>

          <div v-if="filteredItems.length === 0" class="text-center py-10 text-medium-emphasis">
            <UiIcon class="mb-2" name="product" size="36" />
            <div class="text-body-2">
              Nenhum item nesta planilha ainda. Use a barra acima para adicionar produtos.
            </div>
          </div>

          <div v-else class="warehouse-table-wrapper">
            <table class="warehouse-table">
              <thead>
                <tr>
                  <th class="col-check">
                    <UiCheckbox
                      :disabled="transferablePageItems.length === 0"
                      hide-details
                      :indeterminate="isSomePageSelected"
                      :model-value="isAllPageSelected"
                      @update:model-value="toggleSelectAllPage"
                    />
                  </th>
                  <th>Produto</th>
                  <th class="col-unit">Unidade</th>
                  <th class="col-prev">Comprado em {{ sheet.reference_year }}</th>
                  <th class="col-req">Qtd. a Comprar ({{ sheet.target_year }})</th>
                  <th class="col-notes">Observações</th>
                  <th class="col-status">Situação / Processo</th>
                  <th class="col-actions" />
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="item in filteredItems"
                  :key="item.id"
                  :class="{ 'row-readonly': isWarehouseSheetItemReadOnly(item) }"
                >
                  <td class="col-check">
                    <UiCheckbox
                      v-if="!isWarehouseSheetItemReadOnly(item)"
                      :disabled="!(Number(item.requested_quantity) > 0)"
                      hide-details
                      :model-value="selectedIds.includes(item.id)"
                      @update:model-value="toggleSelectRow(item.id)"
                    />
                    <UiTooltip v-else text="Item já transportado (somente leitura)">
                      <template #activator="{ props: tipProps }">
                        <span v-bind="tipProps" class="d-inline-flex justify-center w-100">
                          <UiIcon color="success" name="lock" size="16" />
                        </span>
                      </template>
                    </UiTooltip>
                  </td>

                  <td>
                    <div class="font-weight-semibold text-body-2">
                      {{ item.product?.name || 'Produto não encontrado' }}
                    </div>
                    <div class="text-caption text-medium-emphasis d-flex gap-2 flex-wrap">
                      <span v-if="item.product?.cat_mat">CATMAT: {{ item.product.cat_mat }}</span>
                      <span v-if="item.product?.cat_bec">CATBEC: {{ item.product.cat_bec }}</span>
                      <span v-if="item.product?.expense_nature_id">
                        ND: {{ item.product.expense_nature_id }}
                      </span>
                    </div>
                  </td>

                  <td class="col-unit">
                    <span v-if="isWarehouseSheetItemReadOnly(item)" class="text-body-2">
                      {{ item.unit?.name || '-' }}
                    </span>
                    <UiSelect
                      v-else
                      density="compact"
                      hide-details
                      item-title="title"
                      item-value="value"
                      :items="unitOptions"
                      :model-value="item.unit_id"
                      placeholder="Unidade"
                      size="sm"
                      @update:model-value="(val) => saveItemField(item, { unit_id: val as string })"
                    />
                  </td>

                  <td class="col-prev text-right font-weight-semibold">
                    {{ Number(item.previous_year_quantity || 0).toLocaleString('pt-BR') }}
                  </td>

                  <td class="col-req">
                    <span
                      v-if="isWarehouseSheetItemReadOnly(item)"
                      class="font-weight-bold text-body-2"
                    >
                      {{ Number(item.requested_quantity || 0).toLocaleString('pt-BR') }}
                    </span>
                    <UiInput
                      v-else
                      :append-inner-icon="recentlySavedIds.has(item.id) ? 'check' : undefined"
                      density="compact"
                      hide-details
                      :loading="savingItemIds.has(item.id)"
                      min="0"
                      :model-value="quantityDrafts[item.id] ?? ''"
                      placeholder="Definir qtd."
                      size="sm"
                      type="number"
                      @blur="commitQuantity(item)"
                      @keyup.enter="commitQuantity(item)"
                      @update:model-value="(val) => handleQuantityInput(item, val)"
                    />
                  </td>

                  <td class="col-notes">
                    <span
                      v-if="isWarehouseSheetItemReadOnly(item)"
                      class="text-caption text-medium-emphasis"
                    >
                      {{ item.notes || '-' }}
                    </span>
                    <UiInput
                      v-else
                      density="compact"
                      hide-details
                      :model-value="notesDrafts[item.id] ?? ''"
                      placeholder="Obs..."
                      size="sm"
                      @blur="commitNotes(item)"
                      @keyup.enter="commitNotes(item)"
                      @update:model-value="(val) => handleNotesInput(item, val)"
                    />
                  </td>

                  <td class="col-status">
                    <template v-if="isWarehouseSheetItemReadOnly(item)">
                      <UiButton
                        color="success"
                        prepend-icon="lock"
                        size="xs"
                        :to="APP_ROUTES.demands.detail(item.transferred_demand_id!)"
                        variant="soft"
                      >
                        {{
                          item.transferred_demand?.internal_process_number ||
                          item.transferred_demand?.name ||
                          'Ver Processo'
                        }}
                      </UiButton>
                    </template>
                    <UiButton
                      v-else-if="Number(item.requested_quantity) > 0"
                      color="primary"
                      prepend-icon="transfer"
                      size="xs"
                      variant="soft"
                      @click="openTransferForSingleItem(item)"
                    >
                      Transportar
                    </UiButton>
                    <UiChip v-else color="default" label size="xs" variant="soft">
                      Aguardando qtd.
                    </UiChip>
                  </td>

                  <td class="col-actions text-right">
                    <UiButton
                      v-if="!isWarehouseSheetItemReadOnly(item)"
                      color="error"
                      icon="deleteOutline"
                      size="xs"
                      tooltip="Remover item da planilha"
                      variant="ghost"
                      @click="handleRemoveItem(item)"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </UiCard>
      </template>
    </UiContainer>

    <!-- Modal de Edição do Levantamento -->
    <UiModal
      v-model="editModal.isOpen.value"
      max-width="520px"
      :persistent="editModal.isSaving.value"
      title="Editar Levantamento"
    >
      <div class="d-flex flex-column gap-4">
        <UiAlert
          v-if="editModal.error.value"
          color="error"
          icon="alert"
          rounded="lg"
          size="sm"
          variant="soft"
        >
          {{ editModal.error.value }}
        </UiAlert>

        <UiInput
          v-model="editTitle"
          label="Nome / Título do Levantamento"
          placeholder="Ex: Levantamento Material de Consumo — Compras 2027"
        />

        <UiTextarea
          v-model="editDescription"
          label="Instruções para o Almoxarifado (Opcional)"
          placeholder="Ex: Considerar estoque atual e previsão de consumo..."
          rows="2"
        />
      </div>

      <template #actions>
        <UiSpacer />
        <UiButton
          color="default"
          :disabled="editModal.isSaving.value"
          variant="ghost"
          @click="editModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="primary"
          :loading="editModal.isSaving.value"
          prepend-icon="save"
          variant="solid"
          @click="handleSaveEdit"
        >
          Salvar Alterações
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal de Transporte para Processo -->
    <WarehouseSheetTransferModal
      v-if="sheet"
      v-model="transferModal.isOpen.value"
      :error="transferModal.error.value"
      :existing-demands="editableExistingDemands"
      :loading="transferModal.isSaving.value"
      :selected-items="transferTargetItems"
      :target-year="sheet.target_year"
      @transfer-existing="handleTransferToExisting"
      @transfer-new="handleTransferToNew"
    />
  </div>
</template>

<style scoped>
  .warehouse-table-wrapper {
    width: 100%;
    overflow-x: auto;
  }

  .warehouse-table {
    width: 100%;
    border-collapse: collapse;
    min-width: 860px;
  }

  .warehouse-table th {
    text-align: left;
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    color: rgba(var(--v-theme-on-surface), 0.65);
    padding: 10px 10px;
    border-bottom: 1px solid rgba(var(--v-border-color), 0.14);
  }

  .warehouse-table td {
    padding: 10px 10px;
    border-bottom: 1px solid rgba(var(--v-border-color), 0.08);
    vertical-align: middle;
  }

  .row-readonly {
    background-color: rgba(var(--v-theme-success), 0.04);
  }

  .col-check {
    width: 44px;
    text-align: center;
  }

  .col-unit {
    width: 150px;
  }

  .col-prev {
    width: 130px;
  }

  .col-req {
    width: 145px;
  }

  .col-notes {
    width: 180px;
  }

  .col-status {
    width: 180px;
  }

  .col-actions {
    width: 48px;
  }
</style>
