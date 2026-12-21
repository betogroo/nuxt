<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import type { ProductCharacteristicDetail } from '~/composables/useProducts'

  export interface CharacteristicKeyOption {
    id?: string
    name: string
  }

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      productId: string
      characteristic?: ProductCharacteristicDetail | null
      selectableKeys?: CharacteristicKeyOption[]
    }>(),
    {
      characteristic: null,
      selectableKeys: () => [],
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved'): void
  }>()

  const toast = useToast()
  const { upsertProductCharacteristic } = useProducts()
  const { fetchDistinctValuesForKey } = useProductCharacteristics()

  const saveSingle = useSaveState()
  const saveAndContinue = useSaveState()

  const keyInput = ref<string | { name?: string }>('')
  const valueInput = ref<string | { name?: string }>('')
  const valueSuggestions = ref<string[]>([])
  const formError = ref('')

  const isEditing = computed(() => Boolean(props.characteristic))
  const isBusy = computed(() => saveSingle.isSaving.value || saveAndContinue.isSaving.value)

  const extractComboString = (val: unknown): string => {
    if (typeof val === 'string') return val.trim()
    if (val && typeof val === 'object' && 'name' in val) {
      const nameVal = (val as { name?: unknown }).name
      return typeof nameVal === 'string' ? nameVal.trim() : ''
    }
    return ''
  }

  watch(keyInput, async (newKeyVal) => {
    const keyStr = extractComboString(newKeyVal)
    if (!keyStr) {
      valueSuggestions.value = []
      return
    }
    try {
      valueSuggestions.value = await fetchDistinctValuesForKey(keyStr)
    } catch {
      valueSuggestions.value = []
    }
  })

  watch(
    () => [props.modelValue, props.characteristic] as const,
    ([isOpen, char]) => {
      if (isOpen) {
        keyInput.value = char ? char.key_name : ''
        valueInput.value = char ? char.value : ''
        formError.value = ''
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isBusy.value) return
    emit('update:modelValue', false)
  }

  const saveCharacteristic = async (keepOpen = false) => {
    const keyStr = extractComboString(keyInput.value)
    const valStr = extractComboString(valueInput.value)

    if (!keyStr || !valStr) {
      formError.value = 'Informe tanto a Chave quanto o Valor da característica.'
      return
    }

    formError.value = ''
    const runner = keepOpen ? saveAndContinue : saveSingle

    await runner.run(
      async () => {
        await upsertProductCharacteristic(props.productId, keyStr, valStr)
        toast.success(
          isEditing.value
            ? 'Característica atualizada com sucesso!'
            : 'Característica vinculada ao produto!',
        )
        emit('saved')

        if (keepOpen) {
          keyInput.value = ''
          valueInput.value = ''
          formError.value = ''
        } else {
          emit('update:modelValue', false)
        }
      },
      {
        onError: (msg) => {
          formError.value = msg
        },
      },
    )
  }
</script>

<template>
  <UiModal
    max-width="580px"
    :model-value="modelValue"
    :title="isEditing ? 'Editar Característica' : 'Adicionar Característica'"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="py-2">
      <p class="text-body-2 text-medium-emphasis mb-4">
        {{
          isEditing
            ? 'Altere o valor desta especificação técnica vinculada ao produto.'
            : 'Especifique atributos técnicos ou físicos no formato Chave : Valor (ex: Cor : Branca, Ponta : 1.0mm).'
        }}
      </p>

      <UiRow class="g-3">
        <UiCol cols="12" md="5">
          <UiCombobox
            v-model="keyInput"
            :disabled="isEditing"
            hide-details="auto"
            item-title="name"
            item-value="name"
            :items="selectableKeys || []"
            label="Chave *"
            placeholder="Ex: Cor, Ponta"
            :return-object="false"
            variant="outline"
          />
        </UiCol>
        <UiCol cols="12" md="7">
          <UiCombobox
            v-model="valueInput"
            hide-details="auto"
            :items="valueSuggestions"
            label="Valor *"
            placeholder="Ex: Branca, 1.0mm, Bivolt"
            :return-object="false"
            variant="outline"
            @keyup.enter="saveCharacteristic(false)"
          />
        </UiCol>
      </UiRow>

      <UiAlert v-if="formError" class="mt-4" size="sm" type="error">
        {{ formError }}
      </UiAlert>
    </div>

    <template #actions>
      <UiButton :disabled="isBusy" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton
        v-if="!isEditing"
        color="primary"
        :disabled="saveSingle.isSaving.value"
        :loading="saveAndContinue.isSaving.value"
        variant="tonal"
        @click="saveCharacteristic(true)"
      >
        Salvar e Continuar Inserindo
      </UiButton>
      <UiButton
        color="primary"
        :disabled="saveAndContinue.isSaving.value"
        :loading="saveSingle.isSaving.value"
        variant="solid"
        @click="saveCharacteristic(false)"
      >
        {{ isEditing ? 'Salvar Alterações' : 'Salvar Característica' }}
      </UiButton>
    </template>
  </UiModal>
</template>
