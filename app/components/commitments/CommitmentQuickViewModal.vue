<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import {
    isOrdinaryLiquidationNote,
    useCommitments,
    type CommitmentItemWithTotals,
    type CommitmentListItem,
  } from '~/composables/useCommitments'
  import {
    formatDemandItemExecutionStatus,
    getDemandItemExecutionStatusColor,
    getDemandItemExecutionStatusIcon,
  } from '~/constants/demand-item-status'
  import { formatCnpj, formatCurrency, formatDate, formatUnitPrice } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'

  const props = defineProps<{
    modelValue: boolean
    commitment: CommitmentListItem | null
    itemsCache?: Record<string, CommitmentItemWithTotals[]>
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (
      e: 'items-loaded',
      payload: { commitmentNumber: string; items: CommitmentItemWithTotals[] },
    ): void
  }>()

  const { fetchCommitmentItems } = useCommitments()

  const items = ref<CommitmentItemWithTotals[]>([])
  const isLoadingItems = ref(false)
  const itemsError = ref('')

  const supplierDisplayName = computed(() => {
    if (!props.commitment) return ''
    return (
      props.commitment.supplier_name_snapshot?.trim() ||
      props.commitment.suppliers?.company_name ||
      'Fornecedor não vinculado'
    )
  })

  const liquidations = computed(() => {
    const list = props.commitment?.demand_commitment_liquidations || []
    return list
      .slice()
      .sort((a, b) =>
        a.liquidation_number.localeCompare(b.liquidation_number, undefined, { numeric: true }),
      )
  })

  const ordinaryLiquidationsCount = computed(
    () => liquidations.value.filter(isOrdinaryLiquidationNote).length,
  )

  const totalAmount = computed(() => {
    if (items.value.length > 0) {
      return items.value.reduce((acc, item) => acc + Number(item.total_item_value || 0), 0)
    }
    return props.commitment?.total_amount ?? 0
  })

  const itemsTableHeaders = [
    { text: 'Item', value: 'item_number', width: 64 },
    { text: 'Produto / Especificação', value: 'product' },
    { text: 'Un.', value: 'unit', width: 80 },
    { text: 'Qtd.', value: 'quantity', align: 'right' as const, width: 80 },
    { text: 'Valor Unit.', value: 'unit_price', align: 'right' as const, width: 120 },
    { text: 'Subtotal', value: 'subtotal', align: 'right' as const, width: 120 },
  ]

  const loadItems = async (forceReload = false) => {
    const target = props.commitment
    if (!target) {
      items.value = []
      itemsError.value = ''
      return
    }

    const key = target.commitment_number
    const cached = !forceReload ? props.itemsCache?.[key] : undefined
    if (cached) {
      items.value = cached
      itemsError.value = ''
      return
    }

    isLoadingItems.value = true
    itemsError.value = ''
    try {
      const res = await fetchCommitmentItems(target)
      if (props.commitment?.commitment_number !== key) return
      items.value = res.items
      emit('items-loaded', { commitmentNumber: key, items: res.items })
    } catch (err: unknown) {
      if (props.commitment?.commitment_number !== key) return
      itemsError.value =
        err instanceof Error ? err.message : 'Não foi possível carregar os itens vinculados à NE.'
      items.value = []
    } finally {
      if (props.commitment?.commitment_number === key) {
        isLoadingItems.value = false
      }
    }
  }

  watch(
    () => [props.modelValue, props.commitment?.commitment_number] as const,
    ([isOpen]) => {
      if (isOpen && props.commitment) {
        loadItems()
      }
    },
    { immediate: true },
  )

  const closeModal = () => {
    emit('update:modelValue', false)
  }
</script>

