<script setup lang="ts">
  import { ref, watch } from 'vue'
  import type { IirgdDemand } from '~/composables/useIirgdDemands'
  import {
    IIRGD_STATUS_COLORS,
    IIRGD_STATUS_LABELS,
    type IirgdDemandStatus,
  } from '~/constants/iirgd-status'
  import { formatCitizenName } from '~/utils/formatters'

  defineProps<{
    demand: IirgdDemand | null
    citizenName?: string | null
    loading?: boolean
    error?: string
  }>()

  const emit = defineEmits<{
    confirm: [reason: string]
  }>()

  const isOpen = defineModel<boolean>({ required: true })

  const DEFAULT_DUPLICATE_REASON = 'Cadastro duplicado por equívoco do usuário'

  const reason = ref(DEFAULT_DUPLICATE_REASON)
  const localError = ref('')

  watch(isOpen, (opened) => {
    if (opened) {
      reason.value = DEFAULT_DUPLICATE_REASON
      localError.value = ''
    }
  })

  const handleConfirm = () => {
    const trimmed = reason.value.trim()
    if (trimmed.length < 5) {
      localError.value = 'Informe um motivo com pelo menos 5 caracteres.'
      return
    }
    localError.value = ''
    emit('confirm', trimmed)
  }
</script>

<template>
  <UiModal v-model="isOpen" max-width="540px" :persistent="loading" title="Excluir Demanda IIRGD">
    <div v-if="demand" class="d-flex flex-column ga-4">
      <UiAlert v-if="error || localError" size="sm" type="error" variant="soft">
        {{ error || localError }}
      </UiAlert>

      <UiAlert size="sm" type="info" variant="soft">
        Esta exclusão é <strong>definitiva</strong>, remove o histórico de status desta demanda e
        garante que ela <strong>não contabilize como erro nem entre nas estatísticas</strong>. O
        evento ficará registrado nos logs de auditoria.
      </UiAlert>

      <UiAlert v-if="demand.status === 'issued'" size="sm" type="warning" variant="soft">
        <strong>Atenção:</strong> Esta demanda já está marcada como <strong>Emitido</strong>.
        Confirme cuidadosamente se trata-se realmente de um cadastro duplicado antes de excluir.
      </UiAlert>

      <div class="rounded-lg border pa-3 bg-surface-variant text-body-2 d-flex flex-column ga-1">
        <div>
          <span class="text-medium-emphasis">Cidadão: </span>
          <strong>{{
            formatCitizenName(citizenName || demand.iirgd_citizens?.name) || 'Não identificado'
          }}</strong>
        </div>
        <div class="d-flex align-center flex-wrap ga-2">
          <span class="text-medium-emphasis">Posto:</span>
          <UiChip color="blue-grey" label size="xs" variant="soft">
            {{ demand.station_code }}
          </UiChip>
          <span class="text-medium-emphasis">Status:</span>
          <UiChip
            :color="IIRGD_STATUS_COLORS[demand.status as IirgdDemandStatus] || 'default'"
            label
            size="xs"
            variant="soft"
          >
            {{ IIRGD_STATUS_LABELS[demand.status as IirgdDemandStatus] || demand.status }}
          </UiChip>
        </div>
        <div>
          <span class="text-medium-emphasis">Tipo de Documento: </span>
          <span>{{ demand.iirgd_document_types?.name || 'Não informado' }}</span>
        </div>
        <div>
          <span class="text-medium-emphasis">Criada em: </span>
          <span>{{
            demand.created_at ? new Date(demand.created_at).toLocaleString('pt-BR') : '-'
          }}</span>
        </div>
      </div>

      <div>
        <div class="d-flex align-center justify-space-between mb-1">
          <span class="text-caption text-medium-emphasis">Motivo da exclusão (obrigatório)</span>
          <UiButton
            color="secondary"
            size="xs"
            variant="ghost"
            @click="reason = DEFAULT_DUPLICATE_REASON"
          >
            Usar motivo padrão (duplicidade)
          </UiButton>
        </div>
        <UiTextarea
          v-model="reason"
          label="Motivo da exclusão *"
          placeholder="Descreva o motivo da exclusão desta demanda..."
          rounded="lg"
          :rows="3"
          variant="outline"
        />
      </div>
    </div>

    <template #actions>
      <UiSpacer />
      <UiButton :disabled="loading" variant="ghost" @click="isOpen = false">Cancelar</UiButton>
      <UiButton
        color="error"
        :loading="loading"
        prepend-icon="deleteOutline"
        variant="solid"
        @click="handleConfirm"
      >
        Confirmar Exclusão
      </UiButton>
    </template>
  </UiModal>
</template>
