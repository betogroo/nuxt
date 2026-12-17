<script setup lang="ts">
  import type { DemandRow, DemandType } from '~/composables/useDemands'
  import type { UnitRow } from '~/composables/useMeasurementUnits'
  import type { ProductTransferTarget } from '~/composables/useProductDemandTransfer'
  import { parseWarehouseQuantityInput } from '~/composables/useWarehouseSheets'
  import { buildDemandModalityOptions, type DemandModality } from '~/utils/demandModality'

  const props = defineProps<{
    product: ProductTransferTarget | null
  }>()

  const emit = defineEmits<{
    (e: 'transferred', payload: { demandId: string; isNewDemand: boolean }): void
  }>()

  const isOpen = defineModel<boolean>({ required: true })

  const toast = useToast()
  const { fetchAllActiveUnits } = useMeasurementUnits()
  const {
    fetchEligibleDemandsForTransfer,
    fetchDefaultUnitIdForProduct,
    transferProductToExistingDemand,
    transferProductToNewDemand,
  } = useProductDemandTransfer()

  const isLoadingContext = ref(false)
  const isSaving = ref(false)
  const errorMsg = ref('')

  const modeTab = ref<'existing' | 'new'>('existing')
  const eligibleDemands = ref<DemandRow[]>([])
  const activeUnits = ref<UnitRow[]>([])

  const quantityDraft = ref<string>('1')
  const selectedUnitId = ref<string | null>(null)
  const selectedDemandId = ref<string | null>(null)

  const newDemandName = ref('')
  const newDemandType = ref<DemandType>('consumption')
  const newDemandModality = ref<DemandModality>('dispensation')

  const typeOptions = [
    { title: 'Material de Consumo', value: 'consumption' },
    { title: 'Material Permanente', value: 'permanent' },
  ]
  const modalityOptions = buildDemandModalityOptions()

  const unitOptions = computed(() =>
    activeUnits.value.map((u) => ({
      title: u.name,
      value: u.id,
    })),
  )

  const demandOptions = computed(() =>
    eligibleDemands.value.map((d) => ({
      title: d.internal_process_number ? `${d.internal_process_number} — ${d.name}` : d.name,
      value: d.id,
    })),
  )

  const loadModalContext = async () => {
    if (!props.product) return
    isLoadingContext.value = true
    errorMsg.value = ''
    try {
      const [demands, units, defaultUnitId] = await Promise.all([
        fetchEligibleDemandsForTransfer(),
        fetchAllActiveUnits(),
        props.product.defaultUnitId
          ? Promise.resolve(props.product.defaultUnitId)
          : fetchDefaultUnitIdForProduct(props.product.id),
      ])
      eligibleDemands.value = demands
      activeUnits.value = (units || []) as UnitRow[]
      selectedUnitId.value = defaultUnitId || activeUnits.value[0]?.id || null
      modeTab.value = demands.length > 0 ? 'existing' : 'new'
    } catch (e: unknown) {
      errorMsg.value = e instanceof Error ? e.message : 'Erro ao carregar demandas e unidades.'
    } finally {
      isLoadingContext.value = false
    }
  }

  watch(isOpen, (opened) => {
    if (opened && props.product) {
      quantityDraft.value = '1'
      selectedDemandId.value = null
      newDemandName.value = `Aquisição — ${props.product.name.slice(0, 80)}`
      newDemandType.value = 'consumption'
      newDemandModality.value = 'dispensation'
      loadModalContext()
    }
  })

  const parsedQuantity = computed(() => parseWarehouseQuantityInput(quantityDraft.value))

  const canConfirm = computed<boolean>(() => {
    if (!props.product || isLoadingContext.value || isSaving.value) return false
    if (!parsedQuantity.value.valid || !(Number(parsedQuantity.value.value) > 0)) return false
    if (!selectedUnitId.value) return false
    if (modeTab.value === 'existing') {
      return Boolean(selectedDemandId.value)
    }
    return newDemandName.value.trim().length >= 3
  })

  const handleConfirm = async () => {
    if (!props.product || !canConfirm.value || !selectedUnitId.value) return
    const qty = Number(parsedQuantity.value.value)

    isSaving.value = true
    errorMsg.value = ''
    try {
      if (modeTab.value === 'existing' && selectedDemandId.value) {
        await transferProductToExistingDemand({
          productId: props.product.id,
          productName: props.product.name,
          unitId: selectedUnitId.value,
          quantity: qty,
          demandId: selectedDemandId.value,
        })
        toast.success(`"${props.product.name}" transportado para o processo selecionado!`)
        const targetId = selectedDemandId.value
        isOpen.value = false
        emit('transferred', { demandId: targetId, isNewDemand: false })
      } else if (modeTab.value === 'new') {
        const { demandId } = await transferProductToNewDemand({
          productId: props.product.id,
          productName: props.product.name,
          unitId: selectedUnitId.value,
          quantity: qty,
          demand: {
            name: newDemandName.value.trim(),
            type: newDemandType.value,
            modality: newDemandModality.value,
          },
        })
        toast.success(`Novo processo criado com "${props.product.name}"!`)
        isOpen.value = false
        emit('transferred', { demandId, isNewDemand: true })
      }
    } catch (e: unknown) {
      errorMsg.value = e instanceof Error ? e.message : 'Erro ao transportar produto para demanda.'
    } finally {
      isSaving.value = false
    }
  }
