<script setup lang="ts">
  import {
    IIRGD_STATUS_COLORS,
    IIRGD_STATUS_LABELS,
    type IirgdDemandStatus,
  } from '~/constants/iirgd-status'
  import { formatCitizenName } from '~/utils/formatters'
  import type { IirgdDuplicateGroup } from '~/utils/iirgdDuplicates'

  defineProps<{
    groups: IirgdDuplicateGroup[]
    loading?: boolean
    dismissingId?: string | null
  }>()

  const emit = defineEmits<{
    dismiss: [group: IirgdDuplicateGroup]
  }>()

  const isOpen = defineModel<boolean>({ required: true })

  const getStatusLabel = (status?: string | null): string => {
    if (!status) return 'Não informado'
    return IIRGD_STATUS_LABELS[status as IirgdDemandStatus] || status
  }

  const getStatusColor = (status?: string | null): string => {
    if (!status) return 'default'
    return IIRGD_STATUS_COLORS[status as IirgdDemandStatus] || 'default'
  }
</script>

<template>
  <UiModal v-model="isOpen" max-width="760px" title="Possíveis Duplicidades no IIRGD">
    <div v-if="loading" class="d-flex justify-center py-8">
      <UiProgressCircular color="primary" indeterminate size="36" width="3" />
    </div>

    <UiEmptyState
      v-else-if="groups.length === 0"
      compact
      description="Nenhuma possível duplicidade pendente de revisão no momento."
      icon="checkCircle"
      title="Tudo certo!"
    />

    <div v-else class="d-flex flex-column ga-3">
      <UiAlert size="sm" type="warning" variant="soft">
        Foram identificados <strong>{{ groups.length }}</strong>
        {{ groups.length === 1 ? 'cidadão com' : 'cidadãos com' }} solicitações altamente
        semelhantes. Clique em <strong>Comparar e Revisar</strong> para analisar lado a lado e
        excluir a duplicata, ou marque como <strong>São distintas</strong> se ambas forem legítimas.
      </UiAlert>

      <UiCard
        v-for="group in groups"
        :key="`${group.citizenId}-${group.primaryDemand.id}`"
        variant="outline"
      >
        <div class="d-flex flex-column ga-2 pa-3">
          <div class="d-flex align-center justify-space-between flex-wrap ga-2">
            <div class="font-weight-bold text-body-1">
              {{ formatCitizenName(group.citizenName) }}
            </div>
            <UiChip color="error" size="xs" variant="soft">
              Intervalo: {{ group.comparison.formattedTimeDiff }}
            </UiChip>
          </div>

          <div class="text-caption text-medium-emphasis">
            {{ group.comparison.reasons.join(' · ') }}
          </div>

          <div class="d-flex align-center flex-wrap ga-2 text-caption">
            <span class="text-medium-emphasis">Solicitações:</span>
            <UiChip
              :color="getStatusColor(group.primaryDemand.status)"
              label
              size="xs"
              variant="soft"
            >
              {{ getStatusLabel(group.primaryDemand.status) }} (Posto
              {{ group.primaryDemand.station_code }})
            </UiChip>
            <span class="text-medium-emphasis">vs</span>
            <UiChip
              :color="getStatusColor(group.otherDemand.status)"
              label
              size="xs"
              variant="soft"
            >
              {{ getStatusLabel(group.otherDemand.status) }} (Posto
              {{ group.otherDemand.station_code }})
            </UiChip>
          </div>

          <div class="d-flex align-center justify-end flex-wrap ga-2 pt-2">
            <UiButton
              color="secondary"
              :loading="dismissingId === group.primaryDemand.id"
              prepend-icon="check"
              size="xs"
              variant="ghost"
              @click="emit('dismiss', group)"
            >
              São distintas (dispensar)
            </UiButton>
            <UiButton
              color="primary"
              prepend-icon="searchDocument"
              size="xs"
              :to="APP_ROUTES.iirgd.detail(group.primaryDemand.id || '')"
              variant="solid"
              @click="isOpen = false"
            >
              Comparar e Revisar
            </UiButton>
          </div>
        </div>
      </UiCard>
    </div>

    <template #actions>
      <UiSpacer />
      <UiButton variant="ghost" @click="isOpen = false">Fechar</UiButton>
    </template>
  </UiModal>
</template>
