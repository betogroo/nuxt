<script setup lang="ts">
  import type { DemandRow } from '~/composables/useDemands'
  import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'
  import {
    DEMAND_ITEM_EXECUTION_STATUS_COLORS,
    DEMAND_ITEM_EXECUTION_STATUS_ICONS,
    DEMAND_ITEM_EXECUTION_STATUS_LABELS,
  } from '~/constants/demand-item-status'
  import { getCnpjEstablishmentInfo } from '~/utils/cnpj'
  import { formatCnpj, formatCurrency } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'

  export interface DemandSavingsSummary {
    amount: number
    percentage: number
  }

  export interface DemandSameRootDivergence {
    root: string
    formattedRoot: string
    suppliers: WinningSupplierSummaryItem[]
  }

  defineProps<{
    demand: DemandRow | null
    demandId: string
    itemsPending: boolean
    canWorkOnDemand: boolean
    winningSuppliersSummary: WinningSupplierSummaryItem[]
    totalHomologatedAmount: number
    totalSavings: DemandSavingsSummary | null
    demandSameRootDivergences: DemandSameRootDivergence[]
    isLoadingCommitmentsReport: boolean
    isLoadingCommitmentExtracts: boolean
    isExportingFinancialDocs: boolean
    getRelatedEstablishments: (supplier: { id: string; cnpj: string }) => Array<{
      id: string
      company_name: string
      cnpj: string
    }>
  }>()

  const emit = defineEmits<{
    (e: 'open-commitments-report' | 'open-commitment-extracts' | 'export-financial-docs-csv'): void
    (
      e:
        | 'open-edit-supplier-snapshot'
        | 'open-replace-establishment'
        | 'open-commitments-batch'
        | 'open-convocation-email'
        | 'open-technical-capacity',
      supplier: WinningSupplierSummaryItem,
    ): void
  }>()
</script>

