<script setup lang="ts">
  import { computed, ref } from 'vue'
  import CreateEtpModal from '~/components/etps/CreateEtpModal.vue'
  import { useEtps, type DemandEtpRow, type EtpListItem } from '~/composables/useEtps'
  import { formatDate } from '~/utils/formatters'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'
  import { APP_ROUTES } from '~/utils/routes'

  definePageMeta({
    icon: 'document',
    middleware: ['uge'],
    navLabel: 'ETPs (Estudos Técnicos)',
    navSubtitle: 'Gestão de Estudos Técnicos Preliminares vinculados às demandas',
    navColor: 'primary',
    navGroup: 'management',
    navOrder: 12,
    roles: ['admin', 'uge'],
    showIn: ['drawer', 'home'],
  })

  useHead({ title: 'Estudos Técnicos Preliminares (ETP)' })

  const router = useRouter()
  const { isAdmin } = usePermissions()
  const { fetchEtps } = useEtps()

  const searchQuery = ref('')
  const selectedYear = ref<string>('all')
  const sortDirection = ref<'asc' | 'desc'>('desc')
  const isCreateModalOpen = ref(false)

  const {
    data: etps,
    pending,
    error: fetchError,
    refresh,
  } = useAsyncData('etps-list', () => fetchEtps(), {
    default: () => [] as EtpListItem[],
  })

  const availableYears = computed(() => {
    const years = new Set<string>()
    for (const item of etps.value || []) {
      const match = item.etp_number?.match(/\/(\d{4})$/)
      if (match?.[1]) years.add(match[1])
    }
    return [
      { title: 'Todos os anos', value: 'all' },
      ...Array.from(years)
        .sort((a, b) => b.localeCompare(a))
        .map((y) => ({ title: y, value: y })),
    ]
  })

  const sortDirectionOptions = [
    { title: 'Nº do ETP (Decrescente)', value: 'desc' },
    { title: 'Nº do ETP (Crescente)', value: 'asc' },
  ]

  const filteredEtps = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    const list = (etps.value || []).filter((item) => {
      if (selectedYear.value !== 'all' && !item.etp_number.endsWith(`/${selectedYear.value}`)) {
        return false
      }
      if (!q) return true
      const demandName = item.demands?.name?.toLowerCase() || ''
      const internalProc = item.demands?.internal_process_number?.toLowerCase() || ''
      const seiProc = item.demands?.process_number?.toLowerCase() || ''
      return (
        item.etp_number.toLowerCase().includes(q) ||
        demandName.includes(q) ||
        internalProc.includes(q) ||
        seiProc.includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const cmp = a.etp_number.localeCompare(b.etp_number)
      return sortDirection.value === 'asc' ? cmp : -cmp
    })
  })

  const tableHeaders = [
    { text: 'Nº do ETP', value: 'etp_number' },
    { text: 'Demanda / Processo', value: 'demand' },
    { text: 'Status', value: 'status' },
    { text: 'Data de Emissão', value: 'issue_date' },
    { text: 'Ações', value: 'actions', align: 'right' as const, sortable: false },
  ]

  const handleCreated = async (created: DemandEtpRow) => {
    await refresh()
    await router.push(APP_ROUTES.etps.detail(created.id))
  }
</script>

