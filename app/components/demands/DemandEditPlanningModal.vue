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
    type DemandClassCeilingCheckResult,
  } from '~/utils/demandModality'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demand?: DemandRow | null
      ceilingCheck: DemandClassCeilingCheckResult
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
  const { isAdmin } = usePermissions()
  const { updateDemand } = useDemands()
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
  })

  const [epName, epNameProps] = defineField('name')
  const [epType, epTypeProps] = defineField('type')
  const [epModality, epModalityProps] = defineField('modality')
  const [epInternalProcess, epInternalProcessProps] = defineField('internal_process_number')
  const [epProcess, epProcessProps] = defineField('process_number')
  const [epIdPca, epIdPcaProps] = defineField('id_pca')
  const [epContract, epContractProps] = defineField('contract_number')
  const [epSiafem, epSiafemProps] = defineField('siafem_number')
  const [epWorkProgram, epWorkProgramProps] = defineField('work_program')
  const [epPtres, epPtresProps] = defineField('ptres')
  const [epDfdNumber] = defineField('dfd_number')
  const [epReserveNoteNumber] = defineField('reserve_note_number')
  const [epRiskMatrixNumber] = defineField('risk_matrix_number')

  const modalityOptions = computed(() => {
    return buildDemandModalityOptions(props.ceilingCheck.isExceeded)
  })

  watch(
    () => props.ceilingCheck.isExceeded,
    (exceeded) => {
      if (exceeded && props.modelValue && epModality.value === 'dispensation') {
        epModality.value = 'bidding'
      }
    },
  )

  const syncForm = () => {
    saveError.value = ''
    if (!props.demand) return
    const resolvedModality = props.ceilingCheck.isExceeded
      ? 'bidding'
      : (props.demand.modality as 'dispensation' | 'bidding') || 'dispensation'

    resetForm({
      values: {
        id: props.demand.id,
        name: props.demand.name,
        type: props.demand.type as 'consumption' | 'permanent',
        modality: resolvedModality,
        internal_process_number: props.demand.internal_process_number || '',
        process_number: props.demand.process_number || '',
        id_pca: props.demand.id_pca || '',
        contract_number: props.demand.contract_number ? String(props.demand.contract_number) : '',
        siafem_number: props.demand.siafem_number || '',
        work_program: props.demand.work_program || '',
        ptres: props.demand.ptres || '',
        dfd_number: props.demand.dfd_number || '',
        reserve_note_number: props.demand.reserve_note_number || '',
        risk_matrix_number: props.demand.risk_matrix_number || '',
      },
    })
  }

  watch(
    () => [props.modelValue, props.demand] as const,
    ([isOpen]) => {
      if (isOpen) {
        syncForm()
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const savePlanning = handleSubmit(
    async (values) => {
      if (!props.demand) return
      const demandId = props.demand.id

      await runSave(
        async () => {
          const resolvedModality = props.ceilingCheck.isExceeded ? 'bidding' : values.modality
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
          } = {
            name: values.name,
            type: values.type,
            modality: resolvedModality,
            process_number: values.process_number || null,
            id_pca: values.id_pca || null,
            contract_number: values.contract_number || null,
            siafem_number: values.siafem_number || null,
            work_program: values.work_program ? values.work_program.trim() : null,
            ptres: values.ptres ? values.ptres.trim() : null,
            dfd_number: values.dfd_number ? values.dfd_number.trim() : null,
            reserve_note_number: values.reserve_note_number
              ? values.reserve_note_number.trim().toUpperCase()
              : null,
            risk_matrix_number: values.risk_matrix_number ? values.risk_matrix_number.trim() : null,
          }
          if (isAdmin.value && values.internal_process_number) {
            payload.internal_process_number = values.internal_process_number.trim()
          }

          await updateDemand(demandId, payload)
          toast.success('Dados do planejamento atualizados com sucesso!')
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
    max-width="500px"
    :model-value="modelValue"
    title="Editar Planejamento"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" size="sm" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <UiInput
      v-model="epName"
      v-bind="epNameProps"
      :error-messages="errors.name"
      label="Nome da Demanda*"
      required
    />

    <UiInput
      v-if="isAdmin"
      v-model="epInternalProcess"
      v-bind="epInternalProcessProps"
      :error-messages="errors.internal_process_number"
      hint="Exclusivo Administrador. Formato: AAAA-XXXX (ex: 2026-0001)"
      label="Nº do Processo Interno"
      placeholder="Ex: 2026-0001"
    />

    <UiRow density="compact">
      <UiCol cols="12" sm="6">
        <UiSelect
          v-model="epType"
          v-bind="epTypeProps"
          :error-messages="errors.type"
          item-title="title"
          item-value="value"
          :items="[
            { title: 'Consumo', value: 'consumption' },
            { title: 'Permanente', value: 'permanent' },
          ]"
          label="Natureza do Material*"
          required
        />
      </UiCol>
      <UiCol cols="12" sm="6">
        <UiSelect
          v-model="epModality"
          v-bind="epModalityProps"
          data-testid="select-planning-modality"
          :error-messages="errors.modality"
          item-title="title"
          item-value="value"
          :items="modalityOptions"
          label="Modalidade*"
          required
        />
      </UiCol>
    </UiRow>

    <UiAlert
      v-if="ceilingCheck.isExceeded"
      class="mb-3"
      data-testid="alert-planning-modality-ceiling-exceeded"
      size="xs"
      type="warning"
      variant="soft"
    >
      A opção <strong>Dispensa</strong> está desabilitada porque a soma dos itens da(s) classe(s)
      <strong v-for="(cls, idx) in ceilingCheck.exceedingClasses" :key="cls.classId">
        {{ idx > 0 ? ', ' : '' }}{{ cls.label }} ({{ formatCurrency(cls.totalAmount) }})
      </strong>
      ultrapassa o teto anual por classe ({{ formatCurrency(ceilingCheck.ceilingAmount) }}).
    </UiAlert>

    <UiInput
      v-model="epProcess"
      v-bind="epProcessProps"
      :error-messages="errors.process_number"
      hint="Opcional. Padrão: XXX.XXXXXXXX/YYYY-ZZ"
      label="Nº do Processo (Oficial)"
      placeholder="Ex: 058.00100793/2026-21"
    />

    <UiInput
      v-model="epIdPca"
      v-bind="epIdPcaProps"
      :error-messages="errors.id_pca"
      hint="Opcional."
      label="ID PCA"
      placeholder="Ex: 46377800000127-0-000132/2026"
    />

    <UiInput
      v-model="epContract"
      v-bind="epContractProps"
      :error-messages="errors.contract_number"
      hint="Opcional."
      label="Nº da Contratação"
      placeholder="Apenas números"
    />

    <UiInput
      v-model="epSiafem"
      v-bind="epSiafemProps"
      :error-messages="errors.siafem_number"
      hint="Opcional."
      label="Nº SIAFEM"
      placeholder="Ex: 2026NE000123 ou número SIAFEM"
    />

    <UiRow density="compact">
      <UiCol cols="12" sm="8">
        <UiInput
          v-model="epWorkProgram"
          v-bind="epWorkProgramProps"
          :error-messages="errors.work_program"
          :hint="`Opcional. Padrão (${epType === 'permanent' ? 'Permanente' : 'Consumo'}): ${epType === 'permanent' ? DEMAND_BUDGET_DEFAULTS.permanent.workProgram : DEMAND_BUDGET_DEFAULTS.consumption.workProgram}`"
          label="Programa de Trabalho"
          :placeholder="
            epType === 'permanent'
              ? DEMAND_BUDGET_DEFAULTS.permanent.workProgram
              : DEMAND_BUDGET_DEFAULTS.consumption.workProgram
          "
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiInput
          v-model="epPtres"
          v-bind="epPtresProps"
          :error-messages="errors.ptres"
          :hint="`Opcional. Padrão: ${epType === 'permanent' ? DEMAND_BUDGET_DEFAULTS.permanent.ptres : DEMAND_BUDGET_DEFAULTS.consumption.ptres}`"
          label="PTRES"
          :placeholder="
            epType === 'permanent'
              ? DEMAND_BUDGET_DEFAULTS.permanent.ptres
              : DEMAND_BUDGET_DEFAULTS.consumption.ptres
          "
        />
      </UiCol>
    </UiRow>

    <DemandBiddingDocumentsFields
      v-model:dfd-number="epDfdNumber"
      v-model:reserve-note-number="epReserveNoteNumber"
      v-model:risk-matrix-number="epRiskMatrixNumber"
      :errors="errors"
    />

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close">Cancelar</UiButton>
      <UiButton color="primary" :loading="isSaving" @click="savePlanning">Salvar</UiButton>
    </template>
  </UiModal>
</template>
