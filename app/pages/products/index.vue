<script setup lang="ts">
  import type { ProductRow } from '~/composables/useProducts'
  import { useZodForm } from '~/composables/useZodForm'
  import { productFormSchema } from '~/schemas/forms/product'
  import ProductDuplicateModal from '~/components/products/ProductDuplicateModal.vue'
  import ProductBatchAddModal from '~/components/products/ProductBatchAddModal.vue'
  import ProductTransferToDemandModal from '~/components/products/ProductTransferToDemandModal.vue'
  import type { ProductTransferTarget } from '~/composables/useProductDemandTransfer'

  definePageMeta({
    icon: 'packageSolid',
    middleware: ['uge'],
    navLabel: 'Produtos',
    navSubtitle: 'Catálogo de produtos e naturezas de despesa',
    navColor: 'info',
    navGroup: 'management',
    navOrder: 20,
    roles: ['admin', 'uge'],
    showIn: ['drawer', 'home'],
  })

  useHead({ title: 'Gerenciar Produtos' })

  const { fetchProducts, createProduct, updateProduct, toggleProductStatus } = useProducts()
  const { getBecProductUrl } = useSystemSettings()

  const { fetchAllActiveExpenseNatures, registerPendingExpenseNature } = useExpenseNatures()
  const { fetchAllActiveProductClasses, registerPendingProductClass } = useProductClasses()

  // Pagination & Filter State
  const { currentPage, itemsPerPage, totalItems, totalPages, resetPage } = usePagination()
  const selectedExpenseNature = ref<string | null>(null)
  const statusFilter = ref<string>('active')
  const searchQuery = ref<string>('')

  const { data: expenseNatures } = useAsyncData('expense-natures', fetchAllActiveExpenseNatures)
  const { data: productClasses } = useAsyncData('product-classes', fetchAllActiveProductClasses)

  const {
    data: products,
    pending,
    refresh,
  } = useAsyncData(
    'products-admin',
    async () => {
      const result = await fetchProducts(
        currentPage.value,
        itemsPerPage.value,
        selectedExpenseNature.value,
        statusFilter.value,
        searchQuery.value,
      )
      totalItems.value = result.count
      return result.data
    },
    {
      watch: [currentPage, selectedExpenseNature, statusFilter, searchQuery],
    },
  )

  watch([selectedExpenseNature, statusFilter, searchQuery], () => {
    resetPage()
  })

  const hasActiveFilters = computed(
    () =>
      Boolean(searchQuery.value.trim()) ||
      Boolean(selectedExpenseNature.value) ||
      statusFilter.value !== 'active',
  )

  const clearProductFilters = () => {
    searchQuery.value = ''
    selectedExpenseNature.value = null
    statusFilter.value = 'active'
  }

  const modal = useModal()
  const { errors, defineField, resetForm, handleSubmit } = useZodForm(productFormSchema, {
    id: '',
    name: '',
    expense_nature_id: null,
    is_suggesting_nature: false,
    suggested_nature_id: '',
    suggested_nature_name: '',
    product_class_id: null,
    is_suggesting_class: false,
    suggested_class_id: '',
    suggested_class_name: '',
    cat_mat: null,
    cat_bec: null,
    is_active: true,
  })

  const [name, nameProps] = defineField('name')
  const [expenseNatureId, expenseNatureIdProps] = defineField('expense_nature_id')
  const [productClassId, productClassIdProps] = defineField('product_class_id')
  const [isSuggestingNature, isSuggestingNatureProps] = defineField('is_suggesting_nature')
  const [suggestedNatureId, suggestedNatureIdProps] = defineField('suggested_nature_id')
  const [suggestedNatureName, suggestedNatureNameProps] = defineField('suggested_nature_name')
  const [isSuggestingClass, isSuggestingClassProps] = defineField('is_suggesting_class')
  const [suggestedClassId, suggestedClassIdProps] = defineField('suggested_class_id')
  const [suggestedClassName, suggestedClassNameProps] = defineField('suggested_class_name')
  const [catMat, catMatProps] = defineField('cat_mat')
  const [catBec, catBecProps] = defineField('cat_bec')
  const [isActive, isActiveProps] = defineField('is_active')
  const editingId = ref('')

  const isEditing = computed(() => !!editingId.value)

  // Duplicate Product Modal State
  const toast = useToast()
  const isDuplicateModalOpen = ref(false)
  const selectedDuplicateProductId = ref<string | null>(null)

  // Batch Add Modal State
  const isBatchModalOpen = ref(false)

  // Transfer to Demand Modal State
  const isTransferModalOpen = ref(false)
  const productToTransfer = ref<ProductTransferTarget | null>(null)

  const openTransferModal = (product: ProductRow) => {
    productToTransfer.value = {
      id: product.id,
      name: product.name,
      cat_mat: product.cat_mat,
      cat_bec: product.cat_bec,
      is_active: product.is_active,
    }
    isTransferModalOpen.value = true
  }

  const onBatchSaved = async (count: number) => {
    toast.success(
      `${count} produto${count === 1 ? '' : 's'} cadastrado${count === 1 ? '' : 's'} em lote com sucesso!`,
    )
    await refresh()
  }

  const openDuplicateModal = (productId: string) => {
    selectedDuplicateProductId.value = productId
    isDuplicateModalOpen.value = true
  }

  const openAddModal = () => {
    resetForm({
      values: {
        id: '',
        name: '',
        expense_nature_id: null,
        is_suggesting_nature: false,
        suggested_nature_id: '',
        suggested_nature_name: '',
        product_class_id: null,
        is_suggesting_class: false,
        suggested_class_id: '',
        suggested_class_name: '',
        cat_mat: null,
        cat_bec: null,
        is_active: true,
      },
    })
    editingId.value = ''
    modal.open()
  }

  const openEditModal = (product: ProductRow) => {
    resetForm({
      values: {
        ...product,
        expense_nature_id: product.expense_nature_id || null,
        is_suggesting_nature: false,
        suggested_nature_id: '',
        suggested_nature_name: '',
        product_class_id: product.product_class_id || null,
        is_suggesting_class: false,
        suggested_class_id: '',
        suggested_class_name: '',
        cat_mat: product.cat_mat ?? null,
        cat_bec: product.cat_bec ?? null,
        is_active: product.is_active,
      },
    })
    editingId.value = product.id
    modal.open()
  }

  const saveProduct = handleSubmit(async (values) => {
    modal.startSaving()
    modal.error.value = ''
    try {
      let finalExpenseNatureId = values.expense_nature_id
      let finalProductClassId = values.product_class_id

      if (
        values.is_suggesting_nature &&
        values.suggested_nature_id &&
        values.suggested_nature_name
      ) {
        const expenseNature = await registerPendingExpenseNature({
          id: values.suggested_nature_id,
          name: values.suggested_nature_name,
        })
        finalExpenseNatureId = expenseNature.id
      }

      if (values.is_suggesting_class && values.suggested_class_id && values.suggested_class_name) {
        const pClass = await registerPendingProductClass({
          id: values.suggested_class_id,
          name: values.suggested_class_name,
        })
        finalProductClassId = pClass.id
      }

      const payload = {
        name: values.name,
        expense_nature_id: finalExpenseNatureId,
        product_class_id: finalProductClassId,
        cat_mat: values.cat_mat ?? null,
        cat_bec: values.cat_bec ?? null,
        is_active: values.is_active,
      }

      if (isEditing.value && editingId.value) {
        await updateProduct(editingId.value, payload)
      } else {
        await createProduct(payload)
      }

      await refresh()
      modal.close()
    } catch (err) {
      modal.error.value = err instanceof Error ? err.message : String(err)
    } finally {
      modal.stopSaving()
    }
  })

  const toggleStatus = async (item: ProductRow) => {
    try {
      await toggleProductStatus(item)
      await refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e))
    }
  }
