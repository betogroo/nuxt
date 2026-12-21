<script setup lang="ts">
  import { computed, ref } from 'vue'
  import CreateContractingNoticeModal from '~/components/contracting-notices/CreateContractingNoticeModal.vue'
  import {
    useContractingNotices,
    type ContractingNoticeListItem,
    type DemandContractingNoticeRow,
  } from '~/composables/useContractingNotices'
  import { formatDate } from '~/utils/formatters'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'
  import { APP_ROUTES } from '~/utils/routes'

  definePageMeta({
    icon: 'document',
    middleware: ['uge'],
    navLabel: 'Avisos de Contratação',
    navSubtitle: 'Gestão de Avisos de Contratação Direta (Dispensa Eletrônica)',
    navColor: 'teal',
    navGroup: 'management',
    navOrder: 14,
    roles: ['admin', 'uge'],
    showIn: ['drawer', 'home'],
  })

  useHead({ title: 'Avisos de Contratação Direta' })

  const router = useRouter()
  const { isAdmin } = usePermissions()
  const { fetchContractingNotices } = useContractingNotices()

  const searchQuery = ref('')
  const selectedYear = ref<string>('all')
  const sortDirection = ref<'asc' | 'desc'>('desc')
  const isCreateModalOpen = ref(false)

  const {
    data: notices,
    pending,
    error: fetchError,
    refresh,
  } = useAsyncData('contracting-notices-list', () => fetchContractingNotices(), {
    default: () => [] as ContractingNoticeListItem[],
  })

  const availableYears = computed(() => {
    const years = new Set<string>()
    for (const item of notices.value || []) {
      const match = item.notice_number?.match(/\/(\d{4})$/)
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
    { title: 'Nº do Aviso (Decrescente)', value: 'desc' },
    { title: 'Nº do Aviso (Crescente)', value: 'asc' },
  ]

  const filteredNotices = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    const list = (notices.value || []).filter((item) => {
      if (selectedYear.value !== 'all' && !item.notice_number.endsWith(`/${selectedYear.value}`)) {
        return false
      }
      if (!q) return true
      const demandName = item.demands?.name?.toLowerCase() || ''
      const internalProc = item.demands?.internal_process_number?.toLowerCase() || ''
      const seiProc = item.demands?.process_number?.toLowerCase() || ''
      return (
        item.notice_number.toLowerCase().includes(q) ||
        demandName.includes(q) ||
        internalProc.includes(q) ||
        seiProc.includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const cmp = a.notice_number.localeCompare(b.notice_number)
      return sortDirection.value === 'asc' ? cmp : -cmp
    })
  })

  const tableHeaders = [
    { text: 'Nº do Aviso', value: 'notice_number' },
    { text: 'Demanda / Processo', value: 'demand' },
    { text: 'Status', value: 'status' },
    { text: 'Data de Emissão', value: 'issue_date' },
    { text: 'Ações', value: 'actions', align: 'right' as const, sortable: false },
  ]

  const handleCreated = async (created: DemandContractingNoticeRow) => {
    await refresh()
    await router.push(APP_ROUTES.contractingNotices.detail(created.id))
  }
</script>

<template>
  <UiContainer class="py-6">
    <div class="d-flex justify-space-between align-center flex-wrap ga-3 mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold">Avisos de Contratação Direta</h1>
        <p class="text-body-2 text-grey mt-1">
          Documentos de Aviso de Contratação Direta vinculados às demandas de Dispensa Eletrônica
        </p>
      </div>
      <div class="d-flex ga-2 flex-wrap">
        <UiButton
          v-if="isAdmin"
          color="secondary"
          data-testid="btn-contracting-notice-template"
          prepend-icon="settings"
          :to="APP_ROUTES.admin.contractingNoticeTemplate"
          variant="outline"
        >
          Minuta Padrão
        </UiButton>
        <UiButton
          color="primary"
          data-testid="btn-new-contracting-notice"
          prepend-icon="plus"
          @click="isCreateModalOpen = true"
        >
          Novo Aviso
        </UiButton>
      </div>
    </div>

    <UiRow class="mb-6">
      <UiCol cols="12" md="4" sm="6">
        <UiCard class="pa-4 h-100" elevation="1" variant="outline">
          <div class="text-caption text-uppercase font-weight-bold text-grey-darken-1">
            Total de Avisos
          </div>
          <div class="text-h5 font-weight-bold mt-1">{{ (notices || []).length }}</div>
          <div class="text-caption text-grey mt-1">Documentos cadastrados (Dispensa)</div>
        </UiCard>
      </UiCol>
    </UiRow>

    <UiAlert v-if="fetchError" class="mb-4" type="error" variant="soft">
      <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
        <span>
          Erro ao carregar Avisos de Contratação: {{ fetchError.message || fetchError }}
        </span>
        <UiButton color="error" size="xs" variant="outline" @click="() => refresh()">
          Tentar novamente
        </UiButton>
      </div>
    </UiAlert>

    <UiCard class="pa-4 mb-4" elevation="1" variant="outline">
      <UiRow align="center">
        <UiCol cols="12" md="6">
          <UiInput
            v-model="searchQuery"
            clearable
            hide-details
            label="Buscar por nº do Aviso, demanda ou processo"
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

    <UiCard elevation="1" variant="outline">
      <UiTable :headers="tableHeaders" :items="filteredNotices" :loading="pending">
        <template #empty>
          <div class="text-center py-6 text-grey">
            Nenhum Aviso de Contratação encontrado para os filtros selecionados.
          </div>
        </template>

        <template #item-notice_number="{ item }">
          <NuxtLink
            class="text-decoration-none font-weight-bold text-primary d-inline-flex align-center ga-1"
            :to="APP_ROUTES.contractingNotices.detail(item.id)"
          >
            <UiIcon name="document" size="16" />
            {{ item.notice_number }}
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
          <UiButton
            color="primary"
            size="xs"
            :to="APP_ROUTES.contractingNotices.detail(item.id)"
            variant="ghost"
          >
            Abrir Aviso
          </UiButton>
        </template>
      </UiTable>
    </UiCard>

    <CreateContractingNoticeModal v-model="isCreateModalOpen" @created="handleCreated" />
  </UiContainer>
</template>