<template>
  <UiContainer class="py-6">
    <div class="d-flex justify-space-between align-center flex-wrap ga-3 mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold">Estudos Técnicos Preliminares (ETP)</h1>
        <p class="text-body-2 text-grey mt-1">
          Documentos de Estudo Técnico Preliminar vinculados às demandas
        </p>
      </div>
      <div class="d-flex ga-2 flex-wrap">
        <UiButton
          v-if="isAdmin"
          color="secondary"
          data-testid="btn-etp-template"
          prepend-icon="settings"
          :to="APP_ROUTES.admin.etpTemplate"
          variant="outline"
        >
          Minuta Padrão
        </UiButton>
        <UiButton
          color="primary"
          data-testid="btn-new-etp"
          prepend-icon="plus"
          @click="isCreateModalOpen = true"
        >
          Novo ETP
        </UiButton>
      </div>
    </div>

    <!-- Métrica -->
    <UiRow class="mb-6">
      <UiCol cols="12" md="4" sm="6">
        <UiCard class="pa-4 h-100" elevation="1" variant="outline">
          <div class="text-caption text-uppercase font-weight-bold text-grey-darken-1">
            Total de ETPs
          </div>
          <div class="text-h5 font-weight-bold mt-1">{{ (etps || []).length }}</div>
          <div class="text-caption text-grey mt-1">Documentos cadastrados</div>
        </UiCard>
      </UiCol>
    </UiRow>

    <UiAlert v-if="fetchError" class="mb-4" type="error" variant="soft">
      <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
        <span>Erro ao carregar ETPs: {{ fetchError.message || fetchError }}</span>
        <UiButton color="error" size="xs" variant="outline" @click="() => refresh()">
          Tentar novamente
        </UiButton>
      </div>
    </UiAlert>

    <!-- Filtros -->
    <UiCard class="pa-4 mb-4" elevation="1" variant="outline">
      <UiRow align="center">
        <UiCol cols="12" md="6">
          <UiInput
            v-model="searchQuery"
            clearable
            hide-details
            label="Buscar por nº do ETP, demanda ou processo"
            prepend-inner-icon="search"
            size="sm"
            variant="outline"
          />
        </UiCol>
        <UiCol cols="12" md="3" sm="6">
          <UiSelect
            v-model="selectedYear"
            hide-details
            item-title="title"
            item-value="value"
            :items="availableYears"
            label="Ano"
            size="sm"
            variant="outline"
          />
        </UiCol>
        <UiCol cols="12" md="3" sm="6">
          <UiSelect
            v-model="sortDirection"
            hide-details
            item-title="title"
            item-value="value"
            :items="sortDirectionOptions"
            label="Ordenação"
            size="sm"
            variant="outline"
          />
        </UiCol>
      </UiRow>
    </UiCard>

    <!-- Tabela -->
    <UiCard elevation="1" variant="outline">
      <UiTable :headers="tableHeaders" :items="filteredEtps" :loading="pending">
        <template #empty>
          <div class="text-center py-6 text-grey">
            Nenhum ETP encontrado para os filtros selecionados.
          </div>
        </template>

        <template #item-etp_number="{ item }">
          <NuxtLink
            class="text-decoration-none font-weight-bold text-primary d-inline-flex align-center ga-1"
            :to="APP_ROUTES.etps.detail(item.id)"
          >
            <UiIcon name="document" size="16" />
            {{ item.etp_number }}
          </NuxtLink>
        </template>

        <template #item-demand="{ item }">
          <div v-if="item.demands">
            <NuxtLink
              class="text-decoration-none font-weight-medium text-high-emphasis"
              :to="APP_ROUTES.demands.detail(item.demands.id)"
            >
              {{ item.demands.name }}
            </NuxtLink>
            <div class="d-flex align-center ga-2 mt-1 flex-wrap">
              <span v-if="item.demands.internal_process_number" class="text-caption text-grey">
                Proc. {{ item.demands.internal_process_number }}
              </span>
              <UiChip :color="getDemandStatusColor(item.demands.status)" size="xs" variant="soft">
                {{ formatDemandStatus(item.demands.status) }}
              </UiChip>
            </div>
          </div>
          <span v-else class="text-grey">-</span>
        </template>

        <template #item-status="{ item }">
          <UiChip :color="item.status === 'completed' ? 'success' : 'warning'" size="xs">
            {{ item.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
          </UiChip>
        </template>

        <template #item-issue_date="{ item }">
          {{ item.issue_date ? formatDate(item.issue_date) : '-' }}
        </template>

        <template #item-actions="{ item }">
          <UiButton color="primary" size="xs" :to="APP_ROUTES.etps.detail(item.id)" variant="ghost">
            Abrir ETP
          </UiButton>
        </template>
      </UiTable>
    </UiCard>

    <CreateEtpModal v-model="isCreateModalOpen" @created="handleCreated" />
  </UiContainer>
</template>
