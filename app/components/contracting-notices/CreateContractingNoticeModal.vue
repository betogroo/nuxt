<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import {
    useContractingNotices,
    type DemandContractingNoticeRow,
    type EligibleDemandForContractingNotice,
  } from '~/composables/useContractingNotices'
  import { useToast } from '~/composables/useToast'
  import { useZodForm } from '~/composables/useZodForm'
  import {
    CONTRACTING_NOTICE_NUMBER_REGEX,
    contractingNoticeCreateSchema,
  } from '~/schemas/forms/contracting-notice'
  import { getTodayDateString } from '~/utils/formatters'

  const props = defineProps<{
    modelValue: boolean
    demandId?: string | null
    demandName?: string | null
    demandModality?: 'dispensation' | 'bidding' | string | null
    suggestedNoticeNumber?: string | null
    productsCount?: number
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'created', notice: DemandContractingNoticeRow): void
  }>()

  const toast = useToast()
  const { createContractingNotice, fetchEligibleDemandsForNotice } = useContractingNotices()

  const isOpen = computed({
    get: () => props.modelValue,
    set: (val: boolean) => emit('update:modelValue', val),
  })

  const eligibleDemands = ref<EligibleDemandForContractingNotice[]>([])
  const loadingDemands = ref(false)
  const { isSaving, run: runSave } = useSaveState()
  const submitError = ref('')

  const resolveSuggestedNumber = (raw: string | null | undefined): string => {
    const trimmed = raw?.trim() || ''
    return CONTRACTING_NOTICE_NUMBER_REGEX.test(trimmed) ? trimmed : ''
  }

  const { errors, handleSubmit, resetForm, defineField } = useZodForm(
    contractingNoticeCreateSchema,
    {
      demand_id: props.demandId || '',
      notice_number: resolveSuggestedNumber(props.suggestedNoticeNumber),
      issue_date: getTodayDateString(),
      observation: '',
    },
  )

  const [demandIdField] = defineField('demand_id')
  const [noticeNumberField] = defineField('notice_number')
  const [issueDateField] = defineField('issue_date')
  const [observationField] = defineField('observation')

  const isDemandLocked = computed(() => Boolean(props.demandId))
  const isBiddingModality = computed(() => props.demandModality === 'bidding')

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

  watch(demandIdField, (newId) => {
    if (isDemandLocked.value || !newId || noticeNumberField.value) return
    const found = eligibleDemands.value.find((d) => d.id === newId)
    const suggested = resolveSuggestedNumber(found?.bidding_notice_number)
    if (suggested) {
      noticeNumberField.value = suggested
    }
  })

  const loadEligibleDemands = async () => {
    if (isDemandLocked.value) return
    loadingDemands.value = true
    try {
      eligibleDemands.value = await fetchEligibleDemandsForNotice()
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
          notice_number: resolveSuggestedNumber(props.suggestedNoticeNumber),
          issue_date: getTodayDateString(),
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
      if (isBiddingModality.value) {
        submitError.value =
          'Demandas na modalidade Pregão não possuem Aviso de Contratação Direta (utilizam Edital).'
        return
      }
      submitError.value = ''
      await runSave(
        async () => {
          const created = await createContractingNotice(values)
          toast.success(`Aviso de Contratação ${created.notice_number} criado com sucesso!`)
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
    title="Criar Aviso de Contratação Direta"
    transparent-header
  >
    <UiAlert v-if="submitError" class="mb-4" type="error" variant="soft">
      {{ submitError }}
    </UiAlert>

    <UiAlert
      v-if="isBiddingModality"
      class="mb-4"
      data-testid="contracting-notice-bidding-blocked-alert"
      type="info"
      variant="soft"
    >
      Demandas na modalidade <strong>Pregão</strong> não possuem Aviso de Contratação Direta. Para
      estas demandas utiliza-se <strong>Edital de Licitação</strong> (em desenvolvimento futuro).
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
          data-testid="contracting-notice-demand-select"
          :error-messages="errors.demand_id"
          item-title="title"
          item-value="value"
          :items="demandSelectOptions"
          label="Demanda de Dispensa (com produtos e sem Aviso)"
          :loading="loadingDemands"
          no-data-text="Nenhuma demanda de Dispensa elegível (com produtos e sem Aviso) encontrada"
        />
      </UiCol>
    </UiRow>

    <UiAlert
      v-if="!isBiddingModality && activeProductsCount === 0"
      class="mb-4"
      data-testid="contracting-notice-no-products-alert"
      type="warning"
      variant="soft"
    >
      {{
        demandIdField
          ? 'Esta demanda ainda não possui produtos cadastrados. Adicione produtos antes de criar o Aviso de Contratação.'
          : 'Selecione uma demanda de Dispensa com produtos cadastrados para criar o Aviso de Contratação.'
      }}
    </UiAlert>

    <UiRow>
      <UiCol cols="12" sm="6">
        <UiInput
          v-model="noticeNumberField"
          data-testid="input-contracting-notice-number"
          :disabled="isBiddingModality"
          :error-messages="errors.notice_number"
          hint="Formato: 00000/YYYY (ex: 90015/2026)"
          label="Número do Aviso *"
          placeholder="90015/2026"
        />
      </UiCol>
      <UiCol cols="12" sm="6">
        <UiInput
          v-model="issueDateField"
          data-testid="input-contracting-notice-issue-date"
          :disabled="isBiddingModality"
          :error-messages="errors.issue_date"
          label="Data de Emissão *"
          type="date"
        />
      </UiCol>
      <UiCol cols="12">
        <UiTextarea
          v-model="observationField"
          data-testid="input-contracting-notice-observation"
          :disabled="isBiddingModality"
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
        data-testid="btn-submit-create-contracting-notice"
        :disabled="isBiddingModality || activeProductsCount === 0"
        :loading="isSaving"
        @click="handleSave"
      >
        Criar Aviso
      </UiButton>
    </template>
  </UiModal>
</template>