<template>
  <div data-testid="demand-suppliers-tab">
    <!-- Métricas rápidas quando houver vencedores -->
    <UiRow v-if="winningSuppliersSummary.length > 0" class="mb-4">
      <UiCol cols="12" sm="4">
        <UiCard class="pa-3 text-center" variant="outline">
          <div class="text-caption text-grey font-weight-medium">Fornecedores Vencedores</div>
          <div class="text-h6 font-weight-bold text-primary mt-1">
            {{ winningSuppliersSummary.length }}
          </div>
        </UiCard>
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiCard class="pa-3 text-center" variant="outline">
          <div class="text-caption text-grey font-weight-medium">Total Homologado</div>
          <div class="text-h6 font-weight-bold text-success mt-1">
            {{ formatCurrency(totalHomologatedAmount) }}
          </div>
        </UiCard>
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiCard class="pa-3 text-center" variant="outline">
          <div class="text-caption text-grey font-weight-medium">Economia Gerada</div>
          <div
            class="text-h6 font-weight-bold mt-1"
            :class="totalSavings ? 'text-success' : 'text-grey'"
          >
            {{
              totalSavings
                ? `${formatCurrency(totalSavings.amount)} (${totalSavings.percentage.toFixed(1)}%)`
                : '-'
            }}
          </div>
        </UiCard>
      </UiCol>
    </UiRow>

    <!-- Alerta de Divergência de Estabelecimento (Matriz e Filial na mesma Demanda) -->
    <UiAlert
      v-for="div in demandSameRootDivergences"
      :key="div.root"
      class="mb-4"
      icon="alert"
      title="Atenção: Matriz e Filial da mesma empresa nesta demanda"
      type="warning"
      variant="soft"
    >
      <div class="text-body-2">
        Foram identificados múltiplos estabelecimentos com a mesma raiz de CNPJ (<strong>{{
          div.formattedRoot
        }}</strong
        >) vencendo itens nesta demanda:
        <ul class="mt-1 mb-0 pl-4">
          <li v-for="s in div.suppliers" :key="s.id">
            <strong>{{ s.company_name }}</strong> — {{ formatCnpj(s.cnpj) }}
            <UiChip
              v-if="getCnpjEstablishmentInfo(s.cnpj)"
              class="ml-1"
              :color="getCnpjEstablishmentInfo(s.cnpj)?.isHeadquarters ? 'info' : 'warning'"
              size="xs"
              variant="soft"
            >
              {{ getCnpjEstablishmentInfo(s.cnpj)?.badgeLabel }}
            </UiChip>
            ({{ s.wonCount }} {{ s.wonCount === 1 ? 'item vencido' : 'itens vencidos' }})
          </li>
        </ul>
      </div>
    </UiAlert>

    <!-- Resumo de Fornecedores da Demanda -->
    <UiCard class="mb-4" variant="outline">
      <template #header>
        <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
          <span class="text-subtitle-1 font-weight-bold">Fornecedores Vencedores na Demanda</span>
          <div class="d-flex align-center ga-2 flex-wrap">
            <UiButton
              v-if="
                demand?.status === 'completed' ||
                winningSuppliersSummary.some((s) => s.commitments?.length > 0)
              "
              color="indigo"
              data-testid="btn-open-commitments-report"
              :loading="isLoadingCommitmentsReport"
              prepend-icon="printer"
              size="sm"
              variant="soft"
              @click="emit('open-commitments-report')"
            >
              Relatório de Empenhos
            </UiButton>
            <UiButton
              v-if="
                demand?.status === 'completed' ||
                winningSuppliersSummary.some((s) => s.commitments?.length > 0)
              "
              color="teal"
              data-testid="btn-open-commitment-extracts"
              :loading="isLoadingCommitmentExtracts"
              prepend-icon="receipt"
              size="sm"
              variant="soft"
              @click="emit('open-commitment-extracts')"
            >
              Extratos de Empenhos
            </UiButton>
            <UiButton
              color="primary"
              data-testid="btn-export-financial-docs-csv"
              :loading="isExportingFinancialDocs"
              prepend-icon="download"
              size="sm"
              variant="soft"
              @click="emit('export-financial-docs-csv')"
            >
              Documentos SIAFEM (CSV)
            </UiButton>
          </div>
        </div>
      </template>
      <div v-if="itemsPending" class="text-center py-4">
        <UiProgressCircular color="primary" indeterminate></UiProgressCircular>
      </div>
      <UiTable
        v-else
        :headers="[
          { text: 'Fornecedor', value: 'supplier' },
          {
            text: 'Participou',
            value: 'participated',
            align: 'center',
            width: '90px',
            nowrap: true,
          },
          { text: 'Venceu', value: 'won', align: 'center', width: '80px', nowrap: true },
          { text: 'Notas de Empenho', value: 'commitments' },
          {
            text: 'Total Arrematado',
            value: 'total_amount',
            align: 'right',
            width: '140px',
            nowrap: true,
          },
          { text: '', value: 'actions', align: 'right', width: '160px' },
        ]"
        :items="winningSuppliersSummary"
      >
        <template #empty>
          <div class="text-body-2 text-grey text-center py-4">
            Nenhum fornecedor vencedor calculado ainda.
          </div>
        </template>

        <template #item-supplier="{ item: supplier }">
          <div class="d-flex align-center ga-2">
            <NuxtLink
              class="text-decoration-none text-primary font-weight-bold"
              :to="APP_ROUTES.demands.supplier(demandId, supplier.id)"
            >
              {{ supplier.company_name }}
            </NuxtLink>
            <UiActionButton
              v-if="canWorkOnDemand"
              color="secondary"
              icon="edit"
              size="xs"
              tooltip="Ajustar Razão Social utilizada nesta demanda"
              @click="emit('open-edit-supplier-snapshot', supplier)"
            />
            <UiActionButton
              color="grey"
              icon="externalLink"
              size="xs"
              :to="APP_ROUTES.suppliers.detail(supplier.id)"
              tooltip="Cadastro do Fornecedor"
            />
          </div>
          <div
            v-if="
              supplier.current_company_name &&
              supplier.current_company_name !== supplier.company_name
            "
            class="text-caption text-medium-emphasis"
          >
            Razão Social atual: <strong>{{ supplier.current_company_name }}</strong>
          </div>
          <div class="d-flex align-center flex-wrap ga-1 text-caption text-grey">
            <span>{{ formatCnpj(supplier.cnpj) }}</span>
            <UiCopyButton
              v-if="supplier.cnpj"
              clean-digits-only
              color="secondary"
              size="xs"
              success-message="CNPJ copiado!"
              tooltip="Copiar CNPJ (apenas números)"
              :value="supplier.cnpj"
            />
            <UiChip v-if="supplier.is_simples_optant" color="info" size="xs" variant="soft">
              Simples Nacional
            </UiChip>
            <UiChip v-else color="default" size="xs" variant="soft"> Não Optante </UiChip>
            <UiChip
              v-if="getCnpjEstablishmentInfo(supplier.cnpj)"
              :color="getCnpjEstablishmentInfo(supplier.cnpj)?.isHeadquarters ? 'info' : 'warning'"
              size="xs"
              variant="soft"
            >
              {{ getCnpjEstablishmentInfo(supplier.cnpj)?.badgeLabel }}
            </UiChip>
            <UiChip
              v-if="getRelatedEstablishments(supplier).length > 0"
              color="warning"
              prepend-icon="building"
              size="xs"
              title="Esta empresa possui outro estabelecimento (Matriz/Filial) cadastrado"
              variant="outline"
            >
              Possui Matriz/Filial
            </UiChip>
          </div>
        </template>

        <template #item-participated="{ item: supplier }">
          <UiChip color="default" size="xs">{{ supplier.participatedCount }}</UiChip>
        </template>

        <template #item-won="{ item: supplier }">
          <UiChip color="success" size="xs">{{ supplier.wonCount }}</UiChip>
        </template>

        <template #item-commitments="{ item: supplier }">
          <!-- Alerta quando nenhum item do vencedor possui nota de empenho emitida -->
          <UiAlert
            v-if="supplier.allPendingCommitments"
            class="py-1 px-2 my-1"
            density="compact"
            size="xs"
            type="warning"
            variant="soft"
          >
            Nenhum empenho cadastrado
          </UiAlert>

          <!-- Lista de notas de empenho e valores somados -->
          <div v-else class="d-flex flex-column ga-1 py-1">
            <div
              v-for="c in supplier.commitments"
              :key="c.commitmentNumber"
              class="d-flex align-center justify-space-between ga-2"
            >
              <div class="d-flex align-center flex-nowrap ga-1">
                <NuxtLink
                  class="text-decoration-none"
                  :to="APP_ROUTES.commitments.detail(c.commitmentNumber)"
                >
                  <UiChip
                    class="cursor-pointer"
                    color="purple"
                    prepend-icon="document"
                    size="xs"
                    title="Abrir página da Nota de Empenho"
                    variant="solid"
                  >
                    {{ c.commitmentNumber }}
                  </UiChip>
                </NuxtLink>
                <template v-if="c.statuses && c.statuses.length > 1">
                  <UiChip
                    v-for="st in c.statuses"
                    :key="st"
                    :color="DEMAND_ITEM_EXECUTION_STATUS_COLORS[st]"
                    :prepend-icon="DEMAND_ITEM_EXECUTION_STATUS_ICONS[st]"
                    size="xs"
                    :title="`Status da Execução: ${DEMAND_ITEM_EXECUTION_STATUS_LABELS[st]}`"
                    variant="soft"
                  >
                    {{ DEMAND_ITEM_EXECUTION_STATUS_LABELS[st] }}
                  </UiChip>
                </template>
                <UiChip
                  v-else-if="c.status"
                  :color="DEMAND_ITEM_EXECUTION_STATUS_COLORS[c.status]"
                  :prepend-icon="DEMAND_ITEM_EXECUTION_STATUS_ICONS[c.status]"
                  size="xs"
                  :title="`Status da Execução: ${DEMAND_ITEM_EXECUTION_STATUS_LABELS[c.status]}`"
                  variant="soft"
                >
                  {{ DEMAND_ITEM_EXECUTION_STATUS_LABELS[c.status] }}
                </UiChip>
                <span
                  v-if="c.itemsCount > 1"
                  class="text-caption text-grey font-weight-medium text-no-wrap"
                >
                  ({{ c.itemsCount }} itens)
                </span>
              </div>
              <span class="text-caption font-weight-bold">
                {{ formatCurrency(c.totalAmount) }}
              </span>
            </div>

            <!-- Caso parcial: fornecedor tem empenhos mas alguns itens ainda não tem -->
            <div
              v-if="supplier.hasPendingCommitments"
              class="d-flex align-center justify-space-between ga-2 text-warning mt-1"
            >
              <div class="d-flex align-center ga-1 text-caption">
                <UiIcon name="alert" size="xs" />
                <span>{{ supplier.pendingCommitmentsCount }} item(ns) sem empenho</span>
              </div>
              <span class="text-caption font-weight-bold">
                {{ formatCurrency(supplier.pendingCommitmentsAmount) }}
              </span>
            </div>
          </div>
        </template>

        <template #item-total_amount="{ item: supplier }">
          <span class="text-success font-weight-bold">
            {{ formatCurrency(supplier.totalAmountWon) }}
          </span>
        </template>

        <template #item-actions="{ item: supplier }">
          <div class="d-flex align-center ga-1">
            <UiButton
              v-if="
                canWorkOnDemand &&
                getRelatedEstablishments(supplier).length > 0 &&
                (supplier.allPendingCommitments || supplier.hasPendingCommitments)
              "
              color="warning"
              prepend-icon="swapHorizontal"
              size="xs"
              tooltip="Trocar estabelecimento (Matriz ↔ Filial) nos lances não empenhados"
              variant="soft"
              @click="emit('open-replace-establishment', supplier)"
            >
              Trocar Matriz/Filial
            </UiButton>
            <UiButton
              color="primary"
              prepend-icon="document"
              size="xs"
              tooltip="Gerenciar Empenhos por Natureza"
              variant="soft"
              @click="emit('open-commitments-batch', supplier)"
            >
              Empenhos
            </UiButton>
            <UiButton
              v-if="supplier.commitments && supplier.commitments.length > 0"
              color="info"
              prepend-icon="email"
              size="xs"
              tooltip="Gerar E-mail de Convocação"
              variant="soft"
              @click="emit('open-convocation-email', supplier)"
            >
              Convocação
            </UiButton>
            <UiButton
              color="secondary"
              data-testid="btn-supplier-technical-capacity"
              prepend-icon="certificate"
              size="xs"
              tooltip="Gerar Atestado de Capacidade Técnica"
              variant="soft"
              @click="emit('open-technical-capacity', supplier)"
            >
              Atestado
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>
  </div>
</template>
