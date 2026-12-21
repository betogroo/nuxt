<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import {
    useCommitments,
    type CommitmentItemWithTotals,
    type CommitmentRow,
  } from '~/composables/useCommitments'
  import { isCommitmentCycleCompleted } from '~/constants/demand-item-status'
  import { useCopyToClipboard } from '~/composables/useCopyToClipboard'
  import { useToast } from '~/composables/useToast'
  import {
    buildCommitmentPublicationData,
    generateCommitmentPublicationItemsText,
    generateCommitmentPublicationText,
  } from '~/utils/commitmentPublication'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      commitment: CommitmentRow | null
      items?: CommitmentItemWithTotals[]
      totalAmount?: number
    }>(),
    {
      items: () => [],
      totalAmount: 0,
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', val: boolean): void
    (e: 'published'): void
  }>()

  const toast = useToast()
  const { copy } = useCopyToClipboard()
  const { updateCommitmentLogisticsStatus } = useCommitments()

  const isUpdatingStatus = ref(false)
  const statusUpdateError = ref<string | null>(null)

  watch(
    () => props.modelValue,
    (isOpen) => {
      if (isOpen) {
        statusUpdateError.value = null
      }
    },
  )

  const canShowPublishStatusButton = computed(
    () => Boolean(props.commitment) && props.commitment?.status !== 'cancelled',
  )

  const hasBankOrder = computed(() => Boolean(props.commitment?.bank_order_number))

  const isAlreadyPublished = computed(() => isCommitmentCycleCompleted(props.commitment?.status))

  const publicationData = computed(() =>
    buildCommitmentPublicationData(props.commitment, props.items, props.totalAmount),
  )

  const infoFields = computed(() => [
    {
      key: 'cnpj',
      label: 'CNPJ',
      value: publicationData.value.formattedCnpj,
      successMessage: 'CNPJ formatado copiado!',
    },
    {
      key: 'company_name',
      label: 'Nome da Empresa',
      value: publicationData.value.companyName,
      successMessage: 'Nome da empresa copiado!',
    },
    {
      key: 'demand_name',
      label: 'Nome da Demanda',
      value: publicationData.value.demandName,
      successMessage: 'Nome da demanda copiado!',
    },
    {
      key: 'contract_number',
      label: 'Número da Contratação',
      value: publicationData.value.contractNumber,
      successMessage: 'Número da contratação copiado!',
    },
    {
      key: 'external_process_number',
      label: 'Número do Processo Externo',
      value: publicationData.value.externalProcessNumber,
      successMessage: 'Número do processo externo copiado!',
    },
    {
      key: 'issue_date',
      label: 'Data de Emissão da Nota de Empenho',
      value: publicationData.value.issueDateFormatted,
      successMessage: 'Data de emissão copiada!',
    },
  ])

  const itemHeaders = [
    { text: 'Nº Item', value: 'itemNumber', width: 90 },
    { text: 'Nome do Item', value: 'name' },
    { text: 'CATMAT', value: 'catMat', width: 130 },
    { text: 'Qtd.', value: 'quantity', align: 'right' as const, width: 90 },
    {
      text: 'Valor Unit. Homologado',
      value: 'unitPriceFormatted',
      align: 'right' as const,
      width: 170,
    },
    { text: 'Total', value: 'totalFormatted', align: 'right' as const, width: 150 },
  ]

  const closeModal = () => {
    emit('update:modelValue', false)
  }

  const handleCopyItems = async () => {
    const text = generateCommitmentPublicationItemsText(publicationData.value.items)
    const success = await copy(text, 'Lista de itens copiada para a área de transferência!')
    if (success) {
      toast.success('Lista de itens copiada!')
    }
  }

  const handleCopyAll = async () => {
    const text = generateCommitmentPublicationText(publicationData.value)
    const success = await copy(text, 'Publicação completa copiada para a área de transferência!')
    if (success) {
      toast.success('Publicação completa copiada!')
    }
  }

  const handleMarkAsPublished = async () => {
    if (
      !props.commitment ||
      isAlreadyPublished.value ||
      !hasBankOrder.value ||
      isUpdatingStatus.value
    )
      return
    isUpdatingStatus.value = true
    statusUpdateError.value = null
    try {
      await updateCommitmentLogisticsStatus({
        commitmentId: props.commitment.id,
        commitmentNumber: props.commitment.commitment_number,
        status: 'commitment_published',
      })
      toast.success(
        'Status da Nota de Empenho alterado para Empenho Publicado! Ciclo da NE concluído.',
      )
      emit('published')
      closeModal()
    } catch (err: unknown) {
      statusUpdateError.value =
        err instanceof Error ? err.message : 'Erro ao atualizar o status da Nota de Empenho.'
    } finally {
      isUpdatingStatus.value = false
    }
  }
</script>

