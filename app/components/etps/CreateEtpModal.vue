<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useEtps, type DemandEtpRow, type EligibleDemandForEtp } from '~/composables/useEtps'
  import { useToast } from '~/composables/useToast'
  import { useZodForm } from '~/composables/useZodForm'
  import { etpCreateSchema } from '~/schemas/forms/etp'
  import { getTodayDateString } from '~/utils/formatters'

  const props = defineProps<{
    modelValue: boolean
    demandId?: string | null
    demandName?: string | null
    productsCount?: number
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'created', etp: DemandEtpRow): void
  }>()

  const toast = useToast()
  const { createEtp, fetchEligibleDemandsForEtp } = useEtps()

  const isOpen = computed({
    get: () => props.modelValue,
    set: (val: boolean) => emit('update:modelValue', val),
  })

  const eligibleDemands = ref<EligibleDemandForEtp[]>([])
  const loadingDemands = ref(false)
  const { isSaving, run: runSave } = useSaveState()
  const submitError = ref('')

  const { errors, handleSubmit, resetForm, defineField } = useZodForm(etpCreateSchema, {
    demand_id: props.demandId || '',
    etp_number: '',
    issue_date: getTodayDateString(),
    justification: '',
    observation: '',
  })

  const [demandIdField] = defineField('demand_id')
  const [etpNumberField] = defineField('etp_number')
  const [issueDateField] = defineField('issue_date')
  const [justificationField] = defineField('justification')
  const [observationField] = defineField('observation')

  const isDemandLocked = computed(() => Boolean(props.demandId))

  const activeProductsCount = computed(() => {
    if (isDemandLocked.value) {
      return props.productsCount ?? 0
    }
    const found = eligibleDemands.value.find((d) => d.id === demandIdField.value)
    return found?.products_count ?? 0
  })

  const demandSelectOptions = computed(() =>
    eligibleDemands.value.map((d) => ({
      title: d.internal_process_number
        ? `${d.internal_process_number} — ${d.name} (${d.products_count} produto(s))`
        : `${d.name} (${d.products_count} produto(s))`,
      value: d.id,
    })),
  )

  const loadEligibleDemands = async () => {
    if (isDemandLocked.value) return
    loadingDemands.value = true
    try {
      eligibleDemands.value = await fetchEligibleDemandsForEtp()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      submitError.value = `Erro ao carregar demandas elegíveis: ${msg}`
    } finally {
      loadingDemands.value = false
    }
  }

  watch(
    () => props.modelValue,
    async (open) => {
      if (!open) return
      submitError.value = ''

      resetForm({
        values: {
          demand_id: props.demandId || '',
          etp_number: '',
          issue_date: getTodayDateString(),
          justification: '',
          observation: '',
        },
      })

      if (!props.demandId) {
        await loadEligibleDemands()
      }
    },
  )

  const handleSave = handleSubmit(
    async (values) => {
      submitError.value = ''
      await runSave(
        async () => {
          const created = await createEtp(values)
          toast.success(`ETP ${created.etp_number} criado com sucesso!`)
          emit('created', created)
          isOpen.value = false
        },
        {
          formatError: (err) => (err instanceof Error ? err.message : String(err)),
          onError: (_err, msg) => {
            submitError.value = msg
            toast.error(msg)
          },
        },
      )
    },
    ({ errors: validationErrors }) => {
      const firstError = Object.values(validationErrors).find(Boolean)
      if (firstError) {
        submitError.value = firstError
        toast.error(firstError)
      }
    },
  )
</script>

<template>
  <UiModal
    v-model="isOpen"
    max-width="680px"
    title="Criar Estudo Técnico Preliminar (ETP)"
    transparent-header
  >
    <UiAlert v-if="submitError" class="mb-4" type="error" variant="soft">
      {{ submitError }}
    </UiAlert>

    <div v-if="isDemandLocked && demandName" class="mb-4">
      <div class="text-caption text-grey">Demanda vinculada</div>
      <div class="d-flex align-center ga-2 flex-wrap">
        <span class="text-body-1 font-weight-medium">{{ demandName }}</span>
        <UiChip v-if="activeProductsCount > 0" color="success" size="xs" variant="soft">
          {{ activeProductsCount }} produto(s) cadastrado(s)
        </UiChip>
      </div>
    </div>

    <UiRow v-if="!isDemandLocked" class="mb-2">
      <UiCol cols="12">
        <UiSelect
          v-model="demandIdField"
          data-testid="etp-demand-select"
          :error-messages="errors.demand_id"
          item-title="title"
          item-value="value"
          :items="demandSelectOptions"
          label="Demanda (com produtos e sem ETP)"
          :loading="loadingDemands"
          no-data-text="Nenhuma demanda elegível (com produtos e sem ETP) encontrada"
        />
      </UiCol>
    </UiRow>

    <UiAlert
      v-if="activeProductsCount === 0"
      class="mb-4"
      data-testid="etp-no-products-alert"
      type="warning"
      variant="soft"
    >
      {{
        demandIdField
          ? 'Esta demanda ainda não possui produtos cadastrados. Adicione produtos antes de criar o ETP.'
          : 'Selecione uma demanda com produtos cadastrados para criar o ETP.'
      }}
    </UiAlert>

    <UiRow>
      <UiCol cols="12" sm="6">
        <UiInput
          v-model="etpNumberField"
          data-testid="input-etp-number"
          :error-messages="errors.etp_number"
          hint="Formato: 00000/YYYY (ex: 00008/2026)"
          label="Número do ETP *"
          placeholder="00008/2026"
        />
      </UiCol>
      <UiCol cols="12" sm="6">
        <UiInput
          v-model="issueDateField"
          data-testid="input-etp-issue-date"
          :error-messages="errors.issue_date"
          label="Data de Emissão *"
          type="date"
        />
      </UiCol>
      <UiCol cols="12">
        <UiTextarea
          v-model="justificationField"
          data-testid="input-etp-justification"
          :error-messages="errors.justification"
          label="Justificativa / Objeto do ETP (Opcional)"
          rows="2"
        />
      </UiCol>
      <UiCol cols="12">
        <UiTextarea
          v-model="observationField"
          data-testid="input-etp-observation"
          :error-messages="errors.observation"
          label="Observações (Opcional)"
          rows="2"
        />
      </UiCol>
    </UiRow>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="isOpen = false">Cancelar</UiButton>
      <UiButton
        color="primary"
        data-testid="btn-submit-create-etp"
        :disabled="activeProductsCount === 0"
        :loading="isSaving"
        @click="handleSave"
      >
        Criar ETP
      </UiButton>
    </template>
  </UiModal>
</template>