</script>

<template>
  <div>
    <UiPageHeader subtitle="Cadastre e gerencie os produtos do sistema" title="Produtos">
    </UiPageHeader>

    <UiCard>
      <template #header>
        <UiIcon class="mr-2" color="primary" name="product" />
        Lista de Produtos
        <UiChip v-if="totalItems > 0" class="ml-2" label size="xs" variant="soft">
          {{ totalItems }}
        </UiChip>
        <UiSpacer />
        <!-- Filtros inline -->
        <div class="d-flex flex-wrap gap-2 align-center">
          <UiInput
            v-model="searchQuery"
            clearable
            hide-details
            label="Buscar por nome, CATMAT ou BEC..."
            prepend-inner-icon="search"
            rounded="lg"
            size="sm"
            style="min-width: 220px; max-width: 320px"
            variant="outline"
          />
          <div class="d-flex gap-2 align-center">
            <UiSelect
              v-model="selectedExpenseNature"
              clearable
              hide-details
              item-title="name"
              item-value="id"
              :items="expenseNatures || []"
              label="Natureza de Despesa"
              rounded="lg"
              size="sm"
              style="min-width: 180px; max-width: 240px"
              variant="outline"
            />
            <UiSelect
              v-model="statusFilter"
              hide-details
              item-title="title"
              item-value="value"
              :items="[
                { title: 'Ativos', value: 'active' },
                { title: 'Inativos', value: 'inactive' },
                { title: 'Todos', value: 'all' },
              ]"
              label="Status"
              rounded="lg"
              size="sm"
              style="min-width: 120px; max-width: 150px"
              variant="outline"
            />
          </div>
          <UiDivider class="mx-2" vertical />
          <div class="d-flex align-center gap-3">
            <UiActionButton
              action="refresh"
              :loading="pending"
              tooltip="Atualizar lista"
              variant="soft"
              @click="refresh"
            />
            <UiButton
              color="secondary"
              prepend-icon="playlistAdd"
              size="sm"
              variant="soft"
              @click="isBatchModalOpen = true"
            >
              Adicionar em Lote
            </UiButton>
            <UiButton color="primary" prepend-icon="add" size="sm" @click="openAddModal">
              Novo Produto
            </UiButton>
          </div>
        </div>
      </template>

      <UiTable
        :headers="[
          { text: 'Nome', value: 'name' },
          { text: 'CATMAT', value: 'cat_mat', align: 'center' },
          { text: 'CATBEC', value: 'cat_bec', align: 'center' },
          { text: 'Natureza de Despesa', value: 'expense_nature', align: 'center' },
          { text: 'Classe', value: 'product_class' },
          { text: 'Status', value: 'is_active', align: 'center' },
          { text: 'Ações', value: 'actions', align: 'right' },
        ]"
        :items="products || []"
        :loading="pending"
      >
        <template #empty>
          <UiEmptyState
            compact
            :description="
              hasActiveFilters
                ? 'Tente limpar os filtros atuais ou buscar por outro nome, CATMAT ou CATBEC.'
                : 'Comece cadastrando um produto individualmente ou importando em lote.'
            "
            icon="product"
            title="Nenhum produto encontrado"
          >
            <UiButton
              v-if="hasActiveFilters"
              color="secondary"
              prepend-icon="clear"
              size="xs"
              variant="soft"
              @click="clearProductFilters"
            >
              Limpar filtros
            </UiButton>
            <UiButton
              color="primary"
              prepend-icon="add"
              size="xs"
              variant="solid"
              @click="openAddModal"
            >
              Cadastrar Produto
            </UiButton>
          </UiEmptyState>
        </template>

        <template #item-name="{ item }">
          <div class="d-flex flex-column ga-1">
            <NuxtLink
              class="font-weight-medium text-primary text-decoration-none"
              :to="APP_ROUTES.products.detail(item.id)"
            >
              {{ item.name }}
            </NuxtLink>
            <div v-if="item.keywords && item.keywords.length > 0" class="d-flex flex-wrap ga-1">
              <UiChip
                v-for="kw in item.keywords.slice(0, 3)"
                :key="kw.id"
                color="deep-purple"
                size="xs"
                variant="tonal"
              >
                {{ kw.keyword }}
              </UiChip>
              <UiChip v-if="item.keywords.length > 3" color="default" size="xs" variant="tonal">
                +{{ item.keywords.length - 3 }}
              </UiChip>
            </div>
          </div>
        </template>
        <template #item-cat_mat="{ item }">
          <UiChip v-if="item.cat_mat" color="primary" label size="xs" variant="soft">
            {{ item.cat_mat }}
          </UiChip>
          <span v-else class="text-medium-emphasis">—</span>
        </template>
        <template #item-cat_bec="{ item }">
          <UiChip
            v-if="item.cat_bec"
            append-icon="externalLink"
            color="secondary"
            :href="getBecProductUrl(item.cat_bec)"
            label
            rel="noopener noreferrer"
            size="xs"
            target="_blank"
            title="Abrir página do item no catálogo BEC"
            variant="soft"
          >
            {{ item.cat_bec }}
          </UiChip>
          <span v-else class="text-medium-emphasis">—</span>
        </template>
        <template #item-expense_nature="{ item }">
          <UiTooltip v-if="item.expense_natures" :text="item.expense_natures.name">
            <template #activator="{ props }">
              <UiChip
                v-bind="props"
                color="blue-grey"
                label
                size="sm"
                :title="item.expense_natures.name"
                variant="soft"
              >
                {{ item.expense_natures.id }}
              </UiChip>
            </template>
          </UiTooltip>
          <span v-else class="text-medium-emphasis">—</span>
        </template>
        <template #item-product_class="{ item }">
          <div v-if="item.product_classes" class="d-flex align-center gap-2">
            <UiChip color="teal" label size="sm" variant="soft">
              {{ item.product_classes.id }}
            </UiChip>
            <span class="text-body-2">{{ item.product_classes.name }}</span>
          </div>
          <span v-else class="text-medium-emphasis">—</span>
        </template>
        <template #item-is_active="{ item }">
          <UiSwitch
            color="success"
            hide-details
            :model-value="item.is_active"
            size="sm"
            @update:model-value="toggleStatus(item)"
          />
        </template>
        <template #item-actions="{ item }">
          <div class="d-flex justify-end gap-2">
            <UiButton
              color="success"
              :disabled="!item.is_active"
              icon="transfer"
              size="xs"
              tooltip="Transportar para demanda"
              variant="ghost"
              @click="openTransferModal(item)"
            />
            <UiActionButton
              action="view"
              :to="APP_ROUTES.products.detail(item.id)"
              tooltip="Ver detalhes do produto"
            />
            <UiActionButton
              action="copy"
              tooltip="Duplicar produto"
              @click="openDuplicateModal(item.id)"
            />
            <UiActionButton
              action="edit"
              color="default"
              tooltip="Editar produto"
              @click="openEditModal(item)"
            />
          </div>
        </template>
      </UiTable>

      <div v-if="totalPages > 1" class="d-flex justify-center pa-4">
        <UiPagination
          v-model="currentPage"
          active-color="primary"
          :length="totalPages"
          rounded="lg"
          total-visible="7"
        />
      </div>
    </UiCard>

    <!-- Add/Edit Modal -->
    <UiModal
      v-model="modal.isOpen.value"
      max-width="500px"
      :title="isEditing ? 'Editar Produto' : 'Novo Produto'"
    >
      <UiAlert v-if="modal.error.value" class="mb-4" size="sm" type="error" variant="soft">
        {{ modal.error.value }}
      </UiAlert>

      <UiInput
        v-model="name"
        v-bind="nameProps"
        class="mb-3"
        :error-messages="errors.name"
        label="Nome do Produto *"
      />

      <div class="d-flex ga-3 mb-3">
        <UiInput
          v-model.number="catMat"
          v-bind="catMatProps"
          :error-messages="errors.cat_mat"
          label="CATMAT (opcional)"
          placeholder="Ex: 123456"
          type="number"
        />
        <UiInput
          v-model.number="catBec"
          v-bind="catBecProps"
          :error-messages="errors.cat_bec"
          label="CATBEC (opcional)"
          placeholder="Ex: 78910"
          type="number"
        />
      </div>

      <UiSwitch
        v-model="isSuggestingNature"
        v-bind="isSuggestingNatureProps"
        class="mb-3"
        color="primary"
        :error-messages="errors.is_suggesting_nature"
        label="Não encontrou a natureza? Sugerir nova"
      />

      <UiAutocomplete
        v-if="!isSuggestingNature"
        v-model="expenseNatureId"
        v-bind="expenseNatureIdProps"
        class="mb-3"
        :error-messages="errors.expense_nature_id"
        :item-title="
          (item: Record<string, unknown>) =>
            typeof item === 'object' && item !== null ? `${item.id} - ${item.name}` : ''
        "
        item-value="id"
        :items="expenseNatures || []"
        label="Natureza de Despesa *"
        rounded="lg"
        size="md"
        variant="outline"
      />

      <div v-else class="d-flex gap-3 mb-3">
        <UiInput
          v-model="suggestedNatureId"
          v-bind="suggestedNatureIdProps"
          :error-messages="errors.suggested_nature_id"
          label="Código (Ex: 33903000)"
        />
        <UiInput
          v-model="suggestedNatureName"
          v-bind="suggestedNatureNameProps"
          :error-messages="errors.suggested_nature_name"
          label="Nome da Natureza"
        />
      </div>

      <UiSwitch
        v-model="isSuggestingClass"
        v-bind="isSuggestingClassProps"
        class="mb-3"
        color="primary"
        :error-messages="errors.is_suggesting_class"
        label="Não encontrou a classe? Sugerir nova"
      />

      <UiAutocomplete
        v-if="!isSuggestingClass"
        v-model="productClassId"
        v-bind="productClassIdProps"
        class="mb-3"
        clearable
        :error-messages="errors.product_class_id"
        :item-title="
          (item: Record<string, unknown>) =>
            typeof item === 'object' && item !== null ? `${item.id} - ${item.name}` : ''
        "
        item-value="id"
        :items="productClasses || []"
        label="Classe de Produto"
        rounded="lg"
        size="md"
        variant="outline"
      />

      <div v-else class="d-flex gap-3 mb-3">
        <UiInput
          v-model="suggestedClassId"
          v-bind="suggestedClassIdProps"
          :error-messages="errors.suggested_class_id"
          label="Código (Ex: 5915)"
        />
        <UiInput
          v-model="suggestedClassName"
          v-bind="suggestedClassNameProps"
          :error-messages="errors.suggested_class_name"
          label="Nome da Classe"
        />
      </div>

      <UiSwitch
        v-model="isActive"
        v-bind="isActiveProps"
        color="success"
        :error-messages="errors.is_active"
        label="Produto ativo no sistema"
      />

      <template #actions>
        <UiButton variant="ghost" @click="modal.close()">Cancelar</UiButton>
        <UiButton
          color="primary"
          :loading="modal.isSaving.value"
          variant="solid"
          @click="saveProduct"
        >
          Salvar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal Duplicar Produto -->
    <ProductDuplicateModal
      v-model="isDuplicateModalOpen"
      :product-id="selectedDuplicateProductId"
      @saved="() => refresh()"
    />

    <!-- Modal Adicionar Produtos em Lote -->
    <ProductBatchAddModal v-model="isBatchModalOpen" @saved="onBatchSaved" />

    <!-- Modal Transportar Produto para Demanda -->
    <ProductTransferToDemandModal v-model="isTransferModalOpen" :product="productToTransfer" />
  </div>
</template>