<template>
  <UiModal
    max-width="880px"
    :model-value="modelValue"
    title="Visualização Rápida da Nota de Empenho"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template v-if="commitment">
      <!-- Cabeçalho Resumido -->
      <div class="d-flex flex-wrap justify-space-between align-start ga-3 mb-4">
        <div>
          <div class="d-flex align-center flex-wrap ga-2">
            <span class="text-h5 font-weight-bold text-primary">
              {{ commitment.commitment_number }}
            </span>
            <UiCopyButton
              color="primary"
              size="xs"
              success-message="Número da NE copiado!"
              tooltip="Copiar número da Nota de Empenho"
              :value="commitment.commitment_number"
            />
            <UiChip
              :color="getDemandItemExecutionStatusColor(commitment.status)"
              :prepend-icon="getDemandItemExecutionStatusIcon(commitment.status)"
              size="sm"
              variant="soft"
            >
              {{ formatDemandItemExecutionStatus(commitment.status) }}
            </UiChip>
          </div>

          <div v-if="commitment.issue_date" class="text-caption text-grey mt-1">
            Emitida em {{ formatDate(commitment.issue_date) }}
          </div>
        </div>

        <div class="text-right">
          <div class="text-caption text-uppercase font-weight-bold text-grey">
            Valor Total ({{ items.length || commitment.items_count }} item(ns))
          </div>
          <div
            class="text-h5 font-weight-bold"
            :class="
              commitment.status === 'cancelled'
                ? 'text-decoration-line-through text-error'
                : 'text-success'
            "
          >
            {{ formatCurrency(totalAmount) }}
          </div>
          <div v-if="commitment.status === 'cancelled'" class="text-caption text-error">
            Empenho cancelado / estornado
          </div>
        </div>
      </div>

      <!-- Alertas de Erro ou Cancelamento -->
      <UiAlert
        v-if="commitment.status === 'error'"
        class="mb-4"
        icon="alertCircle"
        size="sm"
        type="error"
        variant="soft"
      >
        <div class="font-weight-bold">Pendência / Erro na Execução</div>
        <div class="text-body-2">{{ commitment.error_details || 'Sem detalhes adicionais.' }}</div>
      </UiAlert>

      <UiAlert
        v-if="commitment.status === 'cancelled'"
        class="mb-4"
        icon="closeCircle"
        size="sm"
        type="error"
        variant="tonal"
      >
        <div class="font-weight-bold">
          {{
            commitment.cancels_commitment_number
              ? `NE de Cancelamento (anula ${commitment.cancels_commitment_number})`
              : commitment.cancellation_commitment_number
                ? `Cancelada pela NE ${commitment.cancellation_commitment_number}`
                : 'Nota de Empenho Cancelada'
          }}
        </div>
        <div v-if="commitment.observation" class="text-caption mt-1">
          <strong>Motivo:</strong> {{ commitment.observation }}
        </div>
      </UiAlert>

      <!-- Dados Principais -->
      <UiCard class="pa-3 mb-4" elevation="0" variant="outline">
        <UiRow density="compact">
          <UiCol cols="12" md="6">
            <div class="text-caption text-grey font-weight-bold text-uppercase">Demanda</div>
            <div v-if="commitment.demands" class="text-body-2 font-weight-medium">
              <NuxtLink
                class="text-decoration-none text-primary"
                :to="APP_ROUTES.demands.detail(commitment.demand_id)"
                @click="closeModal"
              >
                {{ commitment.demands.name }}
              </NuxtLink>
              <div
                v-if="
                  commitment.demands.internal_process_number || commitment.demands.process_number
                "
                class="text-caption text-grey"
              >
                <span v-if="commitment.demands.internal_process_number">
                  Proc. Interno: {{ commitment.demands.internal_process_number }}
                </span>
                <span
                  v-if="
                    commitment.demands.internal_process_number && commitment.demands.process_number
                  "
                >
                  •
                </span>
                <span v-if="commitment.demands.process_number">
                  Processo: {{ commitment.demands.process_number }}
                </span>
              </div>
            </div>
            <div v-else class="text-body-2 text-grey">—</div>
          </UiCol>

          <UiCol cols="12" md="6">
            <div class="text-caption text-grey font-weight-bold text-uppercase">Fornecedor</div>
            <div class="d-flex align-center flex-wrap ga-1 text-body-2 font-weight-medium">
              <span>{{ supplierDisplayName }}</span>
              <UiChip
                v-if="commitment.suppliers?.is_simples_optant"
                color="info"
                size="xs"
                variant="soft"
              >
                Simples Nacional
              </UiChip>
            </div>
            <div v-if="commitment.suppliers?.cnpj" class="text-caption text-grey">
              CNPJ: {{ formatCnpj(commitment.suppliers.cnpj) }}
            </div>
            <div v-if="commitment.expense_natures" class="text-caption text-indigo mt-1">
              <strong>Natureza:</strong> {{ commitment.expense_natures.name }}
            </div>
          </UiCol>

          <UiCol v-if="commitment.observation && commitment.status !== 'cancelled'" cols="12">
            <div class="text-caption text-grey font-weight-bold text-uppercase mt-2">
              Observação
            </div>
            <div class="text-body-2">{{ commitment.observation }}</div>
          </UiCol>
        </UiRow>
      </UiCard>

      <!-- Documentos Financeiros (NL, PD e OB) -->
      <div v-if="commitment.status !== 'cancelled'" class="mb-4">
        <div class="text-subtitle-2 font-weight-bold mb-2">Execução Financeira (NL / PD / OB)</div>
        <UiRow density="compact">
          <!-- NLs -->
          <UiCol cols="12" md="4">
            <UiCard class="pa-3 h-100" elevation="0" variant="outline">
              <div class="d-flex align-center justify-space-between mb-2">
                <span class="text-caption font-weight-bold text-uppercase text-grey">
                  Liquidações (NL)
                </span>
                <UiChip
                  :color="ordinaryLiquidationsCount >= 2 ? 'success' : 'default'"
                  size="xs"
                  variant="soft"
                >
                  {{ ordinaryLiquidationsCount }}/2+
                </UiChip>
              </div>
              <div v-if="liquidations.length > 0" class="d-flex flex-column ga-1">
                <div
                  v-for="nl in liquidations"
                  :key="nl.id"
                  class="d-flex align-center justify-space-between flex-wrap ga-1 text-caption"
                >
                  <div class="d-flex align-center ga-1">
                    <span class="font-weight-medium">{{ nl.liquidation_number }}</span>
                    <UiChip v-if="nl.is_ir_retention" color="warning" size="xs" variant="soft">
                      IR
                    </UiChip>
                  </div>
                  <span class="text-grey">{{ formatDate(nl.issue_date) }}</span>
                </div>
              </div>
              <div v-else class="text-caption text-grey">Nenhuma NL registrada.</div>
            </UiCard>
          </UiCol>

          <!-- PD -->
          <UiCol cols="12" md="4">
            <UiCard class="pa-3 h-100" elevation="0" variant="outline">
              <div class="text-caption font-weight-bold text-uppercase text-grey mb-2">
                Programa de Desembolso (PD)
              </div>
              <template v-if="commitment.disbursement_program_number">
                <div class="d-flex align-center ga-1 text-body-2 font-weight-bold text-info">
                  <span>{{ commitment.disbursement_program_number }}</span>
                  <UiCopyButton
                    color="info"
                    size="xs"
                    success-message="Número da PD copiado!"
                    tooltip="Copiar PD"
                    :value="commitment.disbursement_program_number"
                  />
                </div>
                <div
                  v-if="commitment.disbursement_program_issued_at"
                  class="text-caption text-grey"
                >
                  Emissão: {{ formatDate(commitment.disbursement_program_issued_at) }}
                </div>
                <div
                  v-if="commitment.disbursement_program_paid_at"
                  class="text-caption text-success"
                >
                  Pago em: {{ formatDate(commitment.disbursement_program_paid_at) }}
                </div>
              </template>
              <div v-else class="text-caption text-grey">Pendente</div>
            </UiCard>
          </UiCol>

          <!-- OB -->
          <UiCol cols="12" md="4">
            <UiCard class="pa-3 h-100" elevation="0" variant="outline">
              <div class="text-caption font-weight-bold text-uppercase text-grey mb-2">
                Ordem Bancária (OB)
              </div>
              <template v-if="commitment.bank_order_number">
                <div class="d-flex align-center ga-1 text-body-2 font-weight-bold text-success">
                  <span>{{ commitment.bank_order_number }}</span>
                  <UiCopyButton
                    color="success"
                    size="xs"
                    success-message="Número da OB copiado!"
                    tooltip="Copiar OB"
                    :value="commitment.bank_order_number"
                  />
                </div>
                <div v-if="commitment.bank_order_issued_at" class="text-caption text-grey">
                  Emissão: {{ formatDate(commitment.bank_order_issued_at) }}
                </div>
                <div v-if="commitment.bank_order_paid_at" class="text-caption text-success">
                  Pago em: {{ formatDate(commitment.bank_order_paid_at) }}
                </div>
              </template>
              <div v-else class="text-caption text-grey">Pendente</div>
            </UiCard>
          </UiCol>
        </UiRow>
      </div>

      <!-- Itens Vinculados (carregamento leve sob demanda) -->
      <div>
        <div class="d-flex align-center justify-space-between mb-2">
          <span class="text-subtitle-2 font-weight-bold">
            Itens Vinculados ({{ items.length || commitment.items_count }})
          </span>
        </div>

        <UiAlert v-if="itemsError" class="mb-2" size="sm" type="error" variant="soft">
          <div class="d-flex align-center justify-space-between flex-wrap ga-2 w-100">
            <span>{{ itemsError }}</span>
            <UiButton color="error" size="xs" variant="outline" @click="loadItems(true)">
              Tentar novamente
            </UiButton>
          </div>
        </UiAlert>

        <div v-else-if="isLoadingItems" class="d-flex align-center justify-center py-6 ga-2">
          <UiProgressCircular color="primary" indeterminate size="24" />
          <span class="text-caption text-grey">Carregando itens da NE...</span>
        </div>

        <UiTable v-else :headers="itemsTableHeaders" :items="items" :loading="false">
          <template #empty>
            <div class="text-center py-4 text-caption text-grey">
              Nenhum item vinculado encontrado para esta Nota de Empenho.
            </div>
          </template>

          <template #item-item_number="{ item }">
            <span class="font-weight-medium">#{{ item.demand_item_number ?? '-' }}</span>
          </template>

          <template #item-product="{ item }">
            <div class="font-weight-medium text-body-2">
              {{ item.product_name_snapshot || item.product?.name || 'Item da demanda' }}
            </div>
          </template>

          <template #item-unit="{ item }">
            <span class="text-caption text-grey">
              {{ item.unit_name_snapshot || item.measurement_units?.name || 'Un.' }}
            </span>
          </template>

          <template #item-quantity="{ item }">
            <span class="text-body-2">{{ item.quantity }}</span>
          </template>

          <template #item-unit_price="{ item }">
            <span class="text-body-2">{{ formatUnitPrice(item.winning_unit_price) }}</span>
          </template>

          <template #item-subtotal="{ item }">
            <span class="font-weight-bold text-body-2">
              {{ formatCurrency(item.total_item_value) }}
            </span>
          </template>
        </UiTable>
      </div>
    </template>

    <template #actions>
      <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
        <UiButton
          v-if="commitment"
          color="primary"
          prepend-icon="externalLink"
          size="sm"
          :to="APP_ROUTES.commitments.detail(commitment.commitment_number)"
          variant="soft"
          @click="closeModal"
        >
          Página Completa da NE
        </UiButton>
        <UiButton color="secondary" variant="ghost" @click="closeModal"> Fechar </UiButton>
      </div>
    </template>
  </UiModal>
</template>
