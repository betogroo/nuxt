<script setup lang="ts">
  import { computed } from 'vue'
  import { padAndFormatRg, formatCitizenName } from '~/utils/formatters'
  import {
    formatOpenDaysLabel,
    type IirgdDemandWithMeta,
    type PendencyColumnGroup,
  } from '~/utils/iirgdPendencies'

  interface BlockedDemandInfo {
    isBlocked: boolean
    olderDemandId?: string
    olderCreatedAt?: string
  }

  const props = withDefaults(
    defineProps<{
      columns: PendencyColumnGroup[]
      loading?: boolean
      canEditStatus?: boolean
      canBatchEdit?: boolean
      selectedIds: string[]
      blockedDemandsMap: Map<string, BlockedDemandInfo>
      hasActiveFilters?: boolean
    }>(),
    {
      loading: false,
      canEditStatus: false,
      canBatchEdit: false,
      hasActiveFilters: false,
    },
  )

  const emit = defineEmits<{
    toggleSelect: [id: string]
    toggleSelectColumn: [ids: string[], selected: boolean]
    openStatusModal: [demand: IirgdDemandWithMeta]
    copyRg: [rgFormatted: string]
    clearFilters: []
  }>()

  const selectedIdSet = computed(() => new Set(props.selectedIds))

  const isSelected = (id?: string) => Boolean(id && selectedIdSet.value.has(id))

  const isColumnAllSelected = (column: PendencyColumnGroup) => {
    const ids = column.demands.map((d) => d.id).filter((id): id is string => Boolean(id))
    return ids.length > 0 && ids.every((id) => selectedIdSet.value.has(id))
  }

  const isColumnSomeSelected = (column: PendencyColumnGroup) => {
    const ids = column.demands.map((d) => d.id).filter((id): id is string => Boolean(id))
    const selectedCount = ids.filter((id) => selectedIdSet.value.has(id)).length
    return selectedCount > 0 && selectedCount < ids.length
  }

  const handleToggleColumn = (column: PendencyColumnGroup, checked: boolean) => {
    const ids = column.demands.map((d) => d.id).filter((id): id is string => Boolean(id))
    if (ids.length === 0) return
    emit('toggleSelectColumn', ids, checked)
  }

  const columnLgSize = computed(() => {
    if (props.columns.length === 1) return 12
    if (props.columns.length === 2) return 6
    return 3
  })

  const columnMdSize = computed(() => {
    if (props.columns.length === 1) return 12
    return 6
  })

  const getPriorityAccentClass = (priority: IirgdDemandWithMeta['priority']) => {
    if (priority === 'delay') return 'pendency-card--delay'
    if (priority === 'alert') return 'pendency-card--alert'
    return 'pendency-card--normal'
  }

  const getOpenDaysChipColor = (priority: IirgdDemandWithMeta['priority']) => {
    if (priority === 'delay') return 'error'
    if (priority === 'alert') return 'warning'
    return 'secondary'
  }
</script>

