<script setup lang="ts">
  defineProps<{
    dfdNumber?: string | null
    reserveNoteNumber?: string | null
    etpNumber?: string | null
    trNumber?: string | null
    riskMatrixNumber?: string | null
    errors?: {
      dfd_number?: string
      reserve_note_number?: string
      etp_number?: string
      tr_number?: string
      risk_matrix_number?: string
    }
  }>()

  const emit = defineEmits<{
    (
      e:
        | 'update:dfdNumber'
        | 'update:reserveNoteNumber'
        | 'update:etpNumber'
        | 'update:trNumber'
        | 'update:riskMatrixNumber',
      value: string,
    ): void
  }>()
</script>

<template>
  <div class="mt-2 pt-3 border-t" data-testid="bidding-documents-fields">
    <div class="text-caption font-weight-bold text-primary mb-2">Documentos da Contratação</div>
    <UiRow dense>
      <UiCol cols="12" sm="6">
        <UiInput
          data-testid="input-dfd-number"
          :error-messages="errors?.dfd_number"
          hint="Opcional. Formato: 00000/YYYY"
          label="DFD (Doc. Formalização de Demanda)"
          :model-value="dfdNumber || ''"
          placeholder="Ex: 00012/2026"
          @update:model-value="emit('update:dfdNumber', String($event ?? ''))"
        />
      </UiCol>
      <UiCol cols="12" sm="6">
        <UiInput
          data-testid="input-reserve-note-number"
          :error-messages="errors?.reserve_note_number"
          hint="Opcional. Formato: YYYYNR00000"
          label="Nota de Reserva"
          :model-value="reserveNoteNumber || ''"
          placeholder="Ex: 2026NR00045"
          @update:model-value="emit('update:reserveNoteNumber', String($event ?? ''))"
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiInput
          data-testid="input-etp-number"
          :error-messages="errors?.etp_number"
          hint="Opcional. Formato: 00000/YYYY"
          label="ETP (Estudo Técnico Preliminar)"
          :model-value="etpNumber || ''"
          placeholder="Ex: 00008/2026"
          @update:model-value="emit('update:etpNumber', String($event ?? ''))"
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiInput
          data-testid="input-tr-number"
          :error-messages="errors?.tr_number"
          hint="Opcional. Formato: 00000/YYYY"
          label="TR (Termo de Referência)"
          :model-value="trNumber || ''"
          placeholder="Ex: 00015/2026"
          @update:model-value="emit('update:trNumber', String($event ?? ''))"
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiInput
          data-testid="input-risk-matrix-number"
          :error-messages="errors?.risk_matrix_number"
          hint="Opcional. Formato: 00000/YYYY"
          label="Matriz de Risco (MR)"
          :model-value="riskMatrixNumber || ''"
          placeholder="Ex: 00003/2026"
          @update:model-value="emit('update:riskMatrixNumber', String($event ?? ''))"
        />
      </UiCol>
    </UiRow>
  </div>
</template>