<template>
  <UiModal
    max-width="840px"
    :model-value="modelValue"
    title="Publicação da Nota de Empenho"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="commitment" class="mb-4">
      <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-3">
        <div>
          <div class="text-subtitle-1 font-weight-bold text-primary">
            {{ publicationData.commitmentNumber }}
          </div>
          <div class="text-caption text-grey-darken-1">
            Utilize os botões ao lado de cada informação para copiar os dados formatados.
          </div>
        </div>
        <UiChip color="primary" size="sm" variant="soft"> Dados para Publicação </UiChip>
      </div>

      <!-- Campos Principais -->
      <UiCard class="pa-3 mb-4" elevation="0" variant="tonal">
        <div class="d-flex flex-column ga-2">
          <div
            v-for="field in infoFields"
            :key="field.key"
            class="d-flex align-center justify-space-between ga-2 py-1 px-2 rounded"
          >
            <div class="text-body-2">
              <span class="text-caption font-weight-bold text-grey-darken-1 d-block">
                {{ field.label }}
              </span>
              <span class="font-weight-medium text-high-emphasis" :data-testid="`pub-${field.key}`">
                {{ field.value }}
              </span>
            </div>
            <UiCopyButton
              color="primary"
              :disabled="field.value === '-'"
              size="xs"
              :success-message="field.successMessage"
              :tooltip="`Copiar ${field.label}`"
              :value="field.value"
            />
          </div>
        </div>
      </UiCard>

      <!-- Lista de Itens da Nota de Empenho -->
      <div class="d-flex align-center justify-space-between mb-2">
        <span class="text-subtitle-2 font-weight-bold">Itens da Nota de Empenho</span>
        <UiChip color="secondary" size="xs" variant="soft">
          {{ publicationData.items.length }} item(ns)
        </UiChip>
      </div>

      <UiTable :headers="itemHeaders" :items="publicationData.items">
        <template #empty>
          <div class="text-center py-4 text-grey">
            Nenhum item vinculado a esta Nota de Empenho.
          </div>
        </template>

        <template #item-itemNumber="{ item }">
          <div class="d-inline-flex align-center ga-1">
            <span class="font-weight-bold">#{{ item.itemNumber }}</span>
            <UiCopyButton
              size="xs"
              success-message="Número do item copiado!"
              tooltip="Copiar número do item"
              :value="item.itemNumber"
            />
          </div>
        </template>

        <template #item-name="{ item }">
          <div class="d-inline-flex align-center ga-1">
            <span class="font-weight-medium">{{ item.name }}</span>
            <UiCopyButton
              size="xs"
              success-message="Nome do item copiado!"
              tooltip="Copiar nome do item"
              :value="item.name"
            />
          </div>
        </template>

        <template #item-catMat="{ item }">
          <div class="d-inline-flex align-center ga-1">
            <span>{{ item.catMat }}</span>
            <UiCopyButton
              :disabled="item.catMat === '-'"
              size="xs"
              success-message="CATMAT copiado!"
              tooltip="Copiar CATMAT"
              :value="item.catMat"
            />
          </div>
        </template>

        <template #item-quantity="{ item }">
          <div class="d-inline-flex align-center justify-end ga-1">
            <span>{{ item.quantity }}</span>
            <UiCopyButton
              size="xs"
              success-message="Quantidade copiada!"
              tooltip="Copiar quantidade"
              :value="item.quantity"
            />
          </div>
        </template>

        <template #item-unitPriceFormatted="{ item }">
          <div class="d-inline-flex align-center justify-end ga-1">
            <span>{{ item.unitPriceFormatted }}</span>
            <UiCopyButton
              size="xs"
              success-message="Valor unitário homologado copiado!"
              tooltip="Copiar valor unitário homologado"
              :value="item.unitPriceFormatted"
            />
          </div>
        </template>

        <template #item-totalFormatted="{ item }">
          <div class="d-inline-flex align-center justify-end ga-1">
            <span class="font-weight-bold">{{ item.totalFormatted }}</span>
            <UiCopyButton
              size="xs"
              success-message="Total do item copiado!"
              tooltip="Copiar total do item"
              :value="item.totalFormatted"
            />
          </div>
        </template>
      </UiTable>

      <!-- Total da Nota de Empenho -->
      <UiCard class="pa-3 mt-4" elevation="0" variant="outline">
        <div class="d-flex align-center justify-space-between ga-2">
          <span class="text-subtitle-2 font-weight-bold">Total da Nota de Empenho</span>
          <div class="d-inline-flex align-center ga-2">
            <span class="text-h6 font-weight-bold text-success" data-testid="pub-total-amount">
              {{ publicationData.totalFormatted }}
            </span>
            <UiCopyButton
              color="primary"
              size="sm"
              success-message="Total da Nota de Empenho copiado!"
              tooltip="Copiar total da Nota de Empenho"
              :value="publicationData.totalFormatted"
            />
          </div>
        </div>
      </UiCard>

      <UiAlert
        v-if="canShowPublishStatusButton && !isAlreadyPublished && !hasBankOrder"
        class="mt-3"
        data-testid="alert-bank-order-required"
        type="warning"
        variant="soft"
      >
        Cadastre a Ordem Bancária (OB) para habilitar a alteração do status para
        <strong>Empenho Publicado</strong>.
      </UiAlert>

      <UiAlert v-if="statusUpdateError" class="mt-3" type="error" variant="soft">
        {{ statusUpdateError }}
      </UiAlert>
    </div>

    <template #actions>
      <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
        <UiButton
          color="secondary"
          :disabled="!publicationData.items.length"
          prepend-icon="copy"
          variant="soft"
          @click="handleCopyItems"
        >
          Copiar Itens
        </UiButton>

        <div class="d-flex align-center flex-wrap ga-2">
          <UiButton color="secondary" variant="ghost" @click="closeModal">Fechar</UiButton>
          <UiButton
            color="primary"
            :disabled="!commitment"
            prepend-icon="copy"
            variant="solid"
            @click="handleCopyAll"
          >
            Copiar Tudo
          </UiButton>
          <UiButton
            v-if="canShowPublishStatusButton"
            color="success"
            data-testid="btn-mark-commitment-published"
            :disabled="isAlreadyPublished || !hasBankOrder"
            :loading="isUpdatingStatus"
            prepend-icon="checkCircle"
            variant="solid"
            @click="handleMarkAsPublished"
          >
            {{ isAlreadyPublished ? 'Empenho Publicado' : 'Marcar como Empenho Publicado' }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiModal>
</template>
