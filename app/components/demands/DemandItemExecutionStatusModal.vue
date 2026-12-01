<script setup lang="ts">
  import { watch, ref, computed } from 'vue'
  import { useZodForm } from '~/composables/useZodForm'
  import {
    demandItemStatusChangeFormSchema,
    type DemandItemStatusChangeFormValues,
  } from '~/schemas/forms/demand-item-status'
  import {
    ALL_DEMAND_ITEM_EXECUTION_STATUSES,
    DEMAND_ITEM_EXECUTION_STATUS_LABELS,
    type DemandItemExecutionStatus,
  } from '~/constants/demand-item-status'
  import type { DemandProductRow } from '~/composables/useDemandProducts'
  import { normalizeSiafemNumber } from '~/schemas/forms/commitment'
  import { getWinningBid } from '~/utils/bids'
  import { getTodayDateString } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'

  const props = defineProps<{
    modelValue: boolean
    item: DemandProductRow | null
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved', payload: { itemId: string; status: DemandItemExecutionStatus }): void
  }>()

  const toast = useToast()
  const { updateDemandItemExecutionStatus } = useDemandProducts()
  const { fetchCommitmentIssueDates } = useCommitments()
  const isSaving = ref(false)
  const serverError = ref('')
  const loadedCommitmentIssueDate = ref<string | null>(null)

  const winningBid = computed(() => {
    if (!props.item?.demand_product_bids) return null
    return getWinningBid(props.item.demand_product_bids)
  })

  const statusOptions = computed(() =>
    ALL_DEMAND_ITEM_EXECUTION_STATUSES.filter(
      (s) => s !== 'completed' && (!props.item?.commitment_number || s !== 'cancelled'),
    ).map((status) => ({
      title: DEMAND_ITEM_EXECUTION_STATUS_LABELS[status],
      value: status,
    })),
  )

  const { errors, defineField, resetForm, handleSubmit } = useZodForm(
    demandItemStatusChangeFormSchema,
    {
      status: 'homologated',
      commitment_number: '',
      commitment_issue_date: getTodayDateString(),
      observation: '',
      error_details: '',
    },
  )

  const [status, statusProps] = defineField('status')
  const [commitmentNumber, commitmentNumberProps] = defineField('commitment_number')
  const [commitmentIssueDate, commitmentIssueDateProps] = defineField('commitment_issue_date')
  const [observation, observationProps] = defineField('observation')
  const [errorDetails, errorDetailsProps] = defineField('error_details')

  watch(
    () => props.modelValue,
    async (isOpen) => {
      if (isOpen && props.item) {
        const current = (props.item.execution_status || 'homologated') as DemandItemExecutionStatus
        const today = getTodayDateString()
        loadedCommitmentIssueDate.value = null
        resetForm({
          values: {
            status: current === 'completed' ? 'delivered' : current,
            commitment_number: props.item.commitment_number || '',
            commitment_issue_date: today,
            observation: '',
            error_details: props.item.execution_error_details || '',
          },
        })
        serverError.value = ''

        if (props.item.commitment_number && typeof fetchCommitmentIssueDates === 'function') {
          try {
            const normalized = normalizeSiafemNumber(props.item.commitment_number)
            const datesMap = await fetchCommitmentIssueDates([normalized])
            if (datesMap[normalized]) {
              loadedCommitmentIssueDate.value = datesMap[normalized]
              commitmentIssueDate.value = datesMap[normalized]
            }
          } catch {
            // Keep default today date if lookup fails
          }
        }
      }
    },
    { immediate: true },
  )

  const closeModal = () => {
    emit('update:modelValue', false)
  }

  const onSubmit = handleSubmit(async (values: DemandItemStatusChangeFormValues) => {
    if (!props.item) return
    isSaving.value = true
    serverError.value = ''

    try {
      const effectiveIssueDate =
        values.status === 'commitment_issued'
          ? values.commitment_issue_date?.trim() || getTodayDateString()
          : null

      const shouldUpdateExistingDate = Boolean(
        values.status === 'commitment_issued' &&
        loadedCommitmentIssueDate.value &&
        effectiveIssueDate &&
        effectiveIssueDate !== loadedCommitmentIssueDate.value,
      )

      await updateDemandItemExecutionStatus({
        itemId: props.item.id,
        status: values.status,
        commitmentNumber: values.commitment_number || null,
        commitmentIssueDate: effectiveIssueDate,
        updateCommitmentIssueDate: shouldUpdateExistingDate,
        observation: values.observation || null,
        errorDetails: values.status === 'error' ? values.error_details || null : null,
        supplierId: winningBid.value?.supplier_id || null,
      })

      toast.success('Status de execução do item atualizado com sucesso!')
      emit('saved', { itemId: props.item.id, status: values.status })
      closeModal()
    } catch (err: unknown) {
      serverError.value =
        err instanceof Error ? err.message : 'Erro ao atualizar status de execução.'
      toast.error(serverError.value)
    } finally {
      isSaving.value = false
    }
  })
