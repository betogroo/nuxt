<script setup lang="ts">
  import { useToast } from '~/composables/useToast'
  import { formatCurrency, formatCnpj, formatDate, formatDateTime } from '~/utils/formatters'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'
  import { getCnpjEstablishmentInfo, formatCnpjRoot } from '~/utils/cnpj'
  import { parseSupplierEmails } from '~/utils/supplierEmail'
  import SupplierFormModal from '~/components/suppliers/SupplierFormModal.vue'

  definePageMeta({
    middleware: ['uge'],
    roles: ['admin', 'uge'],
  })

  const route = useRoute()
  const router = useRouter()
  const toast = useToast()

  const supplierId = computed(() => route.params.id as string)

  const {
    fetchSupplierById,
    fetchSupplierWonDemands,
    toggleSupplierStatus,
    fetchSuppliersByCnpjRoot,
  } = useSuppliers()

  // Fetch supplier registration data
  const {
    data: supplier,
    pending: isSupplierLoading,
    refresh: refreshSupplier,
  } = useAsyncData(`supplier-detail-${supplierId.value}`, () => fetchSupplierById(supplierId.value))

  // Fetch other establishments of the same company (same 8-digit CNPJ root)
  const { data: relatedEstablishments } = useAsyncData(
    `supplier-related-establishments-${supplierId.value}`,
    async () => {
      if (!supplier.value?.cnpj) return []
      return await fetchSuppliersByCnpjRoot(supplier.value.cnpj, supplier.value.id)
    },
    { watch: [supplier] },
  )

  // Fetch won demands and metrics
  const {
    data: wonSummary,
    pending: isWonLoading,
    refresh: refreshWonDemands,
  } = useAsyncData(
    `supplier-won-demands-${supplierId.value}`,
    () => fetchSupplierWonDemands(supplierId.value),
    { watch: [supplierId] },
  )

  useHead({
    title: computed(() =>
      supplier.value?.company_name
        ? `${supplier.value.company_name} - Detalhes do Fornecedor`
        : 'Detalhes do Fornecedor',
    ),
  })

  // Edit Modal & Form State
  // Edit Modal State
  const isModalOpen = ref(false)

  const openEditModal = () => {
    isModalOpen.value = true
  }

  const onSupplierSaved = async () => {
    await Promise.all([refreshSupplier(), refreshWonDemands()])
  }

  // Status toggle
  const isTogglingStatus = ref(false)
  const handleToggleStatus = async () => {
    if (!supplier.value) return
    isTogglingStatus.value = true
    try {
      await toggleSupplierStatus(supplier.value)
      toast.success(
        `Fornecedor ${!supplier.value.is_active ? 'ativado' : 'inativado'} com sucesso!`,
      )
      await refreshSupplier()
    } catch (err: unknown) {
      console.error(err)
      toast.error('Erro ao alterar status do fornecedor.')
    } finally {
      isTogglingStatus.value = false
    }
  }

  const goBack = () => {
    router.push(APP_ROUTES.suppliers.index)
  }

  // Filter mode for demands table ('won' | 'all' | 'no_win')
  type DemandParticipationFilter = 'won' | 'all' | 'no_win'
  const demandFilter = ref<DemandParticipationFilter>('won')

  const allParticipatedDemands = computed(() => {
    return wonSummary.value?.participatedDemands ?? wonSummary.value?.demands ?? []
  })

  const wonDemandsCount = computed(() => {
    return wonSummary.value?.totalDemandsWon ?? (wonSummary.value?.demands?.length || 0)
  })

  const totalParticipatedCount = computed(() => {
    return wonSummary.value?.totalDemandsParticipated ?? allParticipatedDemands.value.length
  })

  const noWinDemandsCount = computed(() => {
    return Math.max(0, totalParticipatedCount.value - wonDemandsCount.value)
  })

  const displayedDemands = computed(() => {
    if (demandFilter.value === 'all') {
      return allParticipatedDemands.value
    }
    if (demandFilter.value === 'no_win') {
      return allParticipatedDemands.value.filter((d) => d.items_count === 0)
    }
    return wonSummary.value?.demands || []
  })

  // Headers for demands table
  const demandHeaders = computed(() => [
    { text: 'Demanda', value: 'demand_name' },
    { text: 'Nº Processo', value: 'process_number' },
    { text: 'Status', value: 'status', align: 'center' as const },
    { text: 'Data Disputa', value: 'dispute_date', align: 'center' as const },
    {
      text: demandFilter.value === 'won' ? 'Itens Ganhos' : 'Participação nos Itens',
      value: 'items_count',
      align: 'center' as const,
    },
    { text: 'Total Vencido', value: 'total_amount', align: 'right' as const },
    { text: 'Ações', value: 'actions', align: 'right' as const },
  ])
