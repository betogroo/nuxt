<script setup lang="ts">
  import { computed, watch } from 'vue'
  import DemandBiddingDocumentsFields from '~/components/demands/DemandBiddingDocumentsFields.vue'
  import type { DemandRow } from '~/composables/useDemands'
  import { useZodForm } from '~/composables/useZodForm'
  import { demandFormSchema } from '~/schemas/forms/demand'
  import { DEMAND_BUDGET_DEFAULTS } from '~/constants/demand-budget'
  import { formatCurrency } from '~/utils/formatters'
  import {
    buildDemandModalityOptions,
    checkDemandClassExceedsAnnualCeiling,
  } from '~/utils/demandModality'
  import { resolveDemandYear } from '~/utils/demandYear'
  import type { DemandStatus } from '~/utils/demandStatus'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demand?: Partial<DemandRow> | null
      ceilingsMap?: Record<string, number>
    }>(),
    {
      demand: null,
      ceilingsMap: () => ({}),
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved'): void
  }>()

  const { profile } = useProfile()
  const { isAdmin } = usePermissions()
  const { createDemand, updateDemand } = useDemands()
  const { getCeilingForYear } = useSystemSettings()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const { errors, defineField, resetForm, handleSubmit } = useZodForm(demandFormSchema, {
    name: '',
    type: 'consumption',
    modality: 'dispensation',
    internal_process_number: '',
    process_number: '',
    id_pca: '',
    contract_number: '',
    siafem_number: '',
    work_program: '',
    ptres: '',
    dfd_number: '',
    reserve_note_number: '',
    risk_matrix_number: '',
    is_historical: false,
    status: 'planning',
    dispute_date: '',
    bidding_notice_number: '',
    dispute_number: '',
  })

  const [name, nameProps] = defineField('name')
  const [type, typeProps] = defineField('type')
  const [modality, modalityProps] = defineField('modality')
  const [internalProcessNumber, internalProcessNumberProps] = defineField('internal_process_number')
  const [processNumber, processNumberProps] = defineField('process_number')
  const [idPca, idPcaProps] = defineField('id_pca')
  const [contractNumber, contractNumberProps] = defineField('contract_number')
  const [siafemNumber, siafemNumberProps] = defineField('siafem_number')
  const [workProgram, workProgramProps] = defineField('work_program')
  const [ptres, ptresProps] = defineField('ptres')
  const [dfdNumber] = defineField('dfd_number')
  const [reserveNoteNumber] = defineField('reserve_note_number')
  const [riskMatrixNumber] = defineField('risk_matrix_number')
  const [isHistorical, isHistoricalProps] = defineField('is_historical')
  const [demandStatusInput, demandStatusInputProps] = defineField('status')
  const [disputeDateInput, disputeDateInputProps] = defineField('dispute_date')
  const [biddingNoticeNumberInput, biddingNoticeNumberInputProps] =
    defineField('bidding_notice_number')
  const [disputeNumberInput, disputeNumberInputProps] = defineField('dispute_number')

  const isEditing = computed(() => Boolean(props.demand?.id))

  const editingCeilingCheck = computed(() => {
    const item = props.demand
    if (!item || !item.demand_products || item.demand_products.length === 0) {
      return checkDemandClassExceedsAnnualCeiling([], 0)
    }
    const yr = resolveDemandYear(item)
    const ceilingInfo = getCeilingForYear(props.ceilingsMap || {}, yr)
    return checkDemandClassExceedsAnnualCeiling(item.demand_products, ceilingInfo.amount)
  })

  const modalitySelectOptions = computed(() => {
    return buildDemandModalityOptions(editingCeilingCheck.value.isExceeded)
  })

  const syncFormWithDemand = () => {
    saveError.value = ''
    const item = props.demand
    if (item && item.id) {
      const yr = resolveDemandYear(item)
      const ceilingInfo = getCeilingForYear(props.ceilingsMap || {}, yr)
      const check = checkDemandClassExceedsAnnualCeiling(item.demand_products, ceilingInfo.amount)
      const resolvedModality = check.isExceeded ? 'bidding' : item.modality || 'dispensation'

      resetForm({
        values: {
          id: item.id,
          name: item.name || '',
          type: item.type || 'consumption',
          modality: resolvedModality,
          internal_process_number: item.internal_process_number || '',
          process_number: item.process_number || '',
          id_pca: item.id_pca || '',
          contract_number: item.contract_number ? String(item.contract_number) : '',
          siafem_number: item.siafem_number || '',
          work_program: item.work_program || '',
          ptres: item.ptres || '',
          dfd_number: item.dfd_number || '',
          reserve_note_number: item.reserve_note_number || '',
          risk_matrix_number: item.risk_matrix_number || '',
          is_historical: Boolean(item.is_historical),
          status: item.status || 'planning',
          dispute_date: item.dispute_date ? String(item.dispute_date).split('T')[0] : '',
          bidding_notice_number: item.bidding_notice_number || '',
          dispute_number: item.dispute_number || '',
        },
      })
    } else {
      resetForm({
        values: {
          name: '',
          type: 'consumption',
          modality: 'dispensation',
          internal_process_number: '',
          process_number: '',
          id_pca: '',
          contract_number: '',
          siafem_number: '',
          work_program: '',
          ptres: '',
          dfd_number: '',
          reserve_note_number: '',
          risk_matrix_number: '',
          is_historical: false,
          status: 'planning',
          dispute_date: '',
          bidding_notice_number: '',
          dispute_number: '',
        },
      })
    }
  }

  watch(
    () => [props.modelValue, props.demand] as const,
    ([isOpen]) => {
      if (isOpen) {
        syncFormWithDemand()
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const saveDemand = handleSubmit(async (values) => {
    await runSave(
      async () => {
        const payload: {
          name: string
          type: 'consumption' | 'permanent'
          modality: 'dispensation' | 'bidding'
          internal_process_number?: string
          process_number: string | null
          id_pca: string | null
          contract_number: string | null
          siafem_number: string | null
          work_program: string | null
          ptres: string | null
          dfd_number: string | null
          reserve_note_number: string | null
          risk_matrix_number: string | null
          is_historical: boolean
          status?: DemandStatus
          dispute_date?: string | null
          bidding_notice_number?: string | null
          dispute_number?: string | null
        } = {
          name: values.name,
          type: values.type,
          modality: editingCeilingCheck.value.isExceeded ? 'bidding' : values.modality,
          process_number: values.process_number || null,
          id_pca: values.id_pca || null,
          contract_number: values.contract_number ? String(values.contract_number) : null,
          siafem_number: values.siafem_number || null,
          work_program: values.work_program ? values.work_program.trim() : null,
          ptres: values.ptres ? values.ptres.trim() : null,
          dfd_number: values.dfd_number ? values.dfd_number.trim() : null,
          reserve_note_number: values.reserve_note_number
            ? values.reserve_note_number.trim().toUpperCase()
            : null,
          risk_matrix_number: values.risk_matrix_number ? values.risk_matrix_number.trim() : null,
          is_historical: Boolean(values.is_historical),
        }

        if (values.is_historical) {
          if (values.status) payload.status = values.status as DemandStatus
          if (values.dispute_date) payload.dispute_date = values.dispute_date
          if (values.bidding_notice_number) {
            payload.bidding_notice_number = values.bidding_notice_number.trim()
          }
          if (values.dispute_number) {
            payload.dispute_number = values.dispute_number.trim()
          }
        }

        if (isAdmin.value && values.internal_process_number) {
          payload.internal_process_number = values.internal_process_number.trim()
        }

        if (values.id) {
          await updateDemand(values.id, payload)
        } else {
          await createDemand({ ...payload, user_id: profile.value!.id })
        }

        emit('saved')
        emit('update:modelValue', false)
      },
      { fallbackMessage: 'Ocorreu um erro desconhecido.' },
    )
  })
</script>

<template>
  <UiModal
    max-width="520px"
    :model-value="modelValue"
    :title="isEditing ? 'Editar Demanda' : 'Nova Demanda'"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" size="sm" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <UiSwitch
      v-model="isHistorical"
      v-bind="isHistoricalProps"
      class="mb-3"
      color="primary"
      label="Demanda Histórica / Legada (Concluída em outro sistema)"
    />

    <UiAlert v-if="isHistorical" class="mb-4" size="sm" type="info" variant="soft">
      Esta opção dispensa o prazo mínimo futuro de 5 dias e permite cadastrar a data real da disputa
      (inclusive em anos anteriores ou meses passados) e definir o status diretamente como
      Homologada ou Concluída.
    </UiAlert>

    <template v-if="isHistorical">
      <UiInput
        v-model="disputeDateInput"
        v-bind="disputeDateInputProps"
        class="mb-3"
        hint="Data real em que o certame foi realizado (ex: 2025-06-15)"
        label="Data da Disputa / Homologação"
        type="date"
      />

      <UiRow density="compact">
        <UiCol cols="12" sm="6">
          <UiInput
            v-model="biddingNoticeNumberInput"
            v-bind="biddingNoticeNumberInputProps"
            label="Nº Aviso de Contratação"
            placeholder="Ex: 01/2025"
          />
        </UiCol>
        <UiCol cols="12" sm="6">
          <UiInput
            v-model="disputeNumberInput"
            v-bind="disputeNumberInputProps"
            label="Nº da Disputa"
            placeholder="Ex: 90001/2025"
          />
        </UiCol>
      </UiRow>

      <UiSelect
        v-if="!isEditing"
        v-model="demandStatusInput"
        v-bind="demandStatusInputProps"
        class="mb-3"
        hint="Selecione a fase deste processo importado"
        item-title="title"
        item-value="value"
        :items="[
          { title: 'Concluído (100% finalizado com empenho emitido)', value: 'completed' },
          { title: 'Homologação (Disputa vencida, empenhando itens)', value: 'homologation' },
          { title: 'Planejamento Inicial', value: 'planning' },
        ]"
        label="Status Inicial da Demanda"
      />
    </template>

    <UiInput
      v-model="name"
      v-bind="nameProps"
      :error-messages="errors.name"
      label="Nome da Demanda *"
      required
    />

    <UiInput
      v-if="isAdmin"
      v-model="internalProcessNumber"
      v-bind="internalProcessNumberProps"
      :error-messages="errors.internal_process_number"
      hint="Exclusivo Administrador. Formato: AAAA-XXXX (ex: 2026-0001)"
      label="Nº do Processo Interno"
      placeholder="Ex: 2026-0001"
    />

    <UiRow density="compact">
      <UiCol cols="12" sm="6">
        <UiSelect
          v-model="type"
          v-bind="typeProps"
          :error-messages="errors.type"
          item-title="title"
          item-value="value"
          :items="[
            { title: 'Consumo', value: 'consumption' },
            { title: 'Permanente', value: 'permanent' },
          ]"
          label="Natureza do Material *"
          required
        />
      </UiCol>
      <UiCol cols="12" sm="6">
        <UiSelect
          v-model="modality"
          v-bind="modalityProps"
          data-testid="select-demand-modality"
          :error-messages="errors.modality"
          item-title="title"
          item-value="value"
          :items="modalitySelectOptions"
          label="Modalidade *"
          required
        />
      </UiCol>
    </UiRow>

    <UiAlert
      v-if="editingCeilingCheck.isExceeded"
      class="mb-3"
      data-testid="alert-modality-ceiling-exceeded"
      size="xs"
      type="warning"
      variant="soft"
    >
      A opção <strong>Dispensa</strong> está desabilitada porque a soma dos itens da(s) classe(s)
      <strong v-for="(cls, idx) in editingCeilingCheck.exceedingClasses" :key="cls.classId">
        {{ idx > 0 ? ', ' : '' }}{{ cls.label }} ({{ formatCurrency(cls.totalAmount) }})
      </strong>
      ultrapassa o teto anual por classe ({{ formatCurrency(editingCeilingCheck.ceilingAmount) }}).
    </UiAlert>

    <UiInput
      v-model="processNumber"
      v-bind="processNumberProps"
      :error-messages="errors.process_number"
      hint="Opcional. Padrão: XXX.XXXXXXXX/YYYY-ZZ"
      label="Nº do Processo (Oficial)"
      placeholder="Ex: 058.00100793/2026-21"
    />

    <UiInput
      v-model="idPca"
      v-bind="idPcaProps"
      :error-messages="errors.id_pca"
      hint="Opcional. ID do Plano de Contratações Anual"
      label="ID PCA"
      placeholder="Ex: 46377800000127-0-000132/2026"
    />

    <UiInput
      v-model="contractNumber"
      v-bind="contractNumberProps"
      :error-messages="errors.contract_number"
      hint="Opcional. Número da contratação."
      label="Nº da Contratação"
      placeholder="Apenas números"
      type="number"
    />

    <UiInput
      v-model="siafemNumber"
      v-bind="siafemNumberProps"
      :error-messages="errors.siafem_number"
      hint="Opcional. Número SIAFEM."
      label="Nº SIAFEM"
      placeholder="Ex: 2026NE000123 ou número SIAFEM"
    />

    <UiRow density="compact">
      <UiCol cols="12" sm="8">
        <UiInput
          v-model="workProgram"
          v-bind="workProgramProps"
          :error-messages="errors.work_program"
          :hint="`Opcional. Padrão (${type === 'permanent' ? 'Permanente' : 'Consumo'}): ${type === 'permanent' ? DEMAND_BUDGET_DEFAULTS.permanent.workProgram : DEMAND_BUDGET_DEFAULTS.consumption.workProgram}`"
          label="Programa de Trabalho"
          :placeholder="
            type === 'permanent'
              ? DEMAND_BUDGET_DEFAULTS.permanent.workProgram
              : DEMAND_BUDGET_DEFAULTS.consumption.workProgram
          "
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiInput
          v-model="ptres"
          v-bind="ptresProps"
          :error-messages="errors.ptres"
          :hint="`Opcional. Padrão: ${type === 'permanent' ? DEMAND_BUDGET_DEFAULTS.permanent.ptres : DEMAND_BUDGET_DEFAULTS.consumption.ptres}`"
          label="PTRES"
          :placeholder="
            type === 'permanent'
              ? DEMAND_BUDGET_DEFAULTS.permanent.ptres
              : DEMAND_BUDGET_DEFAULTS.consumption.ptres
          "
        />
      </UiCol>
    </UiRow>

    <DemandBiddingDocumentsFields
      v-model:dfd-number="dfdNumber"
      v-model:reserve-note-number="reserveNoteNumber"
      v-model:risk-matrix-number="riskMatrixNumber"
      :errors="errors"
    />

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton color="primary" :loading="isSaving" variant="solid" @click="saveDemand">
        Salvar
      </UiButton>
    </template>
  </UiModal>
</template>