</script>

<template>
  <UiModal
    v-model="isOpen"
    max-width="600px"
    :persistent="isSaving"
    title="Transportar Produto para Demanda"
  >
    <div v-if="product" class="d-flex flex-column gap-4">
      <!-- Resumo do Produto -->
      <div class="rounded-lg border pa-3 bg-surface">
        <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase mb-1">
          Produto Selecionado
        </div>
        <div class="text-subtitle-2 font-weight-bold">{{ product.name }}</div>
        <div
          v-if="product.cat_mat || product.cat_bec"
          class="d-flex gap-2 mt-1 text-caption text-medium-emphasis"
        >
          <span v-if="product.cat_mat">CATMAT: {{ product.cat_mat }}</span>
          <span v-if="product.cat_bec">CATBEC: {{ product.cat_bec }}</span>
        </div>
      </div>

      <UiAlert v-if="errorMsg" color="error" icon="alert" rounded="lg" size="sm" variant="soft">
        {{ errorMsg }}
      </UiAlert>

      <div v-if="isLoadingContext" class="d-flex justify-center py-6">
        <UiProgressCircular color="primary" indeterminate size="32" width="3" />
      </div>

      <template v-else>
        <!-- Quantidade e Unidade -->
        <UiRow density="compact">
          <UiCol cols="12" sm="5">
            <UiInput
              v-model="quantityDraft"
              label="Quantidade"
              min="1"
              placeholder="Ex: 10"
              type="number"
            />
          </UiCol>
          <UiCol cols="12" sm="7">
            <UiAutocomplete
              v-model="selectedUnitId"
              item-title="title"
              item-value="value"
              :items="unitOptions"
              label="Unidade de Medida"
              placeholder="Selecione a unidade..."
            />
          </UiCol>
        </UiRow>

        <!-- Escolha: Processo Existente ou Novo -->
        <UiTabs v-model="modeTab" color="primary" density="comfortable">
          <UiTab value="existing">
            <div class="d-flex align-center gap-2">
              <UiIcon name="recordsList" size="18" />
              <span>Processo Existente</span>
            </div>
          </UiTab>
          <UiTab value="new">
            <div class="d-flex align-center gap-2">
              <UiIcon name="add" size="18" />
              <span>Criar Novo Processo</span>
            </div>
          </UiTab>
        </UiTabs>

        <!-- Aba 1: Processo já criado (apenas pré-disputa) -->
        <div v-if="modeTab === 'existing'" class="d-flex flex-column gap-2">
          <UiAutocomplete
            v-model="selectedDemandId"
            clearable
            item-title="title"
            item-value="value"
            :items="demandOptions"
            label="Selecione o processo de destino"
            placeholder="Buscar por nome ou número interno..."
          />
          <div class="text-caption text-medium-emphasis">
            Apenas demandas nas fases preparatórias (Planejamento, Cotação ou Aviso de Contratação)
            são exibidas. Se o produto já existir no processo, a quantidade será somada.
          </div>
        </div>

        <!-- Aba 2: Criar Novo Processo -->
        <div v-else class="d-flex flex-column gap-3">
          <UiInput
            v-model="newDemandName"
            label="Nome do Novo Processo"
            placeholder="Ex: Aquisição de Material de Consumo"
          />
          <UiRow density="compact">
            <UiCol cols="12" sm="6">
              <UiSelect
                v-model="newDemandType"
                item-title="title"
                item-value="value"
                :items="typeOptions"
                label="Tipo de Demanda"
              />
            </UiCol>
            <UiCol cols="12" sm="6">
              <UiSelect
                v-model="newDemandModality"
                item-title="title"
                item-value="value"
                :items="modalityOptions"
                label="Modalidade"
              />
            </UiCol>
          </UiRow>
        </div>
      </template>
    </div>

    <template #actions>
      <UiSpacer />
      <UiButton color="default" :disabled="isSaving" variant="ghost" @click="isOpen = false">
        Cancelar
      </UiButton>
      <UiButton
        color="primary"
        :disabled="!canConfirm"
        :loading="isSaving"
        prepend-icon="transfer"
        variant="solid"
        @click="handleConfirm"
      >
        {{ modeTab === 'existing' ? 'Transportar para Processo' : 'Criar Processo e Transportar' }}
      </UiButton>
    </template>
  </UiModal>
</template>
