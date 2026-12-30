<script setup lang="ts">
  import { useIirgdDemands } from '~/composables/useIirgdDemands'

  definePageMeta({
    icon: 'userBadge',
    middleware: ['iirgd'],
    layout: 'default',
    navLabel: 'Dashboard IIRGD',
    navSubtitle: 'Módulo de gestão IIRGD',
    navColor: 'deep-purple',
    navGroup: 'iirgd',
    navOrder: 10,
    roles: ['admin', 'iirgd_user', 'iirgd_manager'],
    showIn: ['drawer', 'home'],
  })

  useHead({
    title: 'Dashboard IIRGD',
  })

  const { fetchDemandCounts, fetchIssuedDemandsTrend } = useIirgdDemands()
  const { palette: chartPalette } = useChartTheme()

  const { data: trendData, pending: trendPending } = useAsyncData(
    'iirgd-demand-trend',
    () => fetchIssuedDemandsTrend(30),
    {
      default: () => ({ labels: [] as string[], series: [] as number[] }),
    },
  )

  // Buscar contagens de demandas
  const {
    data: counts,
    pending: countsPending,
    refresh,
  } = useAsyncData('iirgd-demand-counts', fetchDemandCounts, {
    default: () => ({
      inProgress: 0,
      pendencies: 0,
      consulted: 0,
      released: 0,
      issued: 0,
      issuedAntecedents: 0,
      errors: 0,
    }),
  })

  const statusChartOptions = computed(() => ({
    chart: { type: 'donut', fontFamily: 'inherit' },
    labels: [
      'Em Andamento',
      'Pendências',
      'Consultados',
      'Liberados',
      'RGs Emitidos',
      'Antecedentes Emitidos',
      'Erros',
    ],
    colors: chartPalette.value.iirgdStatusColors,
    plotOptions: {
      pie: { donut: { size: '70%' } },
    },
    dataLabels: { enabled: false },
    legend: { position: 'bottom' },
  }))

  const statusChartSeries = computed(() => [
    counts.value?.inProgress ?? 0,
    counts.value?.pendencies ?? 0,
    counts.value?.consulted ?? 0,
    counts.value?.released ?? 0,
    counts.value?.issued ?? 0,
    counts.value?.issuedAntecedents ?? 0,
    counts.value?.errors ?? 0,
  ])

  const trendChartOptions = computed(() => ({
    chart: { type: 'area', fontFamily: 'inherit', toolbar: { show: false } },
    colors: [chartPalette.value.accents.success],
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 2 },
    noData: {
      text: 'Nenhuma emissão registrada nos últimos 30 dias',
      align: 'center',
      verticalAlign: 'middle',
      style: {
        fontSize: '14px',
        fontFamily: 'inherit',
      },
    },
    xaxis: {
      categories: trendData.value?.labels || [],
      type: 'datetime',
      labels: { datetimeFormatter: { year: 'yyyy', month: "MMM 'yy", day: 'dd MMM' } },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        formatter: (val: number) => Math.round(val).toString(),
      },
    },
    fill: {
      type: 'gradient',
      gradient: { shadeIntensity: 1, opacityFrom: 0.7, opacityTo: 0.1, stops: [0, 90, 100] },
    },
    tooltip: {
      x: {
        format: 'dd/MM/yyyy',
      },
    },
  }))

  const trendChartSeries = computed(() => [
    { name: 'Demandas Emitidas', data: trendData.value?.series || [] },
  ])

  const { isIirgdUser, canManageIirgd } = usePermissions()
  const isModalOpen = ref(false)
  const isBatchModalOpen = ref(false)

  const cards = computed(() => {
    const all = [
      {
        group: 'in-progress',
        label: 'Em Andamento',
        count: counts.value?.inProgress ?? 0,
        icon: 'time',
        color: 'primary',
      },
      {
        group: 'pendencies',
        label: 'Pendências',
        count: counts.value?.pendencies ?? 0,
        icon: 'warning',
        color: 'orange',
      },
      {
        group: 'consulted',
        label: 'Consultado',
        count: counts.value?.consulted ?? 0,
        icon: 'search',
        color: 'info',
      },
      {
        group: 'released',
        label: 'Liberado',
        count: counts.value?.released ?? 0,
        icon: 'check',
        color: 'teal',
      },
      {
        group: 'issued',
        label: 'RGs Emitidos',
        count: counts.value?.issued ?? 0,
        icon: 'userBadge',
        color: 'success',
      },
      {
        group: 'issued-antecedents',
        label: 'Antecedentes Emitidos',
        count: counts.value?.issuedAntecedents ?? 0,
        icon: 'shieldUser',
        color: 'indigo',
      },
      {
        group: 'errors',
        label: 'Erros',
        count: counts.value?.errors ?? 0,
        icon: 'close',
        color: 'error',
      },
    ]

    if (isIirgdUser.value) {
      return all.filter((c) =>
        [
          'in-progress',
          'pendencies',
          'released',
          'issued',
          'issued-antecedents',
          'errors',
        ].includes(c.group),
      )
    }
    return all
  })