<template>
  <div class="pa-4">
    <!-- Loading state -->
    <UiRow v-if="loading" dense>
      <UiCol v-for="n in 4" :key="n" cols="12" lg="3" md="6">
        <UiCard class="pa-3" variant="outline">
          <UiSkeletonLoader class="mb-3" type="heading" />
          <UiSkeletonLoader class="mb-2" type="article" />
          <UiSkeletonLoader type="article" />
        </UiCard>
      </UiCol>
    </UiRow>

    <!-- Board columns -->
    <UiRow v-else dense>
      <UiCol
        v-for="column in columns"
        :key="column.status"
        cols="12"
        :lg="columnLgSize"
        :md="columnMdSize"
      >
        <div class="pendency-column rounded-lg border d-flex flex-column h-100">
          <!-- Column Header -->
          <div class="pendency-column__header pa-3 d-flex align-center justify-space-between ga-2">
            <div class="d-flex align-center ga-2 min-w-0">
              <UiCheckbox
                v-if="canBatchEdit && column.demands.length > 0"
                hide-details
                :indeterminate="isColumnSomeSelected(column)"
                :model-value="isColumnAllSelected(column)"
                size="sm"
                title="Selecionar todas as demandas desta coluna"
                @update:model-value="handleToggleColumn(column, Boolean($event))"
              />
              <UiAvatar :color="column.meta.color" rounded="lg" :size="28" variant="soft">
                <UiIcon :name="column.meta.icon" size="16" />
              </UiAvatar>
              <div class="min-w-0">
                <div class="text-subtitle-2 font-weight-bold text-truncate">
                  {{ column.meta.shortLabel }}
                </div>
              </div>
            </div>

            <div class="d-flex align-center ga-1 flex-shrink-0">
              <UiChip
                v-if="column.delayCount > 0"
                color="error"
                size="xs"
                title="Demandas em atraso nesta categoria"
                variant="solid"
              >
                {{ column.delayCount }}
              </UiChip>
              <UiChip :color="column.meta.color" size="xs" variant="soft">
                {{ column.demands.length }}
              </UiChip>
            </div>
          </div>

          <UiDivider />

          <!-- Column Body -->
          <div class="pendency-column__body pa-2 d-flex flex-column ga-2 flex-grow-1">
            <UiEmptyState
              v-if="column.demands.length === 0"
              compact
              :description="
                hasActiveFilters
                  ? 'Nenhuma pendência com os filtros atuais.'
                  : 'Nenhuma demanda nesta categoria.'
              "
              :icon="column.meta.icon"
              :title="column.meta.shortLabel"
            >
              <UiButton
                v-if="hasActiveFilters"
                color="secondary"
                prepend-icon="clear"
                size="xs"
                variant="soft"
                @click="emit('clearFilters')"
              >
                Limpar filtros
              </UiButton>
            </UiEmptyState>

            <UiCard
              v-for="item in column.demands"
              :key="item.id"
              class="pendency-card"
              :class="[
                getPriorityAccentClass(item.priority),
                { 'pendency-card--selected': isSelected(item.id) },
              ]"
              variant="outline"
            >
              <div class="pa-3 d-flex flex-column ga-2">
                <!-- Top row: checkbox + citizen name + SLA days -->
                <div class="d-flex align-start justify-space-between ga-2">
                  <div class="d-flex align-start ga-2 min-w-0">
                    <UiCheckbox
                      v-if="canBatchEdit && item.id"
                      class="mt-n1"
                      hide-details
                      :model-value="isSelected(item.id)"
                      size="sm"
                      @update:model-value="emit('toggleSelect', item.id)"
                    />
                    <div class="min-w-0">
                      <NuxtLink
                        class="text-body-2 text-decoration-none text-primary font-weight-bold d-block text-truncate"
                        :title="formatCitizenName(item.iirgd_citizens?.name) || 'Cidadão'"
                        :to="APP_ROUTES.iirgd.detail(item.id || '')"
                      >
                        {{
                          formatCitizenName(item.iirgd_citizens?.name) || 'Cidadão não identificado'
                        }}
                      </NuxtLink>
                      <div class="text-caption text-medium-emphasis text-truncate">
                        {{ item.iirgd_document_types?.name || 'Documento não informado' }}
                      </div>
                    </div>
                  </div>

                  <UiChip
                    class="flex-shrink-0"
                    :color="getOpenDaysChipColor(item.priority)"
                    size="xs"
                    :variant="item.priority === 'delay' ? 'solid' : 'soft'"
                  >
                    {{ formatOpenDaysLabel(item.openDays) }}
                  </UiChip>
                </div>

                <!-- Metadata row: station + RG/doc -->
                <div class="d-flex flex-wrap align-center ga-1">
                  <UiChip color="blue-grey" label size="xs" variant="soft">
                    {{ item.station_code }}
                  </UiChip>

                  <div
                    v-if="item.iirgd_citizens?.rg"
                    class="d-inline-flex align-center ga-1 text-caption text-medium-emphasis ml-1"
                  >
                    <span>RG {{ padAndFormatRg(item.iirgd_citizens.rg, true) }}</span>
                    <UiButton
                      color="secondary"
                      icon="copy"
                      size="xs"
                      title="Copiar RG"
                      variant="ghost"
                      @click="emit('copyRg', padAndFormatRg(item.iirgd_citizens.rg, true))"
                    />
                  </div>
                  <UiChip
                    v-else-if="item.iirgd_citizens?.other_document"
                    color="orange"
                    label
                    size="xs"
                    variant="soft"
                  >
                    {{ item.iirgd_citizens.other_document }}
                  </UiChip>
                </div>

                <!-- Observation callout -->
                <div
                  v-if="item.observation"
                  class="pendency-card__observation text-caption pa-2 rounded"
                  :title="item.observation"
                >
                  {{ item.observation }}
                </div>

                <!-- Blocked demand warning -->
                <div v-if="item.id && blockedDemandsMap.get(item.id)?.isBlocked">
                  <UiChip
                    color="warning"
                    size="xs"
                    title="Aguardando conclusão de demanda anterior deste cidadão"
                    variant="soft"
                  >
                    <UiIcon class="mr-1" name="alert" size="xs" />
                    Aguardando anterior
                  </UiChip>
                </div>

                <!-- Footer quick actions -->
                <div class="d-flex align-center justify-space-between pt-1">
                  <span class="text-caption text-medium-emphasis">
                    {{
                      item.created_at ? new Date(item.created_at).toLocaleDateString('pt-BR') : '-'
                    }}
                  </span>

                  <div class="d-flex align-center ga-1">
                    <UiButton
                      v-if="canEditStatus"
                      color="primary"
                      prepend-icon="edit"
                      size="xs"
                      variant="soft"
                      @click="emit('openStatusModal', item)"
                    >
                      Status
                    </UiButton>
                    <UiButton
                      color="secondary"
                      icon="visibility"
                      size="xs"
                      title="Ver detalhes da demanda"
                      variant="ghost"
                      @click="navigateTo(APP_ROUTES.iirgd.detail(item.id || ''))"
                    />
                  </div>
                </div>
              </div>
            </UiCard>
          </div>
        </div>
      </UiCol>
    </UiRow>
  </div>
</template>

<style scoped>
  .pendency-column {
    background-color: rgba(var(--v-border-color), 0.03);
    min-height: 280px;
  }

  .pendency-column__body {
    max-height: 68vh;
    overflow-y: auto;
  }

  .pendency-card {
    border-left-width: 3px !important;
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;
  }

  .pendency-card--delay {
    border-left-color: rgb(var(--v-theme-error)) !important;
  }

  .pendency-card--alert {
    border-left-color: rgb(var(--v-theme-warning)) !important;
  }

  .pendency-card--normal {
    border-left-color: rgba(var(--v-border-color), 0.35) !important;
  }

  .pendency-card--selected {
    background-color: rgba(var(--v-theme-primary), 0.06) !important;
    border-color: rgba(var(--v-theme-primary), 0.5) !important;
  }

  .pendency-card__observation {
    background-color: rgba(var(--v-border-color), 0.08);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    line-height: 1.35;
  }

  .min-w-0 {
    min-width: 0;
  }
</style>
