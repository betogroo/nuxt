<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { useProducts } from '~/composables/useProducts'
  import { useProductCharacteristics } from '~/composables/useProductCharacteristics'
  import { useExpenseNatures } from '~/composables/useExpenseNatures'
  import { useProductClasses } from '~/composables/useProductClasses'
  import { useToast } from '~/composables/useToast'
  import { APP_ROUTES } from '~/utils/routes'

  interface EditableUnit {
    id: string
    name: string
    selected: boolean
  }

  interface EditableCharacteristic {
    key: string
    value: string
  }

  interface EditableRealProduct {
    id: string
    brand: string
    brand_id?: string | null
    name: string
    link: string | null
    selected: boolean
  }

  const props = defineProps<{
    productId?: string | null
  }>()

  const emit = defineEmits<{
    (e: 'saved', newProductId: string): void
  }>()

  const isOpen = defineModel<boolean>({ default: false })

  const router = useRouter()
  const toast = useToast()
  const { fetchProductById, duplicateProduct } = useProducts()
  const { fetchAllSelectableKeys } = useProductCharacteristics()
  const { fetchAllActiveExpenseNatures } = useExpenseNatures()
  const { fetchAllActiveProductClasses } = useProductClasses()

  const isLoading = ref(false)
  const { isSaving, error: errorMessage, run: runSave } = useSaveState()
  const sourceProductName = ref('')

  // Form Fields
  const name = ref('')
  const expenseNatureId = ref<string | null>(null)
  const productClassId = ref<string | null>(null)
  const catMat = ref<number | string | null>(null)
  const catBec = ref<number | string | null>(null)
  const isActive = ref(true)

  const units = ref<EditableUnit[]>([])
  const characteristics = ref<EditableCharacteristic[]>([])
  const realProducts = ref<EditableRealProduct[]>([])
  const keywords = ref<string[]>([])
  const newKeyword = ref('')

  // Options for selectors
  const expenseNatureOptions = ref<Array<{ id: string; name: string }>>([])
  const productClassOptions = ref<Array<{ id: string; name: string }>>([])
  const availableCharacteristicKeys = ref<Array<{ id: string; name: string }>>([])

  const keySuggestions = computed(() =>
    availableCharacteristicKeys.value.map((k) => k.name).filter(Boolean),
  )

  const loadCatalogs = async () => {
    try {
      const [natures, classes, keys] = await Promise.all([
        fetchAllActiveExpenseNatures(),
        fetchAllActiveProductClasses(),
        fetchAllSelectableKeys(),
      ])
      expenseNatureOptions.value = natures || []
      productClassOptions.value = classes || []
      availableCharacteristicKeys.value = keys || []
    } catch (e: unknown) {
      console.error('Erro ao carregar opções para duplicação:', e)
    }
  }

  const loadSourceProduct = async (id: string) => {
    isLoading.value = true
    errorMessage.value = ''
    try {
      await loadCatalogs()
      const source = await fetchProductById(id)
      if (!source) {
        throw new Error('Produto de origem não encontrado.')
      }

      sourceProductName.value = source.name
      name.value = source.name
      expenseNatureId.value = source.expense_nature_id || source.expense_natures?.id || null
      productClassId.value = source.product_class_id || source.product_classes?.id || null
      catMat.value = null
      catBec.value = source.cat_bec ?? null
      isActive.value = true

      units.value = (source.units || []).map((u) => ({
        id: u.id,
        name: u.name,
        selected: true,
      }))

      characteristics.value = (source.characteristics || []).map((c) => ({
        key: c.key_name,
        value: c.value,
      }))

      realProducts.value = (source.real_products || []).map((rp) => ({
        id: rp.id,
        brand: rp.brand,
        brand_id: rp.brand_id,
        name: rp.name,
        link: rp.link,
        selected: true,
      }))

      keywords.value = (source.keywords || []).map((k) => k.keyword)
    } catch (err: unknown) {
      errorMessage.value = err instanceof Error ? err.message : String(err)
    } finally {
      isLoading.value = false
    }
  }

  watch(
    () => [isOpen.value, props.productId] as const,
    ([open, prodId]) => {
      if (open && prodId) {
        loadSourceProduct(prodId)
      } else if (!open) {
        errorMessage.value = ''
        sourceProductName.value = ''
        name.value = ''
        units.value = []
        characteristics.value = []
        realProducts.value = []
        keywords.value = []
        newKeyword.value = ''
      }
    },
    { immediate: true },
  )

  const addCharacteristic = () => {
    characteristics.value.push({ key: '', value: '' })
  }

  const removeCharacteristic = (index: number) => {
    characteristics.value.splice(index, 1)
  }

  const addKeyword = () => {
    const trimmed = newKeyword.value.trim()
    if (trimmed && !keywords.value.some((k) => k.toLowerCase() === trimmed.toLowerCase())) {
      keywords.value.push(trimmed)
    }
    newKeyword.value = ''
  }

  const handleDuplicate = async () => {
    const trimmedName = name.value?.trim()
    if (!trimmedName) {
      errorMessage.value = 'O Nome do Produto é obrigatório.'
      return
    }

    const trimmedNature = expenseNatureId.value?.trim()
    if (!trimmedNature) {
      errorMessage.value = 'A Natureza de Despesa é obrigatória.'
      return
    }

    let parsedCatMat: number | null = null
    if (catMat.value !== null && catMat.value !== '' && catMat.value !== undefined) {
      parsedCatMat = Number(catMat.value)
      if (isNaN(parsedCatMat) || parsedCatMat <= 0 || !Number.isInteger(parsedCatMat)) {
        errorMessage.value = 'O CATMAT deve ser um número inteiro positivo.'
        return
      }
    }

    let parsedCatBec: number | null = null
    if (catBec.value !== null && catBec.value !== '' && catBec.value !== undefined) {
      parsedCatBec = Number(catBec.value)
      if (isNaN(parsedCatBec) || parsedCatBec <= 0 || !Number.isInteger(parsedCatBec)) {
        errorMessage.value = 'O CATBEC deve ser um número inteiro positivo.'
        return
      }
    }

    await runSave(
      async () => {
        const selectedUnitIds = units.value.filter((u) => u.selected).map((u) => u.id)

        const charsToSave = characteristics.value
          .map((c) => ({
            key: typeof c.key === 'string' ? c.key.trim() : '',
            value: typeof c.value === 'string' ? c.value.trim() : '',
          }))
          .filter((c) => c.key && c.value)

        const realProductsToSave = realProducts.value
          .filter((rp) => rp.selected)
          .map((rp) => ({
            brand: rp.brand,
            brand_id: rp.brand_id,
            name: rp.name,
            link: rp.link,
          }))

        const newProduct = await duplicateProduct({
          sourceProductId: props.productId || '',
          name: trimmedName,
          expense_nature_id: trimmedNature,
          product_class_id: productClassId.value,
          cat_mat: parsedCatMat,
          cat_bec: parsedCatBec,
          is_active: isActive.value,
          unitIds: selectedUnitIds,
          characteristics: charsToSave,
          realProducts: realProductsToSave,
          keywords: keywords.value,
        })

        toast.success(`Produto "${newProduct.name}" duplicado com sucesso!`)
        isOpen.value = false
        emit('saved', newProduct.id)
        await router.push(APP_ROUTES.products.detail(newProduct.id))
      },
      {
        formatError: (err) => (err instanceof Error ? err.message : String(err)),
      },
    )
  }

  const closeModal = () => {
    isOpen.value = false
  }
