<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { useToast } from '~/composables/useToast'
  import { useCommitments } from '~/composables/useCommitments'
  import { useDemandProducts, type DemandProductRow } from '~/composables/useDemandProducts'
  import {
    isValidCommitmentNumber,
    isValidIsoDate,
    normalizeSiafemNumber,
  } from '~/schemas/forms/commitment'
  import { getItemSubtotal, getItemDisputeResult } from '~/utils/bids'
  import { formatCurrency, formatCnpj, getTodayDateString } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'

  export interface NatureGroupItem {
    id: string
    name: string
    quantity: number
    unit: string
    unitPrice: number
    subtotal: number
    currentCommitment: string | null
  }

  export interface SupplierNatureGroup {
    natureId: string
    natureName: string
    totalAmount: number
    items: NatureGroupItem[]
    initialCommitment: string
  }

  const props = defineProps<{
    modelValue: boolean
    demandId: string
    supplier: {
      id: string
      company_name: string
      cnpj?: string | null
    } | null
    items: DemandProductRow[]
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', val: boolean): void
    (e: 'saved'): void
  }>()

  const toast = useToast()
  const { batchUpdateCommitmentsByNature } = useDemandProducts()
  const { fetchCommitmentIssueDates } = useCommitments()

  const isSaving = ref(false)
  const serverError = ref('')
  const commitmentInputs = ref<Record<string, string>>({})
  const commitmentIssueDateInputs = ref<Record<string, string>>({})

  const natureGroups = computed<SupplierNatureGroup[]>(() => {
    if (!props.supplier || !props.items) return []

    const suppId = props.supplier.id
    const groupsMap = new Map<
      string,
      {
        natureId: string
        natureName: string
        totalAmount: number
        items: NatureGroupItem[]
        initialCommitment: string
      }
    >()

    for (const item of props.items) {
      const dispute = getItemDisputeResult(item)

      if (
        dispute.outcome === 'winner' &&
        dispute.winningBid &&
        dispute.winningBid.supplier_id === suppId
      ) {
        const winningBid = dispute.winningBid
        const prod = Array.isArray(item.product) ? item.product[0] : item.product
        const natureId = prod?.expense_nature_id || 'none'
        const natureName =
          prod?.expense_natures?.name ||
          (natureId === 'none' ? 'Sem Natureza Vinculada' : `Natureza ${natureId}`)

        const subtotal = dispute.totalFinal ?? getItemSubtotal(winningBid.amount, item.quantity)
        const commitment = item.commitment_number
          ? normalizeSiafemNumber(item.commitment_number)
          : null

        if (!groupsMap.has(natureId)) {
          groupsMap.set(natureId, {
            natureId,
            natureName,
            totalAmount: 0,
            items: [],
            initialCommitment: commitment || '',
          })
        }

        const group = groupsMap.get(natureId)!
        group.totalAmount = Number((group.totalAmount + subtotal).toFixed(2))
        if (!group.initialCommitment && commitment) {
          group.initialCommitment = commitment
        }

        group.items.push({
          id: item.id,
          name: item.product_name_snapshot || prod?.name || 'Item da demanda',
          quantity: item.quantity,
          unit: item.unit_name_snapshot || item.measurement_units?.name || 'Un.',
          unitPrice: winningBid.amount,
          subtotal,
          currentCommitment: commitment,
        })
      }
    }

    return Array.from(groupsMap.values()).sort((a, b) => a.natureName.localeCompare(b.natureName))
  })

  watch(
    () => props.modelValue,
    async (isOpen) => {
      if (isOpen) {
        serverError.value = ''
        const today = getTodayDateString()
        const inputs: Record<string, string> = {}
        const dateInputs: Record<string, string> = {}
        const existingNumbers: string[] = []

        for (const g of natureGroups.value) {
          inputs[g.natureId] = g.initialCommitment || ''
          dateInputs[g.natureId] = today
          if (g.initialCommitment && isValidCommitmentNumber(g.initialCommitment)) {
            existingNumbers.push(g.initialCommitment)
          }
        }
        commitmentInputs.value = inputs
        commitmentIssueDateInputs.value = dateInputs

        if (existingNumbers.length > 0 && typeof fetchCommitmentIssueDates === 'function') {
          try {
            const datesMap = await fetchCommitmentIssueDates(existingNumbers)
            const updatedDates = { ...commitmentIssueDateInputs.value }
            for (const g of natureGroups.value) {
              const normalized = g.initialCommitment
                ? normalizeSiafemNumber(g.initialCommitment)
                : ''
              if (normalized && datesMap[normalized]) {
                updatedDates[g.natureId] = datesMap[normalized]
              }
            }
            commitmentIssueDateInputs.value = updatedDates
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

  const validateInputs = (): boolean => {
    serverError.value = ''

    const seen = new Map<string, string>()
    for (const group of natureGroups.value) {
      const val = normalizeSiafemNumber(commitmentInputs.value[group.natureId] || '')
      if (val) {
        if (!isValidCommitmentNumber(val)) {
          serverError.value = `O número de empenho "${val}" na natureza "${group.natureName}" é inválido. Utilize o padrão SIAFEM: 2026NE00000.`
          return false
        }
        const issueDate = (commitmentIssueDateInputs.value[group.natureId] || '').trim()
        if (!issueDate || !isValidIsoDate(issueDate)) {
          serverError.value = `Informe uma data de emissão válida para o empenho "${val}" na natureza "${group.natureName}".`
          return false
        }
        if (seen.has(val)) {
          serverError.value = `O número de empenho "${val}" foi informado para mais de uma natureza de despesa diferente. Cada natureza deve possuir uma nota de empenho exclusiva.`
          return false
        }
        seen.set(val, group.natureId)
      }
    }

    return true
  }

  const onSave = async () => {
    if (!props.supplier) return
    if (!validateInputs()) return

    isSaving.value = true
    serverError.value = ''

    try {
      const updates = natureGroups.value.map((g) => {
        const commitmentNumber =
          normalizeSiafemNumber(commitmentInputs.value[g.natureId] || '') || null
        const issueDate = commitmentNumber
          ? (commitmentIssueDateInputs.value[g.natureId] || '').trim() || getTodayDateString()
          : null
        return {
          expenseNatureId: g.natureId,
          commitmentNumber,
          issueDate,
        }
      })

      await batchUpdateCommitmentsByNature({
        demandId: props.demandId,
        supplierId: props.supplier.id,
        updates,
      })

      toast.success('Notas de empenho atualizadas com sucesso!')
      emit('saved')
      closeModal()
    } catch (err: unknown) {
      serverError.value = err instanceof Error ? err.message : 'Erro ao atualizar notas de empenho.'
      toast.error(serverError.value)
    } finally {
      isSaving.value = false
    }
  }
</script>

<template>
  <UiModal
    max-width="680px"
    :model-value="modelValue"
    title="Gerenciar Notas de Empenho do Fornecedor"
    transparent-header
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="supplier" class="mb-3">
      <div class="text-subtitle-1 font-weight-bold">
        {{ supplier.company_name }}
      </div>
      <div v-if="supplier.cnpj" class="text-caption text-grey">
        CNPJ: {{ formatCnpj(supplier.cnpj) }}
      </div>
    </div>

    <UiAlert class="mb-4" size="xs" type="info" variant="soft">
      Os itens arrematados por este fornecedor estão agrupados por
      <strong>Natureza de Despesa</strong>. Cada Nota de Empenho deve seguir o padrão SIAFEM
      <strong>2026NE00000</strong> e terá sua própria página de execução financeira (NL, PD e OB).
    </UiAlert>

    <UiAlert v-if="serverError" class="mb-4" size="sm" type="error" variant="soft">
      {{ serverError }}
    </UiAlert>

    <div v-if="natureGroups.length === 0" class="text-center py-6 text-grey text-body-2">
      Nenhum item vencido encontrado para este fornecedor nesta demanda.
    </div>

    <div v-else class="d-flex flex-column ga-4">
      <UiCard v-for="group in natureGroups" :key="group.natureId" class="pa-3" variant="outline">
        <div class="d-flex align-center justify-space-between mb-2">
          <div class="d-flex align-center flex-wrap gap-2">
            <span class="font-weight-bold text-body-2 text-primary">
              {{ group.natureName }}
            </span>
            <UiChip color="default" size="xs">
              {{ group.items.length }} {{ group.items.length === 1 ? 'item' : 'itens' }}
            </UiChip>
            <UiButton
              v-if="group.initialCommitment && isValidCommitmentNumber(group.initialCommitment)"
              color="indigo"
              prepend-icon="externalLink"
              size="xs"
              :to="APP_ROUTES.commitments.detail(group.initialCommitment)"
              variant="tonal"
            >
              Página da NE {{ group.initialCommitment }}
            </UiButton>
          </div>
          <span class="font-weight-bold text-success text-body-2">
            Total: {{ formatCurrency(group.totalAmount) }}
          </span>
        </div>

        <!-- Lista compacta dos itens pertencentes à natureza -->
        <div class="bg-surface-variant pa-2 rounded mb-3">
          <div
            v-for="it in group.items"
            :key="it.id"
            class="d-flex align-center justify-space-between text-caption py-1 border-bottom"
          >
            <div class="text-truncate mr-2" style="max-width: 380px">
              <span class="font-weight-medium">{{ it.name }}</span>
              <span class="text-grey ml-1">({{ it.quantity }} {{ it.unit }})</span>
            </div>
            <div class="text-no-wrap font-weight-medium">
              {{ formatCurrency(it.subtotal) }}
            </div>
          </div>
        </div>

        <!-- Campos para a Nota de Empenho e Data de Emissão do lote -->
        <UiRow>
          <UiCol cols="12" sm="7">
            <UiInput
              v-model="commitmentInputs[group.natureId]"
              hint="Padrão SIAFEM obrigatório: 2026NE00000"
              label="Número da Nota de Empenho *"
              persistent-hint
              placeholder="Ex: 2026NE00000"
            />
          </UiCol>
          <UiCol cols="12" sm="5">
            <UiInput
              v-model="commitmentIssueDateInputs[group.natureId]"
              label="Data de Emissão *"
              type="date"
            />
          </UiCol>
        </UiRow>
      </UiCard>
    </div>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="closeModal"> Cancelar </UiButton>
      <UiButton
        color="primary"
        :disabled="natureGroups.length === 0"
        :loading="isSaving"
        @click="onSave"
      >
        Salvar Empenhos
      </UiButton>
    </template>
  </UiModal>
</template>

<style scoped>
  .border-bottom:not(:last-child) {
    border-bottom: 1px dashed rgba(var(--v-border-color), 0.2);
  }
</style>
