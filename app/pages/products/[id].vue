<script setup lang="ts">
  import type {
    ProductUnitDetail,
    ProductCharacteristicDetail,
    ProductDemandUsage,
    RealProduct,
    ProductKeyword,
  } from '~/composables/useProducts'
  import { formatDate, formatDateTime } from '~/utils/formatters'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'

  import ProductDuplicateModal from '~/components/products/ProductDuplicateModal.vue'
  import ProductTransferToDemandModal from '~/components/products/ProductTransferToDemandModal.vue'
  import ProductEditModal from '~/components/products/ProductEditModal.vue'
  import ProductCharacteristicModal from '~/components/products/ProductCharacteristicModal.vue'
  import ProductCharacteristicBatchModal from '~/components/products/ProductCharacteristicBatchModal.vue'
  import ProductRealProductModal from '~/components/products/ProductRealProductModal.vue'
  import type { ProductTransferTarget } from '~/composables/useProductDemandTransfer'

  definePageMeta({ middleware: ['uge'] })
  const route = useRoute()
  const router = useRouter()
  const toast = useToast()
  const { copy } = useCopyToClipboard()

  const {
    fetchProductById,
    fetchProductDemands,
    toggleProductStatus,
    addProductUnit,
    removeProductUnit,
    removeProductCharacteristic,
    removeRealProduct,
    addProductKeyword,
    batchAddProductKeywords,
    removeProductKeyword,
    fetchAllDistinctKeywords,
  } = useProducts()
  const { fetchAllActiveUnits } = useMeasurementUnits()
  const { fetchAllSelectableKeys } = useProductCharacteristics()
  const { getBecProductUrl } = useSystemSettings()
  const { fetchAllActiveExpenseNatures } = useExpenseNatures()
  const { fetchAllActiveProductClasses } = useProductClasses()

  const productId = route.params.id as string

  const { isAdmin } = usePermissions()
  const isDuplicateModalOpen = ref(false)
  const isTransferModalOpen = ref(false)

  const {
    data: product,
    pending,
    refresh,
  } = useAsyncData(`product-${productId}`, async () => {
    try {
      return await fetchProductById(productId)
    } catch (e) {
      console.error(e)
      return null
    }
  })

  const {
    data: productDemands,
    pending: demandsPending,
    refresh: refreshProductDemands,
  } = useAsyncData(`product-demands-${productId}`, async (): Promise<ProductDemandUsage[]> => {
    try {
      return await fetchProductDemands(productId)
    } catch (e) {
      console.error(e)
      return []
    }
  })

  const transferTarget = computed<ProductTransferTarget | null>(() => {
    if (!product.value) return null
    return {
      id: product.value.id,
      name: product.value.name,
      cat_mat: product.value.cat_mat,
      cat_bec: product.value.cat_bec,
      is_active: product.value.is_active,
      defaultUnitId: product.value.product_units?.[0]?.unit_id || null,
    }
  })

  const { data: allMeasurementUnits, refresh: refreshUnitsList } = useAsyncData(
    'measurement-units',
    async () => {
      return await fetchAllActiveUnits()
    },
  )

  const { data: expenseNatures } = useAsyncData(
    'expense-natures-select',
    fetchAllActiveExpenseNatures,
  )
  const { data: productClasses } = useAsyncData(
    'product-classes-select',
    fetchAllActiveProductClasses,
  )
  const { data: allCharacteristicKeys, refresh: refreshCharacteristicKeys } = useAsyncData(
    'characteristic-keys-select',
    fetchAllSelectableKeys,
  )

  // Edit product modal (admin)
  const isEditModalOpen = ref(false)

  const openEditModal = () => {
    if (!product.value) return
    isEditModalOpen.value = true
  }

  // Toggle status (admin)
  const isTogglingStatus = ref(false)

  const handleToggleStatus = async () => {
    if (!product.value) return
    isTogglingStatus.value = true
    try {
      const willActivate = !product.value.is_active
      await toggleProductStatus(product.value)
      toast.success(`Produto ${willActivate ? 'ativado' : 'inativado'} com sucesso!`)
      await refresh()
    } catch (e) {
      console.error(e)
      toast.error('Erro ao alterar status do produto.')
    } finally {
      isTogglingStatus.value = false
    }
  }

  // Add unit logic
  const isAddingUnit = ref(false)
  const addUnitSearch = ref('')
  const addUnitError = ref('')
  const adding = ref(false)

  const addUnit = async () => {
    const rawVal = addUnitSearch.value
    const searchStr =
      typeof rawVal === 'string' ? rawVal.trim() : (rawVal as { name?: string })?.name?.trim()

    if (!searchStr) return
    adding.value = true
    addUnitError.value = ''

    try {
      await addProductUnit(productId, searchStr)

      await refresh() // reload product with units
      await refreshUnitsList()

      isAddingUnit.value = false
      addUnitSearch.value = ''
    } catch (e: unknown) {
      addUnitError.value = e instanceof Error ? e.message : String(e)
    } finally {
      adding.value = false
    }
  }

  const cancelAddUnit = () => {
    isAddingUnit.value = false
    addUnitError.value = ''
    addUnitSearch.value = ''
  }

  // Delete unit confirmation modal
  const isDeleteUnitModalOpen = ref(false)
  const unitToDelete = ref<ProductUnitDetail | null>(null)
  const isDeletingUnit = ref(false)

  const openDeleteUnitModal = (unit: ProductUnitDetail) => {
    unitToDelete.value = unit
    isDeleteUnitModalOpen.value = true
  }

  const closeDeleteUnitModal = () => {
    isDeleteUnitModalOpen.value = false
    unitToDelete.value = null
  }

  const confirmDeleteUnit = async () => {
    if (!unitToDelete.value) return
    isDeletingUnit.value = true
    try {
      await removeProductUnit(productId, unitToDelete.value.id)
      toast.success(`Apresentação "${unitToDelete.value.name}" removida com sucesso.`)
      closeDeleteUnitModal()
      await refresh()
      await refreshUnitsList()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao remover apresentação.')
    } finally {
      isDeletingUnit.value = false
    }
  }

  const unitHeaders = [
    { text: 'Apresentação (Unidade)', value: 'name' },
    { text: 'Status', value: 'status', align: 'center' as const },
    { text: 'Registros Alternativos (Aliases)', value: 'aliases' },
    { text: 'Ações', value: 'actions', align: 'right' as const },
  ]

  // Product characteristics (Key : Value) logic
  const isCharacteristicModalOpen = ref(false)
  const editingCharacteristic = ref<ProductCharacteristicDetail | null>(null)

  // Delete characteristic confirmation modal
  const isDeleteCharacteristicModalOpen = ref(false)
  const characteristicToDelete = ref<ProductCharacteristicDetail | null>(null)
  const isDeletingCharacteristic = ref(false)

  const openAddCharacteristic = () => {
    editingCharacteristic.value = null
    isCharacteristicModalOpen.value = true
  }

  const openEditCharacteristic = (char: ProductCharacteristicDetail) => {
    editingCharacteristic.value = char
    isCharacteristicModalOpen.value = true
  }

  const handleCharacteristicSaved = async () => {
    await Promise.all([refresh(), refreshCharacteristicKeys()])
  }

  const openDeleteCharacteristicModal = (char: ProductCharacteristicDetail) => {
    characteristicToDelete.value = char
    isDeleteCharacteristicModalOpen.value = true
  }

  const closeDeleteCharacteristicModal = () => {
    isDeleteCharacteristicModalOpen.value = false
    characteristicToDelete.value = null
  }

  const confirmDeleteCharacteristic = async () => {
    if (!characteristicToDelete.value) return
    isDeletingCharacteristic.value = true
    try {
      await removeProductCharacteristic(
        characteristicToDelete.value.id,
        `${characteristicToDelete.value.key_name}: ${characteristicToDelete.value.value}`,
      )
      toast.success('Característica removida do produto.')
      closeDeleteCharacteristicModal()
      await refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e))
    } finally {
      isDeletingCharacteristic.value = false
    }
  }

  // Batch product characteristics logic
  const isBatchCharacteristicModalOpen = ref(false)

  const openBatchCharacteristicModal = () => {
    isBatchCharacteristicModalOpen.value = true
  }

  const characteristicHeaders = [
    { text: 'Chave (Característica)', value: 'key_name' },
    { text: 'Valor', value: 'value' },
    { text: 'Status da Chave', value: 'status', align: 'center' as const },
    { text: 'Ações', value: 'actions', align: 'right' as const },
  ]

  // Real Products (Commercial References) logic
  const { fetchAllActiveBrands } = useBrands()
  const { data: allActiveBrands, refresh: refreshBrands } = useAsyncData(
    'all-active-brands',
    fetchAllActiveBrands,
  )
  const brandSuggestions = computed(() =>
    (allActiveBrands.value || []).map((b) => b.name).filter(Boolean),
  )

  const isRealProductModalOpen = ref(false)
  const editingRealProduct = ref<RealProduct | null>(null)

  // Delete Real Product modal
  const isDeleteRealProductModalOpen = ref(false)
  const realProductToDelete = ref<RealProduct | null>(null)
  const isDeletingRealProduct = ref(false)

  const ensureValidUrl = (url: string | null | undefined): string => {
    if (!url) return ''
    const trimmed = url.trim()
    if (!trimmed) return ''
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed
    }
    return `https://${trimmed}`
  }

  const openAddRealProduct = () => {
    editingRealProduct.value = null
    isRealProductModalOpen.value = true
  }

  const openEditRealProduct = (item: RealProduct) => {
    editingRealProduct.value = item
    isRealProductModalOpen.value = true
  }

  const handleRealProductSaved = async () => {
    await Promise.all([refresh(), refreshBrands()])
  }

  const openDeleteRealProduct = (item: RealProduct) => {
    realProductToDelete.value = item
    isDeleteRealProductModalOpen.value = true
  }

  const closeDeleteRealProductModal = () => {
    isDeleteRealProductModalOpen.value = false
    realProductToDelete.value = null
  }

  const confirmDeleteRealProduct = async () => {
    if (!realProductToDelete.value) return
    isDeletingRealProduct.value = true
    try {
      await removeRealProduct(realProductToDelete.value.id, realProductToDelete.value.name)
      toast.success(`Produto real "${realProductToDelete.value.name}" removido com sucesso.`)
      closeDeleteRealProductModal()
      await refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao remover produto real.')
    } finally {
      isDeletingRealProduct.value = false
    }
  }

  // Keywords State & Handlers
  const { data: allDistinctKeywords, refresh: refreshDistinctKeywords } = useAsyncData(
    'distinct-keywords',
    fetchAllDistinctKeywords,
  )

  const newKeywordInput = ref('')
  const isAddingKeyword = ref(false)
  const keywordError = ref('')
  const isDeleteKeywordModalOpen = ref(false)
  const keywordToDelete = ref<ProductKeyword | null>(null)
  const isDeletingKeyword = ref(false)

  const handleAddKeyword = async () => {
    const raw = newKeywordInput.value?.trim()
    if (!raw) return

    keywordError.value = ''
    isAddingKeyword.value = true

    try {
      if (raw.includes(',') || raw.includes(';') || raw.includes('\n')) {
        await batchAddProductKeywords(productId, raw)
        toast.success('Palavras-chave adicionadas com sucesso!')
      } else {
        await addProductKeyword(productId, raw)
        toast.success(`Palavra-chave "${raw}" adicionada!`)
      }
      newKeywordInput.value = ''
      await Promise.all([refresh(), refreshDistinctKeywords()])
    } catch (e: unknown) {
      keywordError.value = e instanceof Error ? e.message : 'Erro ao adicionar palavra-chave.'
      toast.error(keywordError.value)
    } finally {
      isAddingKeyword.value = false
    }
  }

  const openDeleteKeywordModal = (kw: ProductKeyword) => {
    keywordToDelete.value = kw
    isDeleteKeywordModalOpen.value = true
  }

  const closeDeleteKeywordModal = () => {
    isDeleteKeywordModalOpen.value = false
    keywordToDelete.value = null
  }

  const confirmDeleteKeyword = async () => {
    if (!keywordToDelete.value) return
    isDeletingKeyword.value = true
    try {
      await removeProductKeyword(keywordToDelete.value.id, keywordToDelete.value.keyword, productId)
      toast.success(`Palavra-chave "${keywordToDelete.value.keyword}" removida com sucesso.`)
      closeDeleteKeywordModal()
      await Promise.all([refresh(), refreshDistinctKeywords()])
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao remover palavra-chave.')
    } finally {
      isDeletingKeyword.value = false
    }
  }

  const realProductHeaders = [
    { text: 'Marca', value: 'brand' },
    { text: 'Modelo / Nome Comercial', value: 'name' },
    { text: 'Link de Referência', value: 'link' },
    { text: 'Cadastrado em', value: 'created_at', align: 'center' as const },
    { text: 'Ações', value: 'actions', align: 'right' as const },
  ]

  const demandHeaders = [
    { text: 'Demanda', value: 'name' },
    { text: 'Nº Processo', value: 'process_number' },
    { text: 'Status', value: 'status', align: 'center' as const },
    { text: 'Data Disputa', value: 'dispute_date', align: 'center' as const },
    { text: 'Quantidade', value: 'quantity', align: 'right' as const },
  ]

  const { canGoBack } = useWindowActions()

  const goBack = () => {
    if (canGoBack()) {
      router.back()
    } else {
      router.push(APP_ROUTES.products.index)
    }
  }

  useHead({
    title: computed(() =>
      product.value?.name ? `Produto: ${product.value.name}` : 'Detalhes do Produto',
    ),
  })
