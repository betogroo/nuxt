<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import DemandProductClassBalanceCard from '~/components/demands/DemandProductClassBalanceCard.vue'
  import type { DemandWithClassProductsRow } from '~/composables/useDemandReports'
  import type { DemandModality } from '~/utils/demandModality'
  import { calculateSingleClassBalance } from '~/utils/demandClassBalanceTable'

  export interface DemandProductCatalogItem {
    id: string
    name: string
    product_class_id?: string | null
    product_classes?: { id: string; name: string } | null
    product_units?: Array<{
      measurement_units?: { id: string; name: string } | null
    }> | null
  }

  export interface DemandUnitWithAliases {
    id: string
    name: string
    measurement_unit_aliases?: Array<{ id: string; code: number; name: string }> | null
  }

  export interface DemandCatalogOption {
    id: string
    name: string
  }

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demandId: string
      demandYear: number
      demandModality?: DemandModality | string | null
      allProducts?: DemandProductCatalogItem[]
      allMeasurementUnits?: DemandUnitWithAliases[]
      expenseNatures?: DemandCatalogOption[]
      productClasses?: DemandCatalogOption[]
      currentItems?: Array<Record<string, unknown>>
      ceilingsMap?: Record<string, number>
      allDemandsForSpending?: DemandWithClassProductsRow[]
      isSpendingDataLoading?: boolean
    }>(),
    {
      demandModality: null,
      allProducts: () => [],
      allMeasurementUnits: () => [],
      expenseNatures: () => [],
      productClasses: () => [],
      currentItems: () => [],
      ceilingsMap: () => ({}),
      allDemandsForSpending: () => [],
      isSpendingDataLoading: false,
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'added'): void
  }>()

  const { addDemandItemWithDependencies } = useDemandProducts()
  const { resolveOrCreateUnit } = useMeasurementUnits()
  const { getCeilingForYear } = useSystemSettings()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const isNewProductMode = ref(false)
  const selectedProductId = ref<string | null>(null)
  const selectedUnitSearch = ref('')
  const itemQuantity = ref<number>(1)
  const itemReferencePrice = ref<number | null>(null)
  const searchProductText = ref('')

  // New Product Form state
  const newProductName = ref('')
  const newProductExpenseNatureId = ref<string | null>(null)
  const isSuggestingNature = ref(false)
  const suggestedNatureId = ref('')
  const suggestedNatureName = ref('')
  const newProductClassId = ref<string | null>(null)
  const isSuggestingClass = ref(false)
  const suggestedClassId = ref('')
  const suggestedClassName = ref('')
  const newProductCatMat = ref<number | null>(null)
  const newProductCatBec = ref<number | null>(null)

  // Alias state for adding items
  const selectedAliasId = ref<string | null>(null)
  const isSuggestingAlias = ref(false)
  const suggestedAliasCode = ref<number | null>(null)
  const suggestedAliasName = ref('')

  const selectedProductObj = computed(() => {
    return (props.allProducts || []).find((p) => p.id === selectedProductId.value)
  })

  const availableUnitsForSelectedProduct = computed(() => {
    return (
      selectedProductObj.value?.product_units
        ?.map((pu) => pu.measurement_units)
        .filter((u): u is NonNullable<typeof u> => Boolean(u)) || []
    )
  })

  watch(selectedProductId, (newVal) => {
    if (newVal) {
      if (availableUnitsForSelectedProduct.value.length > 0) {
        selectedUnitSearch.value = availableUnitsForSelectedProduct.value[0]?.name || ''
      } else {
        selectedUnitSearch.value = ''
      }
    } else {
      selectedUnitSearch.value = ''
    }
  })

  const currentSelectedUnit = computed(() => {
    if (!selectedUnitSearch.value) return null
    const query =
      typeof selectedUnitSearch.value === 'string'
        ? selectedUnitSearch.value.trim().toLowerCase()
        : (((selectedUnitSearch.value as Record<string, unknown>)?.name as string) || '')
            .trim()
            .toLowerCase()

    return (
      (props.allMeasurementUnits || []).find(
        (u) => u.name.trim().toLowerCase() === query || u.id === selectedUnitSearch.value,
      ) || null
    )
  })

  const availableAliasesForCurrentUnit = computed(() => {
    return currentSelectedUnit.value?.measurement_unit_aliases || []
  })

  watch(
    () => selectedUnitSearch.value,
    () => {
      const aliases = availableAliasesForCurrentUnit.value
      if (aliases.length > 0) {
        if (!aliases.some((a) => a.id === selectedAliasId.value)) {
          selectedAliasId.value = aliases[0]?.id || null
        }
      } else {
        selectedAliasId.value = null
      }
    },
  )

  watch(
    () => props.allMeasurementUnits,
    () => {
      if (selectedUnitSearch.value && !selectedAliasId.value && !isSuggestingAlias.value) {
        const aliases = availableAliasesForCurrentUnit.value
        if (aliases.length > 0) {
          selectedAliasId.value = aliases[0]?.id || null
        }
      }
    },
  )

  const addingClassInfo = computed(() => {
    if (!isNewProductMode.value) {
      if (!selectedProductId.value) return null
      const prod = (props.allProducts || []).find((p) => p.id === selectedProductId.value)
      if (!prod) return null
      const classId = prod.product_class_id || prod.product_classes?.id || null
      const className = prod.product_classes?.name || ''
      return { classId, className }
    } else {
      if (isSuggestingClass.value) {
        const classId = suggestedClassId.value?.trim() || null
        const className = suggestedClassName.value?.trim() || ''
        return { classId, className }
      } else {
        if (!newProductClassId.value) return null
        const cls = (props.productClasses || []).find((c) => c.id === newProductClassId.value)
        return {
          classId: newProductClassId.value,
          className: cls?.name || '',
        }
      }
    }
  })

  const addingItemClassBalance = computed(() => {
    if (!addingClassInfo.value) return null
    const ceilingInfo = getCeilingForYear(props.ceilingsMap || {}, props.demandYear)

    return calculateSingleClassBalance({
      classId: addingClassInfo.value.classId,
      className: addingClassInfo.value.className,
      year: props.demandYear,
      ceilingAmount: ceilingInfo.amount,
      isCeilingConfigured: ceilingInfo.isConfigured,
      currentDemandId: props.demandId,
      currentItems: props.currentItems as Parameters<
        typeof calculateSingleClassBalance
      >[0]['currentItems'],
      allDemands: props.allDemandsForSpending || [],
      addition: {
        quantity: itemQuantity.value,
        unitPrice: itemReferencePrice.value,
      },
    })
  })

  const resetModalFields = () => {
    selectedProductId.value = null
    selectedUnitSearch.value = ''
    selectedAliasId.value = null
    isSuggestingAlias.value = false
    suggestedAliasCode.value = null
    suggestedAliasName.value = ''
    itemQuantity.value = 1
    itemReferencePrice.value = null
    searchProductText.value = ''
    isNewProductMode.value = false
    newProductName.value = ''
    newProductExpenseNatureId.value = null
    isSuggestingNature.value = false
    suggestedNatureId.value = ''
    suggestedNatureName.value = ''
    newProductClassId.value = null
    isSuggestingClass.value = false
    suggestedClassId.value = ''
    suggestedClassName.value = ''
    newProductCatMat.value = null
    newProductCatBec.value = null
    saveError.value = ''
  }

  watch(
    () => props.modelValue,
    (isOpen) => {
      if (isOpen) {
        resetModalFields()
      }
    },
  )

  const closeModal = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const activateNewProductMode = () => {
    newProductName.value = searchProductText.value
    newProductCatMat.value = null
    newProductCatBec.value = null
    isNewProductMode.value = true
  }

  const resolveFinalUnitId = async () => {
    const rawVal = selectedUnitSearch.value
    const searchStr =
      typeof rawVal === 'string'
        ? rawVal.trim()
        : ((rawVal as Record<string, unknown>)?.name as string | undefined)
    return await resolveOrCreateUnit(searchStr || '')
  }

  const saveToDemand = async () => {
    saveError.value = ''

    if (isSuggestingAlias.value) {
      if (!suggestedAliasCode.value || !suggestedAliasName.value?.trim()) {
        saveError.value = 'Código e Nome do registro alternativo (alias) são obrigatórios.'
        return
      }
    } else if (!selectedAliasId.value) {
      saveError.value = 'Selecione ou sugira um registro alternativo (alias) para o item.'
      return
    }

    await runSave(async () => {
      await addDemandItemWithDependencies({
        demandId: props.demandId,
        isNewProductMode: isNewProductMode.value,
        newProductName: newProductName.value,
        newProductExpenseNatureId: newProductExpenseNatureId.value,
        isSuggestingNature: isSuggestingNature.value,
        suggestedNatureId: suggestedNatureId.value,
        suggestedNatureName: suggestedNatureName.value,
        newProductClassId: newProductClassId.value,
        isSuggestingClass: isSuggestingClass.value,
        suggestedClassId: suggestedClassId.value,
        suggestedClassName: suggestedClassName.value,
        newProductCatMat: newProductCatMat.value ? Number(newProductCatMat.value) : null,
        newProductCatBec: newProductCatBec.value ? Number(newProductCatBec.value) : null,

        selectedProductId: selectedProductId.value,
        finalUnitId: await resolveFinalUnitId(),
        selectedAliasId: selectedAliasId.value,
        isSuggestingAlias: isSuggestingAlias.value,
        suggestedAliasCode: suggestedAliasCode.value ? Number(suggestedAliasCode.value) : null,
        suggestedAliasName: suggestedAliasName.value,
        itemQuantity: Number(itemQuantity.value),
        itemReferencePrice: Number(itemReferencePrice.value),
      })

      emit('added')
      emit('update:modelValue', false)
    })
  }