</script>

<template>
  <UiModal v-model="isOpen" max-width="720px" title="Duplicar Produto">
    <div v-if="isLoading" class="d-flex flex-column align-center justify-center py-8">
      <UiProgressCircular color="primary" indeterminate size="48" />
      <span class="text-caption text-medium-emphasis mt-3">
        Carregando dados do produto de origem...
      </span>
    </div>

    <div v-else class="d-flex flex-column gap-4">
      <UiAlert v-if="errorMessage" size="sm" type="error" variant="soft">
        {{ errorMessage }}
      </UiAlert>

      <UiAlert v-if="sourceProductName" size="sm" type="info" variant="soft">
        <template #prepend>
          <UiIcon name="copy" />
        </template>
        <span>
          Duplicando a partir de: <strong>{{ sourceProductName }}</strong>
        </span>
      </UiAlert>

      <!-- Dados Principais -->
      <div>
        <h4 class="text-subtitle-2 font-weight-bold mb-2 text-primary d-flex align-center gap-1">
          <UiIcon name="product" size="sm" />
          Dados do Novo Produto
        </h4>

        <UiInput
          v-model="name"
          class="mb-3"
          hint="Informe o novo nome do produto"
          label="Nome do Produto *"
          persistent-hint
        />

        <div class="d-flex flex-wrap gap-3 mb-3">
          <div class="flex-grow-1" style="min-width: 250px">
            <UiSelect
              v-model="expenseNatureId"
              clearable
              item-title="name"
              item-value="id"
              :items="expenseNatureOptions"
              label="Natureza de Despesa"
            />
          </div>

          <div class="flex-grow-1" style="min-width: 250px">
            <UiSelect
              v-model="productClassId"
              clearable
              item-title="name"
              item-value="id"
              :items="productClassOptions"
              label="Classe de Produto"
            />
          </div>
        </div>

        <div class="d-flex flex-wrap gap-3 mb-2">
          <div class="flex-grow-1" style="min-width: 200px">
            <UiInput
              v-model="catMat"
              hint="Código único (opcional)"
              label="CATMAT"
              persistent-hint
              type="number"
            />
          </div>

          <div class="flex-grow-1" style="min-width: 200px">
            <UiInput
              v-model="catBec"
              hint="Código para faturamento (opcional)"
              label="CATBEC"
              persistent-hint
              type="number"
            />
          </div>
        </div>
      </div>

      <UiDivider />

      <!-- Características -->
      <div>
        <div class="d-flex align-center justify-space-between mb-2">
          <h4 class="text-subtitle-2 font-weight-bold text-primary d-flex align-center gap-1">
            <UiIcon name="identifier" size="sm" />
            Características do Produto
            <UiChip v-if="characteristics.length > 0" class="ml-1" label size="xs" variant="soft">
              {{ characteristics.length }}
            </UiChip>
          </h4>

          <UiButton prepend-icon="add" size="xs" variant="soft" @click="addCharacteristic">
            Adicionar Característica
          </UiButton>
        </div>

        <p class="text-caption text-medium-emphasis mb-3">
          Edite os valores das características herdadas ou adicione novas para diferenciar o novo
          produto.
        </p>

        <div v-if="characteristics.length === 0" class="text-caption text-medium-emphasis py-2">
          Nenhuma característica configurada para este produto.
        </div>

        <div v-else class="d-flex flex-column gap-2">
          <div
            v-for="(char, idx) in characteristics"
            :key="idx"
            class="d-flex align-center gap-2 pa-2 rounded border bg-surface"
          >
            <div style="flex: 1 1 40%">
              <UiCombobox
                v-model="char.key"
                density="compact"
                hide-details
                :items="keySuggestions"
                label="Chave (ex: Tamanho)"
                placeholder="Nome da Característica"
              />
            </div>

            <div style="flex: 1 1 50%">
              <UiInput
                v-model="char.value"
                density="compact"
                hide-details
                label="Valor (ex: 9)"
                placeholder="Valor da Característica"
              />
            </div>

            <UiButton
              color="error"
              density="comfortable"
              icon="deleteOutline"
              size="sm"
              title="Remover característica"
              variant="ghost"
              @click="removeCharacteristic(idx)"
            />
          </div>
        </div>
      </div>

      <UiDivider />

      <!-- Apresentações (Unidades) -->
      <div>
        <h4 class="text-subtitle-2 font-weight-bold mb-1 text-primary d-flex align-center gap-1">
          <UiIcon name="inventory" size="sm" />
          Apresentações / Unidades de Medida
        </h4>

        <p class="text-caption text-medium-emphasis mb-2">
          Selecione quais apresentações do produto original devem ser replicadas:
        </p>

        <div v-if="units.length === 0" class="text-caption text-medium-emphasis py-1">
          Nenhuma apresentação vinculada ao produto de origem.
        </div>

        <div v-else class="d-flex flex-wrap gap-4">
          <UiCheckbox
            v-for="unit in units"
            :key="unit.id"
            v-model="unit.selected"
            density="compact"
            hide-details
            :label="unit.name"
          />
        </div>
      </div>

      <UiDivider v-if="realProducts.length > 0" />

      <!-- Produtos Reais (Referências de Mercado) -->
      <div v-if="realProducts.length > 0">
        <h4 class="text-subtitle-2 font-weight-bold mb-1 text-primary d-flex align-center gap-1">
          <UiIcon name="packageSolid" size="sm" />
          Produtos Reais / Referências de Mercado
          <UiChip class="ml-1" label size="xs" variant="soft">
            {{ realProducts.length }}
          </UiChip>
        </h4>

        <p class="text-caption text-medium-emphasis mb-2">
          Selecione quais referências comerciais de mercado (marcas e modelos) devem ser replicadas
          para o novo produto:
        </p>

        <div class="d-flex flex-column gap-2">
          <div
            v-for="rp in realProducts"
            :key="rp.id"
            class="d-flex align-center gap-2 pa-2 rounded border bg-surface"
          >
            <UiCheckbox v-model="rp.selected" density="compact" hide-details />
            <UiChip color="primary" label size="xs" variant="soft">
              {{ rp.brand }}
            </UiChip>
            <span class="text-body-2 font-weight-medium">{{ rp.name }}</span>
            <span
              v-if="rp.link"
              class="text-caption text-medium-emphasis text-truncate"
              style="max-width: 250px"
            >
              ({{ rp.link }})
            </span>
          </div>
        </div>
      </div>

      <UiDivider />

      <!-- Palavras-Chave -->
      <div>
        <h4 class="text-subtitle-2 font-weight-bold mb-1 text-primary d-flex align-center gap-1">
          <UiIcon name="tag" size="sm" />
          Palavras-Chave
          <UiChip v-if="keywords.length > 0" class="ml-1" label size="xs" variant="soft">
            {{ keywords.length }}
          </UiChip>
        </h4>

        <p class="text-caption text-medium-emphasis mb-2">
          Palavras-chave herdadas que serão associadas ao novo produto:
        </p>

        <div class="d-flex align-center gap-2 mb-2">
          <UiInput
            v-model="newKeyword"
            density="compact"
            hide-details
            placeholder="Nova palavra-chave..."
            @keydown.enter.prevent="addKeyword"
          />
          <UiButton
            color="primary"
            density="comfortable"
            prepend-icon="add"
            size="sm"
            variant="soft"
            @click="addKeyword"
          >
            Adicionar
          </UiButton>
        </div>

        <div v-if="keywords.length === 0" class="text-caption text-medium-emphasis py-1">
          Nenhuma palavra-chave configurada para este produto.
        </div>

        <div v-else class="d-flex flex-wrap gap-2">
          <UiChip
            v-for="(kw, idx) in keywords"
            :key="idx"
            closable
            color="deep-purple"
            size="sm"
            variant="tonal"
            @click:close="keywords.splice(idx, 1)"
          >
            {{ kw }}
          </UiChip>
        </div>
      </div>
    </div>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="closeModal"> Cancelar </UiButton>

      <UiButton
        color="primary"
        :disabled="isLoading || !name.trim()"
        :loading="isSaving"
        prepend-icon="copy"
        @click="handleDuplicate"
      >
        Duplicar Produto
      </UiButton>
    </template>
  </UiModal>
</template>
