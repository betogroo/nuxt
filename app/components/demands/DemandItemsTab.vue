<script setup lang="ts">
  import type { DemandRow } from '~/composables/useDemands'
  import type { DemandProductRow } from '~/composables/useDemandProducts'
  import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'
  import {
    DEMAND_ITEM_EXECUTION_STATUS_COLORS,
    DEMAND_ITEM_EXECUTION_STATUS_ICONS,
    DEMAND_ITEM_EXECUTION_STATUS_LABELS,
  } from '~/constants/demand-item-status'
  import { formatCurrency, formatUnitPrice } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'

  export interface DemandItemsDisputeSummary {
    winnersCount: number
    failedCount: number
    desertedCount: number
    total: number
  }

  export interface WinningSupplierFilterOption {
    title: string
    value: string | null
  }

  export interface DemandTableHeader {
    text: string
    value: string
    align?: 'left' | 'center' | 'right'
    width?: number | string
    sortable?: boolean
  }

  defineProps<{
    demand: DemandRow | null
    demandId: string
    items: DemandProductRow[]
    filteredDemandItems: DemandProductRow[]
    demandProductHeaders: DemandTableHeader[]
    itemsPending: boolean
    itemsError: Error | string | null | undefined
    disputeSummary: DemandItemsDisputeSummary
    isExecutionPhase: boolean
    canWorkOnDemand: boolean
    isReordering: boolean
    winningSuppliersSummary: WinningSupplierSummaryItem[]
    selectedWinningSupplierId: string | null
    winningSupplierFilterOptions: WinningSupplierFilterOption[]
    eligibleExecutionItems: DemandProductRow[]
    selectedItemIds: string[]
    isAllPageSelected: boolean
    isSomePageSelected: boolean
    isRowSelected: (id: string) => boolean
    getItemOriginalIndex: (itemId: string) => number
    getBecProductUrl: (catBec: string | number) => string
  }>()

  const emit = defineEmits<{
    (e: 'update:selectedWinningSupplierId', value: string | null): void
    (
      e:
        | 'open-batch-execution'
        | 'open-tables-hub'
        | 'open-add-modal'
        | 'refresh-items'
        | 'clear-selection'
        | 'toggle-select-all',
    ): void
    (e: 'toggle-select-row', itemId: string): void
    (e: 'move-item-up' | 'move-item-down', index: number): void
    (e: 'open-execution-status' | 'open-edit-item', item: DemandProductRow): void
    (e: 'remove-item', payload: { id: string; name: string }): void
  }>()
</script>

