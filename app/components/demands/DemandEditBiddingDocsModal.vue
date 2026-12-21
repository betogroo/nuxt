<script setup lang="ts">
  import { watch } from 'vue'
  import DemandBiddingDocumentsFields from '~/components/demands/DemandBiddingDocumentsFields.vue'
  import type { DemandRow } from '~/composables/useDemands'
  import { useZodForm } from '~/composables/useZodForm'
  import { demandBiddingDocumentsSchema } from '~/schemas/forms/demand'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demand?: DemandRow | null
    }>(),
    {
      demand: null,
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved'): void
  }>()

  const toast = useToast()
  const { updateDemand } = useDemands()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const { errors, handleSubmit, resetForm, defineField } = useZodForm(
    demandBiddingDocumentsSchema,
    {
      dfd_number: '',
      reserve_note_number: '',
      risk_matrix_number: '',
    },
  )

  const [dfdNumber] = defineField('dfd_number')
  const [reserveNoteNumber] = defineField('reserve_note_number')
  const [riskMatrixNumber] = defineField('risk_matrix_number')

  watch(
    () => [props.modelValue, props.demand] as const,
    ([isOpen, item]) => {
      if (isOpen && item) {
        saveError.value = ''
        resetForm({
          values: {
            dfd_number: item.dfd_number || '',
            reserve_note_number: item.reserve_note_number || '',
            risk_matrix_number: item.risk_matrix_number || '',
          },
        })
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const saveBiddingDocuments = handleSubmit(
    async (values) => {
      if (!props.demand) return
      const demandId = props.demand.id

      await runSave(
        async () => {
          await updateDemand(demandId, {
            dfd_number: values.dfd_number ? values.dfd_number.trim() : null,
            reserve_note_number: values.reserve_note_number
              ? values.reserve_note_number.trim().toUpperCase()
              : null,
            risk_matrix_number: values.risk_matrix_number ? values.risk_matrix_number.trim() : null,
          })
          toast.success('Documentos da licitação atualizados com sucesso!')
          emit('saved')
          emit('update:modelValue', false)
        },
        {
          onError: (msg) => toast.error(msg),
        },
      )
    },
    ({ errors: validationErrors }) => {
      const firstError = Object.values(validationErrors).find(Boolean)
      if (firstError) {
        saveError.value = firstError
        toast.error(firstError)
      }
    },
  )
</script>

<template>
  <UiModal
    max-width="720px"
    :model-value="modelValue"
    title="Editar Documentos da Contratação"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <DemandBiddingDocumentsFields
      v-model:dfd-number="dfdNumber"
      v-model:reserve-note-number="reserveNoteNumber"
      v-model:risk-matrix-number="riskMatrixNumber"
      :errors="errors"
    />

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-save-bidding-docs"
        :loading="isSaving"
        @click="saveBiddingDocuments"
      >
        Salvar Documentos
      </UiButton>
    </template>
  </UiModal>
</template>