</script>

<template>
  <div>
    <UiPageHeader
      subtitle="Visão geral e acesso rápido às demandas do Instituto de Identificação"
      title="Dashboard IIRGD"
    >
      <template #actions>
        <UiButton
          color="secondary"
          prepend-icon="search"
          variant="outlined"
          @click="navigateTo(APP_ROUTES.iirgd.demands)"
        >
          Todas as Demandas
        </UiButton>
        <UiButton
          color="primary"
          prepend-icon="playlistAdd"
          variant="tonal"
          @click="isBatchModalOpen = true"
        >
          Inserir em Lote
        </UiButton>
        <UiButton color="primary" prepend-icon="add" @click="isModalOpen = true">
          Nova Demanda
        </UiButton>
      </template>
    </UiPageHeader>

    <UiContainer>
      <UiRow>
        <UiCol v-for="card in cards" :key="card.group" cols="12" md="4" sm="6">
          <UiCard
            class="cursor-pointer transition-swing"
            hover
            @click="navigateTo(APP_ROUTES.iirgd.statusGroup(card.group))"
          >
            <div class="d-flex align-center justify-space-between pa-4">
              <div>
                <div class="text-subtitle-1 text-medium-emphasis mb-1">{{ card.label }}</div>
                <UiSkeletonLoader v-if="countsPending" type="heading" width="64" />
                <div v-else class="text-h4 font-weight-bold">{{ card.count }}</div>
              </div>
              <UiAvatar :color="card.color" size="lg" variant="soft">
                <UiIcon :name="card.icon" />
              </UiAvatar>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>
      <UiRow class="mt-6">
        <UiCol cols="12" :md="canManageIirgd ? 6 : 12">
          <UiCard
            class="cursor-pointer transition-swing"
            hover
            @click="navigateTo(APP_ROUTES.iirgd.demands)"
          >
            <div class="d-flex align-center justify-space-between pa-4">
              <div>
                <div class="text-h6 mb-1">Buscar e Listar Demandas</div>
                <div class="text-body-2 text-medium-emphasis">
                  Consulte todas as demandas cadastradas por nome, RG, CPF ou posto.
                </div>
              </div>
              <UiAvatar color="primary" size="lg" variant="soft">
                <UiIcon name="search" />
              </UiAvatar>
            </div>
          </UiCard>
        </UiCol>
        <UiCol v-if="canManageIirgd" cols="12" md="6">
          <UiCard
            class="cursor-pointer transition-swing"
            hover
            @click="navigateTo(APP_ROUTES.iirgd.reports)"
          >
            <div class="d-flex align-center justify-space-between pa-4">
              <div>
                <div class="text-h6 mb-1">Relatórios IIRGD</div>
                <div class="text-body-2 text-medium-emphasis">
                  Acesse a página de relatórios para extração de dados.
                </div>
              </div>
              <UiAvatar color="deep-purple" size="lg" variant="soft">
                <UiIcon name="recordsList" />
              </UiAvatar>
            </div>
          </UiCard>
        </UiCol>
      </UiRow>
      <UiRow class="mt-6">
        <UiCol cols="12" md="6">
          <UiCard class="h-100">
            <div class="pa-4">
              <div class="text-h6 mb-4">Distribuição de Status</div>
              <UiSkeletonLoader v-if="countsPending" height="300" type="image" />
              <UiChart
                v-else
                height="300"
                :options="statusChartOptions"
                :series="statusChartSeries"
                type="donut"
              />
            </div>
          </UiCard>
        </UiCol>
        <UiCol cols="12" md="6">
          <UiCard class="h-100">
            <div class="pa-4">
              <div class="text-h6 mb-4">Emissões (Últimos 30 dias)</div>
              <UiSkeletonLoader v-if="trendPending" height="300" type="image" />
              <UiChart
                v-else
                height="300"
                :options="trendChartOptions"
                :series="trendChartSeries"
                type="area"
              />
            </div>
          </UiCard>
        </UiCol>
      </UiRow>
    </UiContainer>

    <!-- Modal isolado de nova demanda -->
    <IirgdNewDemandModal v-model="isModalOpen" @created="refresh" />
    <IirgdBatchDemandModal v-model="isBatchModalOpen" @created="refresh" />
  </div>
</template>