</script>

<template>
  <UiModal
    max-width="600px"
    :model-value="modelValue"
    persistent
    title="Inserir Produto na Demanda"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" size="sm" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <!-- Seção de Busca de Produto Existente -->
    <template v-if="!isNewProductMode">
      <UiAutocomplete
        v-model="selectedProductId"
        v-model:search="searchProductText"
        clearable
        item-title="name"
        item-value="id"
        :items="allProducts || []"
        label="Buscar Produto"
        placeholder="Digite o nome do produto..."
        size="md"
        variant="outline"
      >
        <template #no-data>
          <div class="pa-3 text-center">
            <span class="text-grey mr-2">Produto não encontrado.</span>
            <UiButton color="primary" size="sm" variant="soft" @click="activateNewProductMode">
              Cadastrar novo
            </UiButton>
          </div>
        </template>
      </UiAutocomplete>
      <div class="d-flex justify-end mt-1 mb-2">
        <UiButton
          color="primary"
          prepend-icon="add"
          size="sm"
          variant="ghost"
          @click="activateNewProductMode"
        >
          Não encontrou? Cadastrar novo produto
        </UiButton>
      </div>

      <MeasurementUnitSelect
        v-if="selectedProductId"
        v-model="selectedUnitSearch"
        class="mt-3"
        :items="availableUnitsForSelectedProduct"
      />

      <div v-if="selectedProductId" class="mt-2 mb-2">
        <UiSwitch
          v-model="isSuggestingAlias"
          class="mb-2"
          color="primary"
          label="Não encontrou o registro alternativo? Sugerir novo"
        />

        <UiAutocomplete
          v-if="!isSuggestingAlias"
          v-model="selectedAliasId"
          class="mb-2"
          clearable
          :item-title="(item: Record<string, unknown>) => `${item.code} - ${item.name}`"
          item-value="id"
          :items="availableAliasesForCurrentUnit"
          label="Registro Alternativo (Alias) *"
          placeholder="Selecione o registro alternativo..."
          size="md"
          variant="outline"
        >
          <template #no-data>
            <div class="pa-3 text-center">
              <span class="text-grey mr-2">Nenhum alias vinculado a esta unidade.</span>
              <UiButton color="primary" size="sm" variant="soft" @click="isSuggestingAlias = true">
                Sugerir novo
              </UiButton>
            </div>
          </template>
        </UiAutocomplete>

        <div v-else class="d-flex ga-3 mb-2">
          <UiInput
            v-model.number="suggestedAliasCode"
            class="flex-grow-0"
            label="Código do Alias *"
            placeholder="Ex: 36"
            style="max-width: 150px"
            type="number"
          />
          <UiInput
            v-model="suggestedAliasName"
            class="flex-grow-1"
            label="Nome do Registro Alternativo *"
            placeholder="Ex: Cento"
          />
        </div>
      </div>

      <UiInput
        v-if="selectedProductId"
        v-model.number="itemQuantity"
        class="mt-3"
        label="Quantidade"
        min="1"
        type="number"
      />
      <UiInput
        v-if="selectedProductId"
        v-model.number="itemReferencePrice"
        class="mt-3"
        label="Valor Referencial (R$)"
        step="0.0001"
        type="number"
      />

      <!-- Card de Saldo por Classe do Produto -->
      <DemandProductClassBalanceCard
        v-if="selectedProductId"
        :balance="addingItemClassBalance"
        class="mt-4"
        :loading="isSpendingDataLoading"
        :modality="demandModality"
      />
    </template>

    <!-- Seção de Cadastro Rápido de Novo Produto -->
    <template v-else>
      <UiAlert class="mb-4" size="sm" type="info" variant="soft">
        Você está cadastrando um novo produto. Ele será salvo no sistema e automaticamente
        adicionado à demanda.
      </UiAlert>

      <UiInput v-model="newProductName" label="Nome do Produto" />

      <div class="d-flex ga-3 mb-4 mt-2">
        <UiInput
          v-model.number="newProductCatMat"
          label="CATMAT (opcional)"
          placeholder="Ex: 123456"
          type="number"
        />
        <UiInput
          v-model.number="newProductCatBec"
          label="CATBEC (opcional)"
          placeholder="Ex: 78910"
          type="number"
        />
      </div>

      <UiSwitch
        v-model="isSuggestingNature"
        class="mb-2"
        color="primary"
        label="Não encontrou a natureza? Sugerir nova"
      />

      <UiAutocomplete
        v-if="!isSuggestingNature"
        v-model="newProductExpenseNatureId"
        class="mb-4"
        :item-title="
          (item: Record<string, unknown>) =>
            typeof item === 'object' && item !== null ? `${item.id} - ${item.name}` : ''
        "
        item-value="id"
        :items="expenseNatures || []"
        label="Natureza de Despesa"
        size="md"
        variant="outline"
      />

      <div v-else class="d-flex gap-4 mb-4">
        <UiInput v-model="suggestedNatureId" label="Código (Ex: 33903000)" />
        <UiInput v-model="suggestedNatureName" label="Nome da Natureza" />
      </div>

      <UiSwitch
        v-model="isSuggestingClass"
        class="mb-2"
        color="primary"
        label="Não encontrou a classe? Sugerir nova"
      />

      <UiAutocomplete
        v-if="!isSuggestingClass"
        v-model="newProductClassId"
        class="mb-4"
        clearable
        :item-title="
          (item: Record<string, unknown>) =>
            typeof item === 'object' && item !== null ? `${item.id} - ${item.name}` : ''
        "
        item-value="id"
        :items="productClasses || []"
        label="Classe de Produto"
        size="md"
        variant="outline"
      />

      <div v-else class="d-flex gap-4 mb-4">
        <UiInput v-model="suggestedClassId" label="Código (Ex: 5915)" />
        <UiInput v-model="suggestedClassName" label="Nome da Classe" />
      </div>

      <MeasurementUnitSelect v-model="selectedUnitSearch" class="mb-3" />

      <div class="mb-4">
        <UiSwitch
          v-model="isSuggestingAlias"
          class="mb-2"
          color="primary"
          label="Não encontrou o registro alternativo? Sugerir novo"
        />

        <UiAutocomplete
          v-if="!isSuggestingAlias"
          v-model="selectedAliasId"
          class="mb-2"
          clearable
          :item-title="(item: Record<string, unknown>) => `${item.code} - ${item.name}`"
          item-value="id"
          :items="availableAliasesForCurrentUnit"
          label="Registro Alternativo (Alias) *"
          placeholder="Selecione o registro alternativo..."
          size="md"
          variant="outline"
        >
          <template #no-data>
            <div class="pa-3 text-center">
              <span class="text-grey mr-2">Nenhum alias vinculado a esta unidade.</span>
              <UiButton color="primary" size="sm" variant="soft" @click="isSuggestingAlias = true">
                Sugerir novo
              </UiButton>
            </div>
          </template>
        </UiAutocomplete>

        <div v-else class="d-flex ga-3 mb-2">
          <UiInput
            v-model.number="suggestedAliasCode"
            class="flex-grow-0"
            label="Código do Alias *"
            placeholder="Ex: 36"
            style="max-width: 150px"
            type="number"
          />
          <UiInput
            v-model="suggestedAliasName"
            class="flex-grow-1"
            label="Nome do Registro Alternativo *"
            placeholder="Ex: Cento"
          />
        </div>
      </div>

      <UiInput v-model.number="itemQuantity" label="Quantidade" min="1" type="number" />
      <UiInput
        v-model.number="itemReferencePrice"
        label="Valor Referencial (R$)"
        step="0.0001"
        type="number"
      />

      <!-- Card de Saldo por Classe do Produto no Cadastro Novo -->
      <DemandProductClassBalanceCard
        v-if="newProductClassId || (isSuggestingClass && suggestedClassId)"
        :balance="addingItemClassBalance"
        class="mt-4"
        :loading="isSpendingDataLoading"
        :modality="demandModality"
      />

      <div class="text-right">
        <UiButton size="sm" variant="ghost" @click="isNewProductMode = false">
          Voltar à Busca
        </UiButton>
      </div>
    </template>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="closeModal">Cancelar</UiButton>
      <UiButton color="primary" :loading="isSaving" @click="saveToDemand">
        Adicionar à Demanda
      </UiButton>
    </template>
  </UiModal>
</template>
