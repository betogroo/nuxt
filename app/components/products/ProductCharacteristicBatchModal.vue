<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import type { ProductCharacteristicDetail } from '~/composables/useProducts'
  import { parseCharacteristicsText } from '~/utils/parseCharacteristics'

  export interface BatchCharacteristicKeyOption {
    id?: string
    name: string
  }

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      productId: string
      existingCharacteristics?: ProductCharacteristicDetail[]
      selectableKeys?: BatchCharacteristicKeyOption[]
    }>(),
    {
      existingCharacteristics: () => [],
      selectableKeys: () => [],
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved'): void
  }>()

  const toast = useToast()
  const { batchUpsertProductCharacteristics } = useProducts()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const batchText = ref('')
  const parsedBatch = computed(() => parseCharacteristicsText(batchText.value))

  watch(
    () => props.modelValue,
    (isOpen) => {
      if (isOpen) {
        batchText.value = ''
        saveError.value = ''
      }
    },
  )

  const isKeyAlreadyRegistered = (keyName: string): boolean => {
    const clean = keyName.trim().toLowerCase()
    return (props.selectableKeys || []).some((k) => k.name.trim().toLowerCase() === clean)
  }

  const isKeyAlreadyOnProduct = (keyName: string): boolean => {
    const clean = keyName.trim().toLowerCase()
    return (props.existingCharacteristics || []).some(
      (c) => c.key_name.trim().toLowerCase() === clean,
    )
  }

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const saveBatchCharacteristics = async () => {
    const items = parsedBatch.value.items
    if (!items || items.length === 0) {
      saveError.value = 'Nenhuma característica válida encontrada no texto.'
      return
    }

    await runSave(async () => {
      const { count } = await batchUpsertProductCharacteristics(
        props.productId,
        items.map((i) => ({ key: i.key, value: i.value })),
      )
      toast.success(
        `${count} característica${count > 1 ? 's' : ''} inserida${count > 1 ? 's' : ''}/atualizada${count > 1 ? 's' : ''} com sucesso!`,
      )
      emit('saved')
      emit('update:modelValue', false)
    })
  }
</script>

<template>
  <UiModal
    max-width="720px"
    :model-value="modelValue"
    title="Inserir Características em Lote"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="py-2">
      <p class="text-body-2 text-medium-emphasis mb-3">
        Cole uma lista de características no formato <strong>Chave: Valor</strong> (uma por linha).
        Marcadores de lista (como traços ou números) serão removidos automaticamente.
      </p>

      <UiTextarea
        v-model="batchText"
        auto-grow
        class="mb-3"
        hide-details="auto"
        label="Texto das Características (Chave: Valor) *"
        placeholder="Tipo de escrita: média (esfera entre 1mm e 2mm)&#10;Material Corpo: Poliestireno cristal translúcido/transparente&#10;Formato Corpo: Sextavado&#10;Certificação: INMETRO"
        :rows="6"
        variant="outline"
      />

      <!-- Alerta de Linhas Ignoradas (se houver) -->
      <UiAlert v-if="parsedBatch.ignoredLines.length > 0" class="mb-3" size="sm" type="warning">
        <div class="font-weight-medium mb-1">
          {{ parsedBatch.ignoredLines.length }} linha(s) desconsiderada(s) por não estarem no
          formato "Chave: Valor":
        </div>
        <ul class="ps-4 mb-0 text-caption">
          <li v-for="ignored in parsedBatch.ignoredLines.slice(0, 3)" :key="ignored.lineNumber">
            Linha {{ ignored.lineNumber }}: "{{ ignored.line }}" ({{ ignored.reason }})
          </li>
          <li v-if="parsedBatch.ignoredLines.length > 3">
            ... e mais {{ parsedBatch.ignoredLines.length - 3 }} linha(s)
          </li>
        </ul>
      </UiAlert>

      <!-- Pré-visualização das características detectadas -->
      <div v-if="parsedBatch.items.length > 0" class="mt-2">
        <div class="d-flex align-center justify-space-between mb-2">
          <span class="text-subtitle-2 font-weight-bold">
            Pré-visualização ({{ parsedBatch.items.length }} característica{{
              parsedBatch.items.length > 1 ? 's' : ''
            }}
            detectada{{ parsedBatch.items.length > 1 ? 's' : '' }}):
          </span>
        </div>

        <UiCard class="pa-2 overflow-y-auto" max-height="240px" variant="outline">
          <div
            v-for="item in parsedBatch.items"
            :key="item.key"
            class="d-flex align-center justify-space-between py-1.5 px-2 border-b last:border-b-0"
          >
            <div class="d-flex align-center ga-2 flex-wrap flex-grow-1 mr-2">
              <span class="font-weight-bold text-body-2">{{ item.key }}:</span>
              <span class="text-body-2 text-medium-emphasis">{{ item.value }}</span>
            </div>
            <div class="d-flex align-center ga-1 flex-shrink-0">
              <UiChip
                v-if="isKeyAlreadyOnProduct(item.key)"
                color="warning"
                label
                size="x-small"
                variant="soft"
              >
                Atualizará valor
              </UiChip>
              <UiChip
                v-if="!isKeyAlreadyRegistered(item.key)"
                color="info"
                label
                size="x-small"
                variant="soft"
              >
                Nova Chave (Pendente)
              </UiChip>
              <UiChip v-else color="success" label size="x-small" variant="soft">
                Chave Existente
              </UiChip>
            </div>
          </div>
        </UiCard>
      </div>

      <UiAlert v-if="saveError" class="mt-4" size="sm" type="error">
        {{ saveError }}
      </UiAlert>
    </div>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton
        color="primary"
        :disabled="parsedBatch.items.length === 0"
        :loading="isSaving"
        prepend-icon="playlistAdd"
        variant="solid"
        @click="saveBatchCharacteristics"
      >
        {{
          parsedBatch.items.length > 0
            ? `Importar ${parsedBatch.items.length} Característica${parsedBatch.items.length > 1 ? 's' : ''}`
            : 'Importar Características'
        }}
      </UiButton>
    </template>
  </UiModal>
</template>