</script>

<template>
  <UiContainer>
    <!-- Barra superior: navegação, título e ações -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-4 ga-2">
      <div class="d-flex align-center ga-2">
        <UiButton
          color="default"
          icon="arrowLeft"
          size="sm"
          tooltip="Voltar"
          variant="ghost"
          @click="goBack"
        />
        <div>
          <div class="d-flex align-center ga-2 flex-wrap">
            <h1 class="text-h5 font-weight-bold">{{ product?.name || 'Produto' }}</h1>
            <UiChip
              v-if="product"
              :color="product.is_active ? 'success' : 'error'"
              size="sm"
              variant="solid"
            >
              {{ product.is_active ? 'ATIVO' : 'INATIVO' }}
            </UiChip>
          </div>
          <div class="text-caption text-medium-emphasis">Detalhes e configurações do produto</div>
        </div>
      </div>

      <div v-if="product" class="d-flex align-center ga-2 flex-wrap">
        <UiButton
          color="success"
          :disabled="!product.is_active"
          prepend-icon="transfer"
          size="sm"
          variant="soft"
          @click="isTransferModalOpen = true"
        >
          Transportar para Demanda
        </UiButton>
        <UiButton
          color="info"
          prepend-icon="copy"
          size="sm"
          variant="soft"
          @click="isDuplicateModalOpen = true"
        >
          Duplicar Produto
        </UiButton>
        <UiButton
          v-if="isAdmin"
          color="primary"
          prepend-icon="edit"
          size="sm"
          variant="soft"
          @click="openEditModal"
        >
          Editar Produto
        </UiButton>
        <UiButton
          v-if="isAdmin"
          :color="product.is_active ? 'warning' : 'success'"
          :loading="isTogglingStatus"
          :prepend-icon="product.is_active ? 'lock' : 'check'"
          size="sm"
          variant="soft"
          @click="handleToggleStatus"
        >
          {{ product.is_active ? 'Inativar Produto' : 'Ativar Produto' }}
        </UiButton>
      </div>
    </div>

    <!-- Carregando -->
    <div v-if="pending" class="text-center py-10">
      <UiProgressCircular color="primary" indeterminate size="48" width="3" />
    </div>

    <template v-else-if="product">
      <!-- Dados do Produto -->
      <UiRow class="mb-4">
        <UiCol cols="12">
          <UiCard title="Dados do Produto" variant="outline">
            <div class="pa-4">
              <UiRow>
                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Natureza de Despesa
                  </div>
                  <div v-if="product.expense_natures" class="d-flex align-center ga-2 mt-1">
                    <UiChip color="blue-grey" label size="sm" variant="soft">
                      {{ product.expense_natures.id }}
                    </UiChip>
                    <span class="text-body-1">{{ product.expense_natures.name }}</span>
                  </div>
                  <div v-else class="text-body-1 text-medium-emphasis">Não informada</div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Classe do Produto
                  </div>
                  <div v-if="product.product_classes" class="d-flex align-center ga-2 mt-1">
                    <UiChip color="deep-purple" label size="sm" variant="soft">
                      {{ product.product_classes.id }}
                    </UiChip>
                    <span class="text-body-1">{{ product.product_classes.name }}</span>
                  </div>
                  <div v-else class="text-body-1 text-medium-emphasis">Não informada</div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    CATMAT
                  </div>
                  <div class="mt-1">
                    <UiChip v-if="product.cat_mat" color="primary" label size="sm" variant="soft">
                      {{ product.cat_mat }}
                    </UiChip>
                    <span v-else class="text-body-1 text-medium-emphasis">Não informado</span>
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    CATBEC
                  </div>
                  <div class="mt-1">
                    <UiChip
                      v-if="product.cat_bec"
                      append-icon="externalLink"
                      color="secondary"
                      :href="getBecProductUrl(product.cat_bec)"
                      label
                      rel="noopener noreferrer"
                      size="sm"
                      target="_blank"
                      title="Abrir página do item no catálogo BEC"
                      variant="soft"
                    >
                      {{ product.cat_bec }}
                    </UiChip>
                    <span v-else class="text-body-1 text-medium-emphasis">Não informado</span>
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Criado por
                  </div>
                  <div class="text-body-1">
                    {{ product.profiles?.name || product.created_by || '-' }}
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Criado em
                  </div>
                  <div class="text-body-1">{{ formatDateTime(product.created_at) }}</div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Última atualização
                  </div>
                  <div class="text-body-1">{{ formatDateTime(product.updated_at) }}</div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    ID do Produto
                  </div>
                  <div class="d-flex align-center ga-1">
                    <span class="text-caption text-medium-emphasis font-weight-mono">
                      {{ product.id }}
                    </span>
                    <UiTooltip text="Copiar ID">
                      <template #activator="{ props }">
                        <UiButton
                          v-bind="props"
                          color="default"
                          icon="copy"
                          size="sm"
                          variant="ghost"
                          @click="copy(product.id, 'ID copiado!')"
                        />
                      </template>
                    </UiTooltip>
                  </div>
                </UiCol>
              </UiRow>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Apresentações -->
      <UiRow class="mb-4">
        <UiCol cols="12">
          <UiCard variant="outline">
            <template #header>
              <UiIcon class="mr-2" color="primary" name="categories" />
              Apresentações (Unidades de Medida)
              <UiSpacer />
              <UiButton
                v-if="!isAddingUnit"
                color="primary"
                prepend-icon="add"
                size="sm"
                variant="soft"
                @click="isAddingUnit = true"
              >
                Vincular Nova
              </UiButton>
            </template>

            <div class="pa-4">
              <div class="text-body-2 text-medium-emphasis mb-4">
                Unidades de medida disponíveis para este produto nas demandas. Os registros
                alternativos (aliases) de cada unidade são usados no pagamento da nota de empenho.
              </div>

              <UiSlideYTransition>
                <div v-if="isAddingUnit" class="mb-5 pa-4 rounded-lg bg-surface-variant">
                  <div class="text-subtitle-2 font-weight-bold mb-1">Vincular Nova Unidade</div>
                  <div class="text-caption text-medium-emphasis mb-4">
                    Selecione uma unidade existente na lista ou digite um novo nome para cadastrar.
                  </div>

                  <UiCombobox
                    v-model="addUnitSearch"
                    bg-color="surface"
                    hide-details
                    item-title="name"
                    item-value="name"
                    :items="allMeasurementUnits || []"
                    label="Buscar ou criar unidade (ex: Bisnaga 90g)"
                    :return-object="false"
                    rounded="lg"
                    size="md"
                    variant="outline"
                  />
                  <UiAlert v-if="addUnitError" class="mt-3" size="sm" type="error">
                    {{ addUnitError }}
                  </UiAlert>
                  <div class="d-flex justify-end mt-4 ga-2">
                    <UiButton variant="ghost" @click="cancelAddUnit">Cancelar</UiButton>
                    <UiButton color="primary" :loading="adding" variant="solid" @click="addUnit">
                      Adicionar Unidade
                    </UiButton>
                  </div>
                </div>
              </UiSlideYTransition>
            </div>

            <UiTable :headers="unitHeaders" :items="(product.units as ProductUnitDetail[]) || []">
              <template #item-name="{ item }">
                <span class="text-body-1 font-weight-medium">{{ item.name }}</span>
              </template>

              <template #item-status="{ item }">
                <UiChip :color="item.is_pending ? 'warning' : 'success'" size="sm" variant="soft">
                  {{ item.is_pending ? 'Pendente' : 'Ativa' }}
                </UiChip>
              </template>

              <template #item-aliases="{ item }">
                <div v-if="item.aliases?.length > 0" class="d-flex flex-wrap ga-1">
                  <UiChip
                    v-for="alias in item.aliases"
                    :key="alias.id"
                    color="info"
                    size="sm"
                    variant="soft"
                  >
                    {{ alias.code }} - {{ alias.name }}
                  </UiChip>
                </div>
                <span v-else class="text-medium-emphasis">Sem registros alternativos</span>
              </template>

              <template #item-actions="{ item }">
                <UiActionButton
                  action="delete"
                  tooltip="Remover apresentação"
                  @click="openDeleteUnitModal(item as ProductUnitDetail)"
                />
              </template>

              <template #empty>
                <div class="text-center py-4">
                  <div class="text-body-1 font-weight-medium">Nenhuma apresentação vinculada</div>
                  <div class="text-caption text-medium-emphasis">
                    Vincule apresentações para utilizar este produto em demandas.
                  </div>
                </div>
              </template>
            </UiTable>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Características do Produto (Chave : Valor) -->
      <UiRow class="mb-4">
        <UiCol cols="12">
          <UiCard variant="outline">
            <template #header>
              <UiIcon class="mr-2" color="teal" name="categories" />
              Características do Produto (Chave : Valor)
              <UiSpacer />
              <div class="d-flex ga-2">
                <UiButton
                  color="primary"
                  prepend-icon="playlistAdd"
                  size="sm"
                  variant="tonal"
                  @click="openBatchCharacteristicModal"
                >
                  Inserir em Lote
                </UiButton>
                <UiButton
                  color="primary"
                  prepend-icon="add"
                  size="sm"
                  variant="soft"
                  @click="openAddCharacteristic"
                >
                  Adicionar Característica
                </UiButton>
              </div>
            </template>

            <div class="pa-4">
              <div class="text-body-2 text-medium-emphasis mb-1">
                Especifique atributos técnicos ou físicos no formato
                <strong>Chave : Valor</strong> (ex: <em>Cor : Branca</em>, <em>Ponta : 1.0mm</em>).
                Caso a chave ainda não exista na lista, basta digitá-la para cadastrá-la
                automaticamente.
              </div>
            </div>

            <UiTable
              :headers="characteristicHeaders"
              :items="(product.characteristics as ProductCharacteristicDetail[]) || []"
            >
              <template #item-key_name="{ item }">
                <span class="text-body-1 font-weight-bold">{{ item.key_name }}</span>
              </template>

              <template #item-value="{ item }">
                <UiChip color="teal" label size="sm" variant="soft">
                  {{ item.value }}
                </UiChip>
              </template>

              <template #item-status="{ item }">
                <UiChip :color="item.is_pending ? 'warning' : 'success'" size="sm" variant="soft">
                  {{ item.is_pending ? 'Chave Pendente' : 'Padronizada' }}
                </UiChip>
              </template>

              <template #item-actions="{ item }">
                <div class="d-flex justify-end ga-1">
                  <UiActionButton
                    action="edit"
                    tooltip="Editar valor"
                    @click="openEditCharacteristic(item)"
                  />
                  <UiActionButton
                    action="delete"
                    tooltip="Remover característica"
                    @click="openDeleteCharacteristicModal(item)"
                  />
                </div>
              </template>

              <template #empty>
                <div class="text-center py-4">
                  <div class="text-body-1 font-weight-medium">
                    Nenhuma característica cadastrada
                  </div>
                  <div class="text-caption text-medium-emphasis">
                    Adicione pares de Chave : Valor para detalhar as especificações deste produto.
                  </div>
                </div>
              </template>
            </UiTable>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Produtos Reais (Referências de Mercado) -->
      <UiRow class="mb-4">
        <UiCol cols="12">
          <UiCard variant="outline">
            <template #header>
              <UiIcon class="mr-2" color="primary" name="packageSolid" />
              Produtos Reais (Referências de Mercado)
              <UiChip
                v-if="product.real_products?.length"
                class="ml-2"
                color="primary"
                label
                size="xs"
                variant="soft"
              >
                {{ product.real_products.length }}
              </UiChip>
              <UiSpacer />
              <UiButton
                color="primary"
                prepend-icon="add"
                size="sm"
                variant="soft"
                @click="openAddRealProduct"
              >
                Adicionar Produto Real
              </UiButton>
            </template>

            <div class="pa-4">
              <div class="text-body-2 text-medium-emphasis">
                Produtos comerciais reais existentes no mercado que atendem às especificações
                técnicas deste item (marca, modelo e link de referência para consulta de preços e
                compras).
              </div>
            </div>

            <UiTable
              :headers="realProductHeaders"
              :items="(product.real_products as RealProduct[]) || []"
            >
              <template #item-brand="{ item }">
                <NuxtLink
                  v-if="item.brand_id"
                  class="text-decoration-none"
                  :title="`Ver produtos da marca ${item.brand}`"
                  :to="APP_ROUTES.brands.detail(item.brand_id)"
                >
                  <UiChip color="primary" label size="sm" variant="soft">
                    <UiIcon class="mr-1" name="tag" size="12" />
                    {{ item.brand }}
                  </UiChip>
                </NuxtLink>
                <UiChip v-else color="primary" label size="sm" variant="soft">
                  {{ item.brand }}
                </UiChip>
              </template>

              <template #item-name="{ item }">
                <span class="text-body-1 font-weight-medium">{{ item.name }}</span>
              </template>

              <template #item-link="{ item }">
                <UiButton
                  v-if="item.link"
                  append-icon="externalLink"
                  color="info"
                  :href="ensureValidUrl(item.link)"
                  rel="noopener noreferrer"
                  size="xs"
                  target="_blank"
                  title="Abrir link de referência comercial"
                  variant="tonal"
                >
                  Acessar Link
                </UiButton>
                <span v-else class="text-caption text-medium-emphasis">Não informado</span>
              </template>

              <template #item-created_at="{ item }">
                <span class="text-caption text-medium-emphasis">{{
                  formatDate(item.created_at)
                }}</span>
              </template>

              <template #item-actions="{ item }">
                <div class="d-flex justify-end ga-1">
                  <UiActionButton
                    action="edit"
                    tooltip="Editar produto real"
                    @click="openEditRealProduct(item as RealProduct)"
                  />
                  <UiActionButton
                    action="delete"
                    tooltip="Remover produto real"
                    @click="openDeleteRealProduct(item as RealProduct)"
                  />
                </div>
              </template>

              <template #empty>
                <div class="text-center py-6">
                  <UiIcon class="mb-2" color="disabled" name="packageSolid" size="36" />
                  <div class="text-body-1 font-weight-medium">Nenhum produto real cadastrado</div>
                  <div class="text-caption text-medium-emphasis">
                    Cadastre marcas e modelos comerciais de mercado com links de referência para
                    este produto.
                  </div>
                </div>
              </template>
            </UiTable>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Palavras-Chave (Keywords) -->
      <UiRow class="mb-4">
        <UiCol cols="12">
          <UiCard variant="outline">
            <template #header>
              <UiIcon class="mr-2" color="deep-purple" name="tag" />
              Palavras-Chave (Keywords)
              <UiChip
                v-if="product.keywords?.length"
                class="ml-2"
                color="deep-purple"
                label
                size="xs"
                variant="soft"
              >
                {{ product.keywords.length }}
              </UiChip>
              <UiSpacer />
            </template>

            <div class="pa-4">
              <div class="text-body-2 text-medium-emphasis mb-3">
                Termos, sinônimos ou palavras-chave associadas a este produto. Elas facilitam a
                indexação e são utilizadas na busca rápida do catálogo e nas demandas.
              </div>

              <!-- Input de adição -->
              <div class="d-flex flex-wrap align-center ga-2 mb-4">
                <div style="flex: 1; min-width: 260px">
                  <UiCombobox
                    v-model="newKeywordInput"
                    hide-details
                    :items="allDistinctKeywords || []"
                    label="Digite uma palavra-chave (ou separe várias por vírgula)"
                    placeholder="Ex: caneta, esferográfica, azul, escrita..."
                    :return-object="false"
                    rounded="lg"
                    size="sm"
                    variant="outline"
                    @keydown.enter.prevent="handleAddKeyword"
                  />
                </div>
                <UiButton
                  color="deep-purple"
                  :disabled="!newKeywordInput || !newKeywordInput.trim()"
                  :loading="isAddingKeyword"
                  prepend-icon="add"
                  size="md"
                  variant="solid"
                  @click="handleAddKeyword"
                >
                  Adicionar
                </UiButton>
              </div>

              <UiAlert v-if="keywordError" class="mb-3" size="sm" type="error">
                {{ keywordError }}
              </UiAlert>

              <!-- Lista de Chips -->
              <div
                v-if="product.keywords && product.keywords.length > 0"
                class="d-flex flex-wrap align-center ga-2 pt-1"
              >
                <UiChip
                  v-for="kw in product.keywords"
                  :key="kw.id"
                  class="font-weight-medium"
                  closable
                  color="deep-purple"
                  size="md"
                  variant="soft"
                  @click:close="openDeleteKeywordModal(kw)"
                >
                  <UiIcon class="mr-1" name="tag" size="14" />
                  {{ kw.keyword }}
                </UiChip>
              </div>

              <!-- Estado vazio -->
              <div v-else class="text-center py-6 border-dashed rounded-lg">
                <UiIcon class="mb-2" color="disabled" name="tag" size="32" />
                <div class="text-body-2 font-weight-medium">Nenhuma palavra-chave cadastrada</div>
                <div class="text-caption text-medium-emphasis">
                  Adicione palavras-chave para tornar a busca deste produto mais rápida e precisa.
                </div>
              </div>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Utilizado em demandas -->
      <UiRow>
        <UiCol cols="12">
          <UiCard title="Utilizado em Demandas" variant="outline">
            <UiTable
              :headers="demandHeaders"
              :items="productDemands || []"
              :loading="demandsPending"
            >
              <template #item-name="{ item }">
                <NuxtLink
                  class="text-primary font-weight-medium text-decoration-none"
                  :to="APP_ROUTES.demands.detail(item.id)"
                >
                  {{ item.name }}
                </NuxtLink>
              </template>

              <template #item-process_number="{ item }">
                <span class="text-body-2">{{ item.process_number || '-' }}</span>
              </template>

              <template #item-status="{ item }">
                <UiChip :color="getDemandStatusColor(item.status)" size="sm" variant="soft">
                  {{ formatDemandStatus(item.status) }}
                </UiChip>
              </template>

              <template #item-dispute_date="{ item }">
                <span class="text-body-2">{{ formatDate(item.dispute_date) }}</span>
              </template>

              <template #item-quantity="{ item }">
                <span class="font-weight-medium">
                  {{ item.quantity }} {{ item.unit_name || '' }}
                </span>
              </template>

              <template #empty>
                <div class="text-center py-4">
                  <div class="text-body-1 font-weight-medium">
                    Este produto ainda não foi usado em nenhuma demanda
                  </div>
                </div>
              </template>
            </UiTable>
          </UiCard>
        </UiCol>
      </UiRow>
    </template>

    <div v-else>
      <UiAlert type="error" variant="soft">Produto não encontrado.</UiAlert>
    </div>

    <!-- Edit Product Modal (Admin) -->
    <ProductEditModal
      v-model="isEditModalOpen"
      :expense-natures="expenseNatures || []"
      :product="product"
      :product-classes="productClasses || []"
      :product-id="productId"
      @saved="refresh"
    />

    <!-- Modal Confirmação de Exclusão de Apresentação -->
    <UiModal v-model="isDeleteUnitModalOpen" max-width="480px" title="Remover Apresentação">
      <div class="py-2">
        <p class="text-body-1 mb-2">
          Deseja realmente remover a apresentação
          <strong>"{{ unitToDelete?.name }}"</strong> deste produto?
        </p>
        <UiAlert color="info" size="sm" variant="soft">
          As demandas que já utilizam esta unidade de medida não serão impactadas.
        </UiAlert>
      </div>

      <template #actions>
        <UiButton :disabled="isDeletingUnit" variant="ghost" @click="closeDeleteUnitModal">
          Cancelar
        </UiButton>
        <UiButton
          color="error"
          :loading="isDeletingUnit"
          variant="solid"
          @click="confirmDeleteUnit"
        >
          Confirmar Remoção
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal Adicionar / Editar Característica -->
    <ProductCharacteristicModal
      v-model="isCharacteristicModalOpen"
      :characteristic="editingCharacteristic"
      :product-id="productId"
      :selectable-keys="allCharacteristicKeys || []"
      @saved="handleCharacteristicSaved"
    />

    <!-- Modal Inserir Características em Lote -->
    <ProductCharacteristicBatchModal
      v-model="isBatchCharacteristicModalOpen"
      :existing-characteristics="(product?.characteristics as ProductCharacteristicDetail[]) || []"
      :product-id="productId"
      :selectable-keys="allCharacteristicKeys || []"
      @saved="handleCharacteristicSaved"
    />

    <!-- Modal Confirmação de Exclusão de Característica -->
    <UiModal
      v-model="isDeleteCharacteristicModalOpen"
      max-width="480px"
      title="Remover Característica"
    >
      <div class="py-2">
        <p class="text-body-1 mb-2">
          Deseja realmente remover a característica
          <strong
            >"{{ characteristicToDelete?.key_name }}: {{ characteristicToDelete?.value }}"</strong
          >
          deste produto?
        </p>
      </div>

      <template #actions>
        <UiButton
          :disabled="isDeletingCharacteristic"
          variant="ghost"
          @click="closeDeleteCharacteristicModal"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="error"
          :loading="isDeletingCharacteristic"
          variant="solid"
          @click="confirmDeleteCharacteristic"
        >
          Confirmar Remoção
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal Adicionar/Editar Produto Real -->
    <ProductRealProductModal
      v-model="isRealProductModalOpen"
      :brand-suggestions="brandSuggestions"
      :product-id="productId"
      :real-product="editingRealProduct"
      @saved="handleRealProductSaved"
    />

    <!-- Modal Confirmar Exclusão de Produto Real -->
    <UiModal v-model="isDeleteRealProductModalOpen" max-width="440px" title="Confirmar Exclusão">
      <div class="py-2">
        <p class="text-body-1">
          Tem certeza que deseja remover o produto real
          <strong>"{{ realProductToDelete?.name }}"</strong> (Marca:
          <strong>{{ realProductToDelete?.brand }}</strong
          >)?
        </p>
        <p class="text-caption text-medium-emphasis mt-2">
          Esta referência comercial será desvinculada deste produto técnico.
        </p>
      </div>

      <template #actions>
        <div class="d-flex justify-end ga-2 w-100">
          <UiButton variant="ghost" @click="closeDeleteRealProductModal">Cancelar</UiButton>
          <UiButton
            color="error"
            :loading="isDeletingRealProduct"
            variant="solid"
            @click="confirmDeleteRealProduct"
          >
            Excluir
          </UiButton>
        </div>
      </template>
    </UiModal>

    <!-- Modal Confirmar Exclusão de Palavra-Chave -->
    <UiModal v-model="isDeleteKeywordModalOpen" max-width="440px" title="Remover Palavra-Chave">
      <div class="py-2">
        <p class="text-body-1">
          Tem certeza que deseja remover a palavra-chave
          <strong>"{{ keywordToDelete?.keyword }}"</strong> deste produto?
        </p>
      </div>

      <template #actions>
        <div class="d-flex justify-end ga-2 w-100">
          <UiButton variant="ghost" @click="closeDeleteKeywordModal">Cancelar</UiButton>
          <UiButton
            color="error"
            :loading="isDeletingKeyword"
            variant="solid"
            @click="confirmDeleteKeyword"
          >
            Remover
          </UiButton>
        </div>
      </template>
    </UiModal>

    <!-- Modal Duplicar Produto -->
    <ProductDuplicateModal v-model="isDuplicateModalOpen" :product-id="productId" />

    <!-- Modal Transportar Produto para Demanda -->
    <ProductTransferToDemandModal
      v-model="isTransferModalOpen"
      :product="transferTarget"
      @transferred="() => refreshProductDemands()"
    />
  </UiContainer>
</template>