</script>

<template>
  <UiModal
    max-width="560px"
    :model-value="modelValue"
    title="Atualizar Status de Execução"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="item" class="mb-3">
      <div class="text-subtitle-1 font-weight-bold">
        {{ item.product_name_snapshot || item.product?.name }}
      </div>
      <div class="text-caption text-grey">
        {{ item.unit_name_snapshot || item.measurement_units?.name || 'Unidade' }} | Qtd:
        {{ item.quantity }}
        <template v-if="winningBid?.suppliers">
          | Fornecedor: {{ winningBid.suppliers.company_name || winningBid.suppliers.cnpj }}
        </template>
      </div>
    </div>

    <UiAlert v-if="item?.commitment_number" class="mb-4" size="xs" type="info" variant="soft">
      <div class="d-flex align-center justify-space-between flex-wrap gap-2">
        <span>
          Este item pertence à Nota de Empenho
          <strong>{{ item.commitment_number }}</strong
          >. As etapas logísticas, cancelamento do empenho, Notas de Liquidação (NL), PD e Ordem
          Bancária (OB) são gerenciados na página da NE.
        </span>
        <UiButton
          color="primary"
          prepend-icon="externalLink"
          size="xs"
          :to="APP_ROUTES.commitments.detail(item.commitment_number)"
          variant="tonal"
          @click="closeModal"
        >
          Abrir Página da NE
        </UiButton>
      </div>
    </UiAlert>

    <UiAlert v-if="serverError" class="mb-4" size="sm" type="error" variant="soft">
      {{ serverError }}
    </UiAlert>

    <UiSelect
      v-model="status"
      v-bind="statusProps"
      :error-messages="errors.status"
      item-title="title"
      item-value="value"
      :items="statusOptions"
      label="Novo Status de Execução *"
    />

    <UiRow v-if="status === 'commitment_issued'" class="mt-1">
      <UiCol cols="12" sm="7">
        <UiInput
          v-model="commitmentNumber"
          v-bind="commitmentNumberProps"
          :error-messages="errors.commitment_number"
          hint="Padrão SIAFEM obrigatório: 2026NE00000"
          label="Número da Nota de Empenho *"
          persistent-hint
          placeholder="Ex: 2026NE00000"
        />
      </UiCol>
      <UiCol cols="12" sm="5">
        <UiInput
          v-model="commitmentIssueDate"
          v-bind="commitmentIssueDateProps"
          :error-messages="errors.commitment_issue_date"
          label="Data de Emissão da NE *"
          type="date"
        />
      </UiCol>
    </UiRow>

    <UiTextarea
      v-if="status === 'error'"
      v-model="errorDetails"
      v-bind="errorDetailsProps"
      class="mt-3"
      :error-messages="errors.error_details"
      label="Especificação do Erro / Justificativa *"
      placeholder="Descreva detalhadamente o motivo do erro na execução..."
      rows="3"
    />

    <UiTextarea
      v-model="observation"
      v-bind="observationProps"
      class="mt-3"
      :error-messages="errors.observation"
      label="Observações / Anotações (Opcional)"
      placeholder="Informações adicionais sobre o andamento..."
      rows="2"
    />

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="closeModal"> Cancelar </UiButton>
      <UiButton :loading="isSaving" variant="solid" @click="onSubmit"> Salvar Alteração </UiButton>
    </template>
  </UiModal>
</template>