</script>

<template>
  <UiContainer>
    <!-- Top Bar with Navigation and Actions -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-4 ga-2">
      <div class="d-flex align-center ga-2">
        <UiButton
          color="default"
          icon="arrowLeft"
          size="sm"
          tooltip="Voltar"
          variant="ghost"
          @click="goBack"
        />
        <div>
          <div class="d-flex align-center ga-2 flex-wrap">
            <h1 class="text-h5 font-weight-bold">
              {{ supplier?.company_name || 'Fornecedor' }}
            </h1>
            <UiChip
              v-if="supplier"
              :color="supplier.is_active ? 'success' : 'error'"
              size="sm"
              variant="solid"
            >
              {{ supplier.is_active ? 'ATIVO' : 'INATIVO' }}
            </UiChip>
            <UiChip v-if="supplier?.is_simples_optant" color="info" size="sm" variant="soft">
              Simples Nacional
            </UiChip>
            <UiChip
              v-if="getCnpjEstablishmentInfo(supplier?.cnpj)"
              :color="getCnpjEstablishmentInfo(supplier?.cnpj)?.isHeadquarters ? 'info' : 'warning'"
              size="sm"
              variant="soft"
            >
              {{ getCnpjEstablishmentInfo(supplier?.cnpj)?.badgeLabel }}
            </UiChip>
          </div>
          <div class="d-flex align-center ga-1 text-caption text-medium-emphasis">
            <span>CNPJ: {{ formatCnpj(supplier?.cnpj) }}</span>
            <UiCopyButton
              v-if="supplier?.cnpj"
              clean-digits-only
              color="secondary"
              size="xs"
              success-message="CNPJ copiado!"
              tooltip="Copiar CNPJ (apenas números)"
              :value="supplier.cnpj"
            />
            <span v-if="supplier?.cnpj" class="ml-2 text-grey">
              (Faixa Raiz: {{ formatCnpjRoot(supplier.cnpj) }})
            </span>
          </div>
        </div>
      </div>

      <div class="d-flex align-center ga-2">
        <UiButton
          color="primary"
          prepend-icon="edit"
          size="sm"
          variant="outline"
          @click="openEditModal"
        >
          Editar Fornecedor
        </UiButton>
        <UiButton
          v-if="supplier"
          :color="supplier.is_active ? 'warning' : 'success'"
          :loading="isTogglingStatus"
          :prepend-icon="supplier.is_active ? 'lock' : 'check'"
          size="sm"
          variant="soft"
          @click="handleToggleStatus"
        >
          {{ supplier.is_active ? 'Inativar Fornecedor' : 'Ativar Fornecedor' }}
        </UiButton>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="isSupplierLoading" class="text-center py-10">
      <UiProgressCircular color="primary" indeterminate size="48" />
    </div>

    <template v-else-if="supplier">
      <UiRow class="mb-4">
        <!-- Registration Data Card -->
        <UiCol cols="12">
          <UiCard title="Dados Cadastrais" variant="outline">
            <div class="pa-4">
              <UiRow>
                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Razão Social Atual
                  </div>
                  <div class="text-body-1 font-weight-medium">
                    {{ supplier.company_name }}
                  </div>
                  <div
                    v-if="supplier.former_company_names && supplier.former_company_names.length > 0"
                    class="mt-1 d-flex flex-wrap align-center ga-1"
                  >
                    <span class="text-caption text-medium-emphasis">Anteriormente:</span>
                    <UiChip
                      v-for="oldName in supplier.former_company_names"
                      :key="oldName"
                      color="secondary"
                      size="xs"
                      variant="soft"
                    >
                      {{ oldName }}
                    </UiChip>
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    CNPJ
                  </div>
                  <div class="d-flex align-center ga-1 text-body-1 font-weight-medium">
                    <span>{{ formatCnpj(supplier.cnpj) }}</span>
                    <UiCopyButton
                      v-if="supplier?.cnpj"
                      clean-digits-only
                      color="secondary"
                      size="xs"
                      success-message="CNPJ copiado!"
                      tooltip="Copiar CNPJ (apenas números)"
                      :value="supplier.cnpj"
                    />
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Responsável
                  </div>
                  <div class="text-body-1">
                    {{ supplier.responsible_name || '-' }}
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    {{ parseSupplierEmails(supplier?.email).length > 1 ? 'E-mails' : 'E-mail' }}
                  </div>
                  <div
                    v-if="parseSupplierEmails(supplier?.email).length > 0"
                    class="d-flex flex-column ga-1 mt-1"
                  >
                    <div
                      v-for="mail in parseSupplierEmails(supplier?.email)"
                      :key="mail"
                      class="d-flex align-center ga-1 text-body-2"
                    >
                      <a
                        class="text-primary text-decoration-none font-weight-medium"
                        :href="`mailto:${mail}`"
                      >
                        {{ mail }}
                      </a>
                      <UiCopyButton
                        color="secondary"
                        size="xs"
                        success-message="E-mail copiado!"
                        tooltip="Copiar e-mail"
                        :value="mail"
                      />
                    </div>
                  </div>
                  <div v-else class="text-body-1 text-grey">-</div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Telefone Celular
                  </div>
                  <div class="text-body-1">
                    {{ supplier.cell_phone || '-' }}
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Telefone Fixo
                  </div>
                  <div class="text-body-1">
                    {{ supplier.landline || '-' }}
                  </div>
                </UiCol>

                <UiCol cols="12" md="8">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Endereço
                  </div>
                  <div class="text-body-1">
                    {{ supplier.address || '-' }}
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Conta Banco do Brasil
                  </div>
                  <div class="text-body-1">
                    {{ supplier.has_bb_account || 'Não cadastrada' }}
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Optante Simples Nacional
                  </div>
                  <div class="d-flex align-center ga-2 mt-1">
                    <UiChip
                      :color="supplier.is_simples_optant ? 'success' : 'default'"
                      size="sm"
                      variant="soft"
                    >
                      {{ supplier.is_simples_optant ? 'Sim' : 'Não' }}
                    </UiChip>
                    <span
                      v-if="supplier.simples_optant_verified_at"
                      class="text-caption text-medium-emphasis"
                    >
                      (Verificado em: {{ formatDate(supplier.simples_optant_verified_at) }})
                    </span>
                  </div>
                </UiCol>

                <UiCol cols="12" md="4" sm="6">
                  <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Data de Cadastro
                  </div>
                  <div class="text-body-1">
                    {{ formatDateTime(supplier.created_at) }}
                  </div>
                </UiCol>
              </UiRow>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Outros Estabelecimentos da Mesma Empresa (Matriz / Filial) -->
      <UiRow v-if="relatedEstablishments && relatedEstablishments.length > 0" class="mb-4">
        <UiCol cols="12">
          <UiCard
            :title="`Outros Estabelecimentos da Mesma Empresa (Raiz CNPJ: ${formatCnpjRoot(supplier.cnpj)})`"
            variant="outline"
          >
            <div class="pa-4">
              <UiAlert class="mb-3" icon="building" size="sm" type="warning" variant="soft">
                Esta empresa possui outro(s) estabelecimento(s) (Matriz/Filial) cadastrado(s) no
                sistema. Certifique-se de utilizar o CNPJ correto nas demandas e empenhos.
              </UiAlert>
              <div class="d-flex flex-column ga-2">
                <div
                  v-for="rel in relatedEstablishments"
                  :key="rel.id"
                  class="d-flex align-center justify-space-between flex-wrap ga-2 pa-3 rounded border"
                >
                  <div class="d-flex align-center flex-wrap ga-2">
                    <NuxtLink
                      class="text-body-1 font-weight-bold text-primary text-decoration-none"
                      :to="APP_ROUTES.suppliers.detail(rel.id)"
                    >
                      {{ rel.company_name }}
                    </NuxtLink>
                    <span class="text-body-2 font-mono text-grey">{{ formatCnpj(rel.cnpj) }}</span>
                    <UiChip
                      v-if="getCnpjEstablishmentInfo(rel.cnpj)"
                      :color="
                        getCnpjEstablishmentInfo(rel.cnpj)?.isHeadquarters ? 'info' : 'warning'
                      "
                      size="xs"
                      variant="soft"
                    >
                      {{ getCnpjEstablishmentInfo(rel.cnpj)?.badgeLabel }}
                    </UiChip>
                    <UiChip :color="rel.is_active ? 'success' : 'error'" size="xs" variant="solid">
                      {{ rel.is_active ? 'ATIVO' : 'INATIVO' }}
                    </UiChip>
                  </div>
                  <UiButton
                    color="primary"
                    prepend-icon="externalLink"
                    size="xs"
                    :to="APP_ROUTES.suppliers.detail(rel.id)"
                    variant="soft"
                  >
                    Ver Cadastro
                  </UiButton>
                </div>
              </div>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Summary KPIs Section -->
      <div class="mb-4">
        <h2 class="text-h6 font-weight-bold mb-3">Resumo de Demandas Vencidas</h2>
        <UiRow>
          <!-- Total Demands Won -->
          <UiCol cols="12" lg="3" sm="6">
            <UiCard variant="outline">
              <div class="pa-4">
                <div class="d-flex align-center justify-space-between mb-2">
                  <span class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Demandas Vencidas
                  </span>
                  <UiIcon color="primary" name="recordsList" size="24" />
                </div>
                <div class="text-h4 font-weight-bold text-primary">
                  {{ wonSummary?.totalDemandsWon ?? 0 }}
                </div>
                <div class="text-caption text-medium-emphasis mt-1">
                  <template v-if="totalParticipatedCount > wonDemandsCount">
                    De {{ totalParticipatedCount }}
                    {{
                      totalParticipatedCount === 1 ? 'demanda participada' : 'demandas participadas'
                    }}
                  </template>
                  <template v-else>Demandas com itens arrematados</template>
                </div>
              </div>
            </UiCard>
          </UiCol>

          <!-- Total Items Won -->
          <UiCol cols="12" lg="3" sm="6">
            <UiCard variant="outline">
              <div class="pa-4">
                <div class="d-flex align-center justify-space-between mb-2">
                  <span class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Itens Arrematados
                  </span>
                  <UiIcon color="primary" name="product" size="24" />
                </div>
                <div class="text-h4 font-weight-bold text-primary">
                  {{ wonSummary?.totalItemsWon ?? 0 }}
                </div>
                <div class="text-caption text-medium-emphasis mt-1">
                  <template
                    v-if="
                      (wonSummary?.totalItemsParticipated ?? 0) > (wonSummary?.totalItemsWon ?? 0)
                    "
                  >
                    De {{ wonSummary?.totalItemsParticipated }}
                    {{
                      wonSummary?.totalItemsParticipated === 1
                        ? 'item cotado / disputado'
                        : 'itens cotados / disputados'
                    }}
                  </template>
                  <template v-else>Total de produtos / lotes vencidos</template>
                </div>
              </div>
            </UiCard>
          </UiCol>

          <!-- Total Amount Won -->
          <UiCol cols="12" lg="3" sm="6">
            <UiCard variant="outline">
              <div class="pa-4">
                <div class="d-flex align-center justify-space-between mb-2">
                  <span class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Total Arrematado
                  </span>
                  <UiIcon color="success" name="finances" size="24" />
                </div>
                <div class="text-h4 font-weight-bold text-success">
                  {{ formatCurrency(wonSummary?.totalAmountWon ?? 0) }}
                </div>
                <div class="text-caption text-medium-emphasis mt-1">Volume financeiro total</div>
              </div>
            </UiCard>
          </UiCol>

          <!-- Average Demand Amount -->
          <UiCol cols="12" lg="3" sm="6">
            <UiCard variant="outline">
              <div class="pa-4">
                <div class="d-flex align-center justify-space-between mb-2">
                  <span class="text-caption text-medium-emphasis font-weight-bold text-uppercase">
                    Ticket Médio
                  </span>
                  <UiIcon color="secondary" name="chart" size="24" />
                </div>
                <div class="text-h4 font-weight-bold">
                  {{ formatCurrency(wonSummary?.averageDemandAmount ?? 0) }}
                </div>
                <div class="text-caption text-medium-emphasis mt-1">Média por demanda ganha</div>
              </div>
            </UiCard>
          </UiCol>
        </UiRow>
      </div>

      <!-- Demands Participation Table -->
      <UiRow>
        <UiCol cols="12">
          <UiCard variant="outline">
            <template #header>
              <div class="d-flex align-center justify-space-between flex-wrap ga-2 w-100">
                <span>
                  {{
                    demandFilter === 'won'
                      ? 'Lista de Demandas Vencidas'
                      : demandFilter === 'no_win'
                        ? 'Demandas Participadas Sem Vitória'
                        : 'Todas as Demandas Participadas'
                  }}
                </span>
                <div class="d-flex align-center flex-wrap ga-1">
                  <UiButton
                    :color="demandFilter === 'won' ? 'primary' : 'default'"
                    size="xs"
                    :variant="demandFilter === 'won' ? 'solid' : 'soft'"
                    @click="demandFilter = 'won'"
                  >
                    Vencidas ({{ wonDemandsCount }})
                  </UiButton>
                  <UiButton
                    :color="demandFilter === 'all' ? 'primary' : 'default'"
                    size="xs"
                    :variant="demandFilter === 'all' ? 'solid' : 'soft'"
                    @click="demandFilter = 'all'"
                  >
                    Todas as Participações ({{ totalParticipatedCount }})
                  </UiButton>
                  <UiButton
                    v-if="noWinDemandsCount > 0 || demandFilter === 'no_win'"
                    :color="demandFilter === 'no_win' ? 'primary' : 'default'"
                    size="xs"
                    :variant="demandFilter === 'no_win' ? 'solid' : 'soft'"
                    @click="demandFilter = 'no_win'"
                  >
                    Sem Vitória ({{ noWinDemandsCount }})
                  </UiButton>
                </div>
              </div>
            </template>

            <UiTable :headers="demandHeaders" :items="displayedDemands" :loading="isWonLoading">
              <template #item-demand_name="{ item }">
                <div class="d-flex flex-column py-1">
                  <NuxtLink
                    class="text-primary font-weight-medium text-decoration-none"
                    :to="APP_ROUTES.demands.detail(item.demand_id)"
                  >
                    {{ item.demand_name }}
                  </NuxtLink>
                  <span
                    v-if="
                      item.supplier_name_snapshot &&
                      item.supplier_name_snapshot !== supplier?.company_name
                    "
                    class="text-caption text-medium-emphasis"
                  >
                    Razão Social na disputa: <strong>{{ item.supplier_name_snapshot }}</strong>
                  </span>
                </div>
              </template>

              <template #item-process_number="{ item }">
                <span class="text-body-2">{{ item.process_number || '-' }}</span>
              </template>

              <template #item-status="{ item }">
                <UiChip :color="getDemandStatusColor(item.status)" size="sm" variant="soft">
                  {{ formatDemandStatus(item.status) }}
                </UiChip>
              </template>

              <template #item-dispute_date="{ item }">
                <span class="text-body-2">{{ formatDate(item.dispute_date) }}</span>
              </template>

              <template #item-items_count="{ item }">
                <div class="d-flex flex-column align-center ga-1 py-1">
                  <UiChip v-if="item.items_count > 0" color="success" size="sm" variant="soft">
                    <template
                      v-if="
                        item.participated_items_count &&
                        item.participated_items_count > item.items_count
                      "
                    >
                      Venceu {{ item.items_count }} de {{ item.participated_items_count }} itens
                    </template>
                    <template v-else>
                      {{ item.items_count }} {{ item.items_count === 1 ? 'item' : 'itens' }}
                    </template>
                  </UiChip>
                  <UiChip v-else color="secondary" size="sm" variant="soft">
                    Participou em {{ item.participated_items_count || 1 }}
                    {{ (item.participated_items_count || 1) === 1 ? 'item' : 'itens' }} • Sem
                    vitória
                  </UiChip>
                  <span
                    v-if="item.disqualified_items_count && item.disqualified_items_count > 0"
                    class="text-caption text-error"
                  >
                    Desclassificado em {{ item.disqualified_items_count }}
                    {{ item.disqualified_items_count === 1 ? 'item' : 'itens' }}
                  </span>
                </div>
              </template>

              <template #item-total_amount="{ item }">
                <span v-if="item.items_count > 0" class="font-weight-bold text-success">
                  {{ formatCurrency(item.total_amount) }}
                </span>
                <span v-else class="text-body-2 text-medium-emphasis">-</span>
              </template>

              <template #item-actions="{ item }">
                <UiActionButton
                  v-if="item.items_count > 0"
                  action="view"
                  icon="recordsList"
                  tooltip="Ver itens arrematados"
                  @click="router.push(APP_ROUTES.demands.supplier(item.demand_id, supplierId))"
                />
                <UiActionButton
                  v-else
                  action="view"
                  icon="externalLink"
                  tooltip="Ver detalhes da demanda"
                  @click="router.push(APP_ROUTES.demands.detail(item.demand_id))"
                />
              </template>

              <template #empty>
                <div class="text-center py-4">
                  <template v-if="demandFilter === 'won'">
                    <div class="text-body-1 font-weight-medium">
                      Nenhuma demanda vencida encontrada
                    </div>
                    <div class="text-caption text-medium-emphasis">
                      Este fornecedor ainda não se sagrou vencedor de nenhum item ou demanda
                      cadastrada.
                    </div>
                    <div v-if="noWinDemandsCount > 0" class="mt-3">
                      <UiButton
                        color="primary"
                        size="xs"
                        variant="soft"
                        @click="demandFilter = 'all'"
                      >
                        Ver {{ totalParticipatedCount }}
                        {{
                          totalParticipatedCount === 1
                            ? 'demanda em que participou'
                            : 'demandas em que participou'
                        }}
                      </UiButton>
                    </div>
                  </template>
                  <template v-else-if="demandFilter === 'no_win'">
                    <div class="text-body-1 font-weight-medium">
                      Nenhuma participação sem vitória
                    </div>
                    <div class="text-caption text-medium-emphasis">
                      O fornecedor venceu ao menos um item em todas as demandas de que participou.
                    </div>
                  </template>
                  <template v-else>
                    <div class="text-body-1 font-weight-medium">
                      Nenhuma participação encontrada
                    </div>
                    <div class="text-caption text-medium-emphasis">
                      Este fornecedor ainda não possui propostas registradas em demandas do sistema.
                    </div>
                  </template>
                </div>
              </template>
            </UiTable>
          </UiCard>
        </UiCol>
      </UiRow>
    </template>

    <!-- Supplier Not Found -->
    <UiAlert v-else class="my-4" type="error" variant="soft">
      Fornecedor não encontrado ou removido.
    </UiAlert>

    <!-- Edit Supplier Modal -->
    <SupplierFormModal v-model="isModalOpen" :supplier="supplier" @saved="onSupplierSaved" />
  </UiContainer>
</template>
