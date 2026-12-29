<script setup lang="ts">
  import type { IirgdPendencyStatus, IirgdPriorityFilter } from '~/constants/iirgd-status'
  import type { PendencySummaryResult } from '~/utils/iirgdPendencies'

  const props = withDefaults(
    defineProps<{
      summary: PendencySummaryResult
      selectedStatus: IirgdPendencyStatus | null
      selectedPriority: IirgdPriorityFilter
      loading?: boolean
    }>(),
    {
      loading: false,
    },
  )

  const emit = defineEmits<{
    'update:selectedStatus': [value: IirgdPendencyStatus | null]
    'update:selectedPriority': [value: IirgdPriorityFilter]
  }>()

  const toggleStatus = (status: IirgdPendencyStatus) => {
    emit('update:selectedStatus', props.selectedStatus === status ? null : status)
  }

  const selectPriority = (priority: IirgdPriorityFilter) => {
    emit('update:selectedPriority', priority)
  }
</script>

<template>
  <div class="mb-4">
    <!-- Cards de resumo por tipo de pendência -->
    <UiRow dense>
      <UiCol v-for="entry in summary.items" :key="entry.meta.status" cols="12" lg="3" sm="6">
        <UiCard
          class="pendency-summary-card h-100"
          :class="{
            'pendency-summary-card--active': selectedStatus === entry.meta.status,
            'pendency-summary-card--dimmed':
              selectedStatus !== null && selectedStatus !== entry.meta.status,
          }"
          hover
          variant="outline"
          @click="toggleStatus(entry.meta.status)"
        >
          <div class="pa-3 d-flex flex-column h-100 justify-space-between ga-2">
            <div class="d-flex align-start justify-space-between ga-2">
              <div class="min-w-0">
                <div class="text-subtitle-2 font-weight-bold text-truncate">
                  {{ entry.meta.shortLabel }}
                </div>
                <div class="text-caption text-medium-emphasis pendency-summary-card__desc">
                  {{ entry.meta.description }}
                </div>
              </div>
              <UiAvatar :color="entry.meta.color" rounded="lg" :size="36" variant="soft">
                <UiIcon :name="entry.meta.icon" size="18" />
              </UiAvatar>
            </div>

            <div class="d-flex align-center justify-space-between flex-wrap ga-2 pt-1">
              <UiSkeletonLoader v-if="loading" type="text" width="48" />
              <div v-else class="d-flex align-baseline ga-1">
                <span class="text-h5 font-weight-bold">{{ entry.count }}</span>
                <span class="text-caption text-medium-emphasis">
                  {{ entry.count === 1 ? 'demanda' : 'demandas' }}
                </span>
              </div>

              <div v-if="!loading" class="d-flex align-center ga-1 flex-wrap">
                <UiChip v-if="entry.delayCount > 0" color="error" size="xs" variant="solid">
                  {{ entry.delayCount }} atraso
                </UiChip>
                <UiChip v-if="entry.alertCount > 0" color="warning" size="xs" variant="soft">
                  {{ entry.alertCount }} alerta
                </UiChip>
              </div>
            </div>
          </div>
        </UiCard>
      </UiCol>
    </UiRow>

    <!-- Barra rápida de filtro por prioridade (SLA) e limpeza de categoria -->
    <div class="d-flex flex-wrap align-center justify-space-between ga-2 mt-3">
      <div class="d-flex flex-wrap align-center ga-2">
        <span class="text-caption font-weight-medium text-medium-emphasis d-flex align-center ga-1">
          <UiIcon name="clockAlert" size="16" />
          Urgência SLA:
        </span>

        <UiButton
          :color="selectedPriority === 'all' ? 'primary' : 'default'"
          size="xs"
          :variant="selectedPriority === 'all' ? 'solid' : 'soft'"
          @click="selectPriority('all')"
        >
          Todas ({{ summary.total }})
        </UiButton>

        <UiButton
          :color="selectedPriority === 'delay' ? 'error' : 'error'"
          size="xs"
          :variant="selectedPriority === 'delay' ? 'solid' : 'soft'"
          @click="selectPriority('delay')"
        >
          Em Atraso ({{ summary.delayCount }})
        </UiButton>

        <UiButton
          :color="selectedPriority === 'alert' ? 'warning' : 'warning'"
          size="xs"
          :variant="selectedPriority === 'alert' ? 'solid' : 'soft'"
          @click="selectPriority('alert')"
        >
          Em Alerta ({{ summary.alertCount }})
        </UiButton>

        <UiButton
          :color="selectedPriority === 'normal' ? 'success' : 'secondary'"
          size="xs"
          :variant="selectedPriority === 'normal' ? 'solid' : 'soft'"
          @click="selectPriority('normal')"
        >
          No Prazo ({{ summary.normalCount }})
        </UiButton>
      </div>

      <UiButton
        v-if="selectedStatus !== null"
        color="primary"
        prepend-icon="clear"
        size="xs"
        variant="ghost"
        @click="emit('update:selectedStatus', null)"
      >
        Mostrar todas as categorias
      </UiButton>
    </div>
  </div>
</template>

<style scoped>
  .pendency-summary-card {
    cursor: pointer;
    transition:
      transform 0.15s ease,
      border-color 0.15s ease,
      opacity 0.15s ease,
      box-shadow 0.15s ease;
  }

  .pendency-summary-card:hover {
    transform: translateY(-2px);
  }

  .pendency-summary-card--active {
    border: 2px solid rgb(var(--v-theme-primary)) !important;
    background-color: rgba(var(--v-theme-primary), 0.05) !important;
  }

  .pendency-summary-card--dimmed {
    opacity: 0.72;
  }

  .pendency-summary-card--dimmed:hover {
    opacity: 1;
  }

  .pendency-summary-card__desc {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    line-height: 1.3;
  }

  .min-w-0 {
    min-width: 0;
  }
</style>
