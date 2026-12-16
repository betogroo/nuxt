<script setup lang="ts">
  import type { DemandRow, DemandType } from '~/composables/useDemands'
  import type {
    CreateDemandForTransferInput,
    WarehouseSheetItemWithRelations,
  } from '~/composables/useWarehouseSheets'
  import { buildDemandModalityOptions, type DemandModality } from '~/utils/demandModality'

  const props = defineProps<{
    selectedItems: WarehouseSheetItemWithRelations[]
    existingDemands: DemandRow[]
    targetYear: number
    loading?: boolean
    error?: string
  }>()

  const emit = defineEmits<{
    (e: 'transfer-existing', demandId: string): void
    (e: 'transfer-new', payload: CreateDemandForTransferInput): void
  }>()

  const isOpen = defineModel<boolean>({ required: true })

  const modeTab = ref<'existing' | 'new'>('existing')
  const selectedDemandId = ref<string | null>(null)

  const newDemandName = ref('')
  const newDemandType = ref<DemandType>('consumption')
  const newDemandModality = ref<DemandModality>('dispensation')

  const typeOptions = [
    { title: 'Material de Consumo', value: 'consumption' },
    { title: 'Material Permanente', value: 'permanent' },
  ]

  const modalityOptions = buildDemandModalityOptions()

  const demandOptions = computed(() =>
    props.existingDemands.map((d) => ({
      title: d.internal_process_number ? `${d.internal_process_number} — ${d.name}` : d.name,
      value: d.id,
    })),
  )

  watch(isOpen, (opened) => {
    if (opened) {
      selectedDemandId.value = null
      newDemandName.value = `Aquisição Almoxarifado ${props.targetYear}`
      newDemandType.value = 'consumption'
      newDemandModality.value = 'dispensation'
      modeTab.value = props.existingDemands.length > 0 ? 'existing' : 'new'
    }
  })

  const canConfirm = computed<boolean>(() => {
    if (props.selectedItems.length === 0) return false
    if (modeTab.value === 'existing') {
      return Boolean(selectedDemandId.value)
    }
    return newDemandName.value.trim().length >= 3
  })

  const handleConfirm = () => {
    if (!canConfirm.value) return
    if (modeTab.value === 'existing' && selectedDemandId.value) {
      emit('transfer-existing', selectedDemandId.value)
    } else if (modeTab.value === 'new') {
      emit('transfer-new', {
        name: newDemandName.value.trim(),
        type: newDemandType.value,
        modality: newDemandModality.value,
      })
    }
  }
</script>

<template>
  <UiModal
    v-model="isOpen"
    max-width="620px"
    :persistent="loading"
    title="Transportar Itens para Processo"
  >
    <div class="d-flex flex-column gap-4">
      <UiAlert color="info" icon="info" rounded="lg" size="sm" variant="soft">
        <strong>{{ selectedItems.length }}</strong>
        {{ selectedItems.length === 1 ? 'item selecionado' : 'itens selecionados' }} serão enviados
        para o processo escolhido e ficarão <strong>somente leitura</strong> nesta planilha.
      </UiAlert>

      <UiAlert v-if="error" color="error" icon="alert" rounded="lg" size="sm" variant="soft">
        {{ error }}
      </UiAlert>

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

      <!-- Aba 1: Processo já criado -->
      <div v-if="modeTab === 'existing'" class="d-flex flex-column gap-3">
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
          Caso algum produto já exista no processo selecionado, a quantidade será somada ao item
          existente.
        </div>
      </div>

      <!-- Aba 2: Novo processo -->
      <div v-else class="d-flex flex-column gap-3">
        <UiInput
          v-model="newDemandName"
          label="Nome do Novo Processo"
          placeholder="Ex: Aquisição de Material de Escritório 2027"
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

      <!-- Resumo dos itens selecionados -->
      <div class="rounded-lg border pa-3 bg-surface">
        <div class="text-caption font-weight-bold text-medium-emphasis mb-2">
          Itens que serão transportados ({{ selectedItems.length }})
        </div>
        <div class="d-flex flex-column gap-1" style="max-height: 160px; overflow-y: auto">
          <div
            v-for="item in selectedItems"
            :key="item.id"
            class="d-flex align-center justify-space-between text-caption py-1 border-bottom"
          >
            <span class="text-truncate mr-2 font-weight-medium">
              {{ item.product?.name || 'Produto' }}
            </span>
            <UiChip color="primary" label size="xs" variant="soft">
              {{ item.requested_quantity }} {{ item.unit?.name || 'un' }}
            </UiChip>
          </div>
        </div>
      </div>
    </div>

    <template #actions>
      <UiSpacer />
      <UiButton color="default" :disabled="loading" variant="ghost" @click="isOpen = false">
        Cancelar
      </UiButton>
      <UiButton
        color="primary"
        :disabled="!canConfirm"
        :loading="loading"
        prepend-icon="transfer"
        variant="solid"
        @click="handleConfirm"
      >
        {{ modeTab === 'existing' ? 'Transportar para Processo' : 'Criar Processo e Transportar' }}
      </UiButton>
    </template>
  </UiModal>
</template>

<style scoped>
  .border-bottom {
    border-bottom: 1px solid rgba(var(--v-border-color), 0.08);
  }
</style>