<template>
  <div data-testid="demand-items-tab">
    <!-- Lista de Produtos da Demanda -->
    <UiCard class="mb-4" variant="outline">
      <template #header>
        <div class="d-flex flex-wrap align-center w-100 ga-2">
          <span>Produtos na Demanda</span>
          <div
            v-if="demand?.status !== 'planning' && demand?.status !== 'quotation'"
            class="d-flex ga-1 align-center flex-wrap"
          >
            <UiChip v-if="disputeSummary.winnersCount > 0" color="success" size="xs" variant="soft">
              {{ disputeSummary.winnersCount }} com vencedor
            </UiChip>
            <UiChip v-if="disputeSummary.failedCount > 0" color="error" size="xs" variant="soft">
              {{ disputeSummary.failedCount }} fracassado(s)
            </UiChip>
            <UiChip
              v-if="disputeSummary.desertedCount > 0"
              color="warning"
              size="xs"
              variant="soft"
            >
              {{ disputeSummary.desertedCount }} deserto(s)
            </UiChip>
          </div>
          <div class="ml-auto d-flex align-center flex-wrap ga-2">
            <UiButton
              v-if="isExecutionPhase && canWorkOnDemand"
              color="primary"
              :disabled="selectedItemIds.length === 0"
              prepend-icon="edit"
              size="sm"
              variant="soft"
              @click="emit('open-batch-execution')"
            >
              Alterar Status em Lote
              <span v-if="selectedItemIds.length > 0" class="ml-1 font-weight-bold">
                ({{ selectedItemIds.length }})
              </span>
            </UiButton>
            <UiButton
              color="teal"
              data-testid="btn-open-tables-hub-items"
              prepend-icon="table"
              size="sm"
              variant="soft"
              @click="emit('open-tables-hub')"
            >
              Tabelas & Modelos
            </UiButton>
            <UiButton
              v-if="demand?.status === 'quotation' && canWorkOnDemand"
              color="primary"
              prepend-icon="add"
              size="sm"
              @click="emit('open-add-modal')"
            >
              Adicionar Produto
            </UiButton>
          </div>
        </div>
      </template>

      <!-- Alerta de erro de carregamento -->
      <UiAlert v-if="itemsError" class="mb-4" size="sm" type="error" variant="soft">
        <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
          <span
            >Erro ao carregar itens da demanda:
            {{ itemsError instanceof Error ? itemsError.message : itemsError }}</span
          >
          <UiButton color="error" size="xs" variant="outline" @click="emit('refresh-items')">
            Tentar novamente
          </UiButton>
        </div>
      </UiAlert>

      <!-- Alerta de bloqueio -->
      <UiAlert
        v-if="demand?.status !== 'quotation'"
        class="mb-4"
        size="sm"
        type="info"
        variant="soft"
      >
        A inserção ou alteração de itens só é permitida na fase de Cotação.
      </UiAlert>

      <!-- Barra de Ações em Lote de Execução -->
      <UiAlert v-if="selectedItemIds.length > 0" class="mb-4" color="primary" variant="soft">
        <div class="d-flex align-center justify-space-between flex-wrap ga-2 w-100">
          <div class="d-flex align-center ga-2">
            <UiIcon name="checkCircle" size="sm" />
            <span class="font-weight-medium">
              {{ selectedItemIds.length }} item(ns) selecionado(s) para execução
            </span>
          </div>
          <div class="d-flex align-center ga-2">
            <UiButton color="secondary" size="xs" variant="ghost" @click="emit('clear-selection')">
              Limpar Seleção
            </UiButton>
            <UiButton
              color="primary"
              prepend-icon="edit"
              size="xs"
              @click="emit('open-batch-execution')"
            >
              Alterar Status em Lote ({{ selectedItemIds.length }})
            </UiButton>
          </div>
        </div>
      </UiAlert>

      <!-- Filtro por Fornecedor Vencedor -->
      <div
        v-if="winningSuppliersSummary.length > 0"
        class="px-4 pt-1 pb-3 d-flex flex-wrap align-center justify-space-between ga-3"
      >
        <div style="min-width: 280px; max-width: 440px; width: 100%">
          <UiSelect
            clearable
            hide-details
            item-title="title"
            item-value="value"
            :items="winningSupplierFilterOptions"
            label="Filtrar por Fornecedor Vencedor"
            :model-value="selectedWinningSupplierId"
            placeholder="Todos os vencedores"
            prepend-inner-icon="filter"
            size="sm"
            variant="outline"
            @update:model-value="
              emit('update:selectedWinningSupplierId', ($event as string) || null)
            "
          />
        </div>
        <div v-if="selectedWinningSupplierId" class="d-flex align-center ga-2">
          <UiChip color="primary" size="sm" variant="soft">
            Exibindo {{ filteredDemandItems.length }} de {{ items?.length || 0 }} itens
          </UiChip>
          <UiButton
            color="secondary"
            size="xs"
            variant="ghost"
            @click="emit('update:selectedWinningSupplierId', null)"
          >
            Limpar filtro
          </UiButton>
        </div>
      </div>

      <div class="overflow-x-auto">
        <UiTable :headers="demandProductHeaders" :items="filteredDemandItems">
          <template #empty>
            <div v-if="selectedWinningSupplierId" class="text-center py-6 text-grey">
              Nenhum item encontrado para o fornecedor vencedor selecionado.
            </div>
            <div v-else>Nenhum produto adicionado a esta demanda ainda.</div>
          </template>

          <!-- Checkbox de Seleção em Lote -->
          <template #header-select>
            <div class="d-flex justify-center">
              <UiCheckbox
                :disabled="eligibleExecutionItems.length === 0"
                hide-details
                :indeterminate="isSomePageSelected"
                :model-value="isAllPageSelected"
                size="sm"
                @update:model-value="emit('toggle-select-all')"
              />
            </div>
          </template>

          <template #item-select="{ item }">
            <div class="d-flex justify-center" @click.stop>
              <UiCheckbox
                v-if="getItemDisputeResult(item).outcome === 'winner'"
                hide-details
                :model-value="isRowSelected(item.id)"
                size="sm"
                @update:model-value="emit('toggle-select-row', item.id)"
              />
              <span v-else class="text-caption text-grey">-</span>
            </div>
          </template>

          <!-- Ordem -->
          <template #item-order="{ item, index }">
            <div class="d-flex align-center justify-center ga-1">
              <span class="text-caption font-weight-bold text-medium-emphasis">
                {{ getItemOriginalIndex(item.id) || index + 1 }}
              </span>
              <div
                v-if="demand?.status === 'quotation' && canWorkOnDemand"
                class="d-flex align-center ga-1 ml-1"
              >
                <UiActionButton
                  action="moveUp"
                  :disabled="index === 0 || isReordering"
                  size="xs"
                  tooltip="Mover para cima"
                  @click="emit('move-item-up', index)"
                />
                <UiActionButton
                  action="moveDown"
                  :disabled="index === (items?.length || 0) - 1 || isReordering"
                  size="xs"
                  tooltip="Mover para baixo"
                  @click="emit('move-item-down', index)"
                />
              </div>
            </div>
          </template>

          <!-- Produto: Nome e link para cadastro -->
          <template #item-product="{ item }">
            <div class="d-flex align-center ga-2 py-1">
              <NuxtLink
                class="text-decoration-none text-primary font-weight-bold"
                :to="APP_ROUTES.demands.item(demandId, item.id)"
              >
                {{ item.product_name_snapshot || item.product?.name || 'Produto desconhecido' }}
              </NuxtLink>
              <UiActionButton
                color="grey"
                icon="externalLink"
                size="xs"
                :to="APP_ROUTES.products.detail(item.product_id)"
                tooltip="Cadastro do Produto"
              />
              <UiChip
                v-if="
                  (demand?.status === 'planning' || demand?.status === 'quotation') &&
                  (item.bid_interval == null || !item.bid_interval_type)
                "
                class="flex-shrink-0"
                color="warning"
                size="xs"
                variant="soft"
              >
                Intervalo pendente
              </UiChip>
            </div>
          </template>

          <!-- BEC -->
          <template #item-cat_bec="{ item }">
            <UiChip
              v-if="item.product?.cat_bec"
              append-icon="externalLink"
              class="flex-shrink-0"
              color="secondary"
              :href="getBecProductUrl(item.product.cat_bec)"
              rel="noopener noreferrer"
              size="xs"
              target="_blank"
              title="Abrir no catálogo BEC"
              variant="soft"
            >
              {{ item.product.cat_bec }}
            </UiChip>
            <span v-else class="text-caption text-medium-emphasis">-</span>
          </template>

          <!-- Unidade e Apresentação (Alias) em linha -->
          <template #item-units="{ item }">
            <div class="d-flex align-center flex-nowrap ga-1">
              <UiChip
                v-if="item.unit_name_snapshot || item.measurement_units?.name"
                class="flex-shrink-0"
                color="secondary"
                size="xs"
                variant="solid"
              >
                {{ item.unit_name_snapshot || item.measurement_units?.name }}
              </UiChip>
              <UiChip
                v-if="item.alias_name_snapshot || item.measurement_unit_aliases?.name"
                class="flex-shrink-0"
                color="info"
                size="xs"
                variant="soft"
              >
                {{
                  item.alias_code_snapshot || item.measurement_unit_aliases?.code
                    ? `${item.alias_code_snapshot || item.measurement_unit_aliases?.code} - `
                    : ''
                }}{{ item.alias_name_snapshot || item.measurement_unit_aliases?.name }}
              </UiChip>
              <span
                v-if="
                  !item.unit_name_snapshot &&
                  !item.measurement_units?.name &&
                  !item.alias_name_snapshot &&
                  !item.measurement_unit_aliases?.name
                "
                class="text-caption text-medium-emphasis"
              >
                -
              </span>
            </div>
          </template>

          <!-- Quantidade -->
          <template #item-quantity="{ item }">
            <span class="font-weight-medium">{{ item.quantity }}</span>
          </template>

          <!-- Referência: Total em destaque + Unitário abaixo -->
          <template #item-reference_values="{ item }">
            <div class="d-flex flex-column text-right" style="line-height: 1.25">
              <span class="font-weight-bold text-high-emphasis">
                {{
                  formatCurrency(
                    item.reference_price != null && item.quantity != null
                      ? Number(item.reference_price) * Number(item.quantity)
                      : null,
                  )
                }}
              </span>
              <span class="text-caption text-medium-emphasis">
                {{ formatReferencePrice(item.reference_price) }} / un
              </span>
            </div>
          </template>

          <!-- Disputa / Vencedor: Fornecedor, Situação e Valores condensados -->
          <template #item-dispute_result="{ item }">
            <div class="d-flex flex-column text-right" style="line-height: 1.25">
              <template v-if="getItemDisputeResult(item).outcome === 'winner'">
                <div class="d-flex align-center justify-end ga-1 mb-1">
                  <NuxtLink
                    v-if="getItemDisputeResult(item).winningBid?.suppliers"
                    class="text-decoration-none text-primary font-weight-bold text-truncate"
                    style="max-width: 140px"
                    :title="getItemDisputeResult(item).winnerSupplierName"
                    :to="
                      APP_ROUTES.demands.supplier(
                        demandId,
                        getItemDisputeResult(item).winningBid?.supplier_id || '',
                      )
                    "
                  >
                    {{ getItemDisputeResult(item).winnerSupplierName }}
                  </NuxtLink>
                  <span
                    v-else
                    class="text-truncate font-weight-medium text-high-emphasis"
                    style="max-width: 140px"
                    :title="getItemDisputeResult(item).winnerSupplierName"
                  >
                    {{ getItemDisputeResult(item).winnerSupplierName }}
                  </span>
                  <UiChip color="success" label size="xs" variant="soft">Venceu</UiChip>
                </div>
                <div class="text-success font-weight-bold">
                  {{ formatCurrency(getItemDisputeResult(item).totalFinal) }}
                </div>
                <div class="text-caption text-medium-emphasis">
                  Lance: {{ formatUnitPrice(getItemDisputeResult(item).winningAmount) }}
                </div>
              </template>

              <template v-else-if="getItemDisputeResult(item).outcome === 'failed'">
                <div>
                  <UiChip color="error" label size="xs" variant="flat">
                    <UiIcon name="close" size="12" start />
                    Fracassado
                  </UiChip>
                </div>
                <span class="text-caption text-medium-emphasis mt-1">Sem vencedor</span>
              </template>

              <template v-else-if="getItemDisputeResult(item).outcome === 'deserted'">
                <div>
                  <UiChip color="warning" label size="xs" variant="flat">
                    <UiIcon name="alert" size="12" start />
                    Deserto
                  </UiChip>
                </div>
                <span class="text-caption text-medium-emphasis mt-1">Sem lances</span>
              </template>
            </div>
          </template>

          <!-- Execução do Item (Pós-Homologação) -->
          <template #item-execution_status="{ item }">
            <template
              v-if="
                getItemDisputeResult(item).outcome === 'winner' ||
                item.execution_status === 'cancelled'
              "
            >
              <div class="d-flex flex-column align-center ga-1">
                <UiChip
                  :color="
                    DEMAND_ITEM_EXECUTION_STATUS_COLORS[item.execution_status || 'homologated']
                  "
                  size="xs"
                  style="cursor: pointer"
                  variant="flat"
                  @click="emit('open-execution-status', item)"
                >
                  <UiIcon
                    :name="
                      DEMAND_ITEM_EXECUTION_STATUS_ICONS[item.execution_status || 'homologated']
                    "
                    size="12"
                    start
                  />
                  {{ DEMAND_ITEM_EXECUTION_STATUS_LABELS[item.execution_status || 'homologated'] }}
                </UiChip>
                <NuxtLink
                  v-if="item.commitment_number"
                  class="text-decoration-none"
                  :to="APP_ROUTES.commitments.detail(item.commitment_number)"
                >
                  <UiChip
                    class="font-weight-medium font-monospace cursor-pointer"
                    color="purple"
                    size="xs"
                    title="Abrir página da Nota de Empenho"
                    variant="outlined"
                  >
                    <UiIcon name="document" size="10" start />
                    {{ item.commitment_number }}
                  </UiChip>
                </NuxtLink>
                <div
                  v-if="item.execution_status === 'error' && item.execution_error_details"
                  class="text-caption text-error text-truncate"
                  style="max-width: 150px"
                  :title="item.execution_error_details"
                >
                  {{ item.execution_error_details }}
                </div>
              </div>
            </template>
            <span v-else class="text-caption text-medium-emphasis">-</span>
          </template>

          <!-- Ações -->
          <template #item-actions="{ item }">
            <div class="d-flex flex-nowrap align-center justify-end gap-1">
              <UiActionButton
                action="edit"
                tooltip="Editar Item"
                @click="emit('open-edit-item', item)"
              />
              <UiActionButton
                action="delete"
                tooltip="Remover item"
                @click="emit('remove-item', { id: item.id, name: item.product?.name || '' })"
              />
            </div>
          </template>
        </UiTable>
      </div>
      <div v-if="itemsPending" class="text-center py-4">
        <UiProgressCircular color="primary" indeterminate></UiProgressCircular>
      </div>
    </UiCard>
  </div>
</template>
