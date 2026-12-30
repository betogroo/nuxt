<script setup lang="ts">
  import { computed } from 'vue'
  import type { IirgdDemand } from '~/composables/useIirgdDemands'
  import {
    IIRGD_STATUS_COLORS,
    IIRGD_STATUS_LABELS,
    type IirgdDemandStatus,
  } from '~/constants/iirgd-status'
  import type { DuplicateLikelihood, IirgdDemandComparison } from '~/utils/iirgdDuplicates'

  const props = defineProps<{
    currentDemand: IirgdDemand | null
    comparison: IirgdDemandComparison | null
    canDelete?: boolean
    dismissing?: boolean
  }>()

  const emit = defineEmits<{
    requestDelete: [demand: IirgdDemand]
    dismissDuplicate: [demandIds: string[]]
  }>()

  const isOpen = defineModel<boolean>({ required: true })

  const likelihoodConfig: Record<
    DuplicateLikelihood,
    { label: string; color: 'error' | 'warning' | 'info' }
  > = {
    high: { label: 'Alta probabilidade de duplicidade', color: 'error' },
    medium: { label: 'Possível duplicidade', color: 'warning' },
    low: { label: 'Solicitações possivelmente distintas', color: 'info' },
  }

  const badge = computed(() => {
    const level = props.comparison?.likelihood || 'low'
    return likelihoodConfig[level]
  })

  const formatDateTime = (iso?: string | null): string => {
    if (!iso) return '-'
    return new Date(iso).toLocaleString('pt-BR')
  }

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
  <UiModal v-model="isOpen" max-width="820px" title="Comparar Solicitações do Cidadão">
    <div v-if="currentDemand && comparison" class="d-flex flex-column ga-4">
      <UiAlert :type="badge.color" variant="soft">
        <div class="d-flex flex-column ga-1">
          <div class="font-weight-bold">
            {{ badge.label }} · Intervalo: {{ comparison.formattedTimeDiff }}
          </div>
          <div v-if="comparison.reasons.length > 0" class="text-body-2">
            {{ comparison.reasons.join(' · ') }}
          </div>
        </div>
      </UiAlert>

      <UiRow dense>
        <!-- Coluna: Demanda Atual -->
        <UiCol cols="12" md="6">
          <UiCard class="h-100" variant="outline">
            <template #header>
              <div class="d-flex align-center justify-space-between w-100 ga-2">
                <span class="font-weight-bold">Demanda Atual</span>
                <UiChip color="primary" size="xs" variant="solid">Atual</UiChip>
              </div>
            </template>

            <div class="d-flex flex-column ga-3 text-body-2">
              <div>
                <div class="text-caption text-medium-emphasis">Criada em</div>
                <div class="font-weight-medium">{{ formatDateTime(currentDemand.created_at) }}</div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Cadastrado por</div>
                <div class="d-flex align-center ga-2">
                  <span>{{ currentDemand.profiles?.name || 'Sistema' }}</span>
                  <UiChip
                    :color="comparison.sameAuthor ? 'warning' : 'default'"
                    size="xs"
                    variant="soft"
                  >
                    {{ comparison.sameAuthor ? 'Mesmo usuário' : 'Diferente' }}
                  </UiChip>
                </div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Posto</div>
                <div class="d-flex align-center ga-2">
                  <UiChip color="blue-grey" label size="xs" variant="soft">
                    {{ currentDemand.station_code }}
                  </UiChip>
                  <UiChip
                    :color="comparison.sameStation ? 'warning' : 'default'"
                    size="xs"
                    variant="soft"
                  >
                    {{ comparison.sameStation ? 'Igual' : 'Diferente' }}
                  </UiChip>
                </div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Tipo do Documento</div>
                <div class="d-flex align-center ga-2 flex-wrap">
                  <span>{{ currentDemand.iirgd_document_types?.name || 'Não informado' }}</span>
                  <UiChip
                    :color="comparison.sameDocumentType ? 'warning' : 'default'"
                    size="xs"
                    variant="soft"
                  >
                    {{ comparison.sameDocumentType ? 'Igual' : 'Diferente' }}
                  </UiChip>
                </div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Status</div>
                <UiChip
                  :color="getStatusColor(currentDemand.status)"
                  label
                  size="xs"
                  variant="soft"
                >
                  {{ getStatusLabel(currentDemand.status) }}
                </UiChip>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Observação</div>
                <div class="text-caption bg-surface-variant rounded pa-2">
                  {{ currentDemand.observation || 'Nenhuma observação.' }}
                </div>
              </div>
            </div>

            <template v-if="canDelete" #actions>
              <UiSpacer />
              <UiButton
                color="error"
                prepend-icon="deleteOutline"
                size="xs"
                variant="soft"
                @click="emit('requestDelete', currentDemand)"
              >
                Excluir Demanda Atual
              </UiButton>
            </template>
          </UiCard>
        </UiCol>

        <!-- Coluna: Outra Solicitação -->
        <UiCol cols="12" md="6">
          <UiCard class="h-100" variant="outline">
            <template #header>
              <div class="d-flex align-center justify-space-between w-100 ga-2">
                <span class="font-weight-bold">Outra Solicitação</span>
                <UiButton
                  color="primary"
                  prepend-icon="externalLink"
                  size="xs"
                  :to="APP_ROUTES.iirgd.detail(comparison.otherDemand.id || '')"
                  variant="ghost"
                >
                  Abrir
                </UiButton>
              </div>
            </template>

            <div class="d-flex flex-column ga-3 text-body-2">
              <div>
                <div class="text-caption text-medium-emphasis">Criada em</div>
                <div class="font-weight-medium">
                  {{ formatDateTime(comparison.otherDemand.created_at) }}
                </div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Cadastrado por</div>
                <div>{{ comparison.otherDemand.profiles?.name || 'Sistema' }}</div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Posto</div>
                <UiChip color="blue-grey" label size="xs" variant="soft">
                  {{ comparison.otherDemand.station_code }}
                </UiChip>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Tipo do Documento</div>
                <div>
                  {{ comparison.otherDemand.iirgd_document_types?.name || 'Não informado' }}
                </div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Status</div>
                <UiChip
                  :color="getStatusColor(comparison.otherDemand.status)"
                  label
                  size="xs"
                  variant="soft"
                >
                  {{ getStatusLabel(comparison.otherDemand.status) }}
                </UiChip>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">Observação</div>
                <div class="text-caption bg-surface-variant rounded pa-2">
                  {{ comparison.otherDemand.observation || 'Nenhuma observação.' }}
                </div>
              </div>
            </div>

            <template v-if="canDelete" #actions>
              <UiSpacer />
              <UiButton
                color="error"
                prepend-icon="deleteOutline"
                size="xs"
                variant="soft"
                @click="emit('requestDelete', comparison.otherDemand)"
              >
                Excluir Esta Solicitação
              </UiButton>
            </template>
          </UiCard>
        </UiCol>
      </UiRow>
    </div>

    <template #actions>
      <UiButton
        v-if="
          canDelete &&
          currentDemand?.id &&
          comparison?.otherDemand.id &&
          !(currentDemand.duplicate_reviewed_at && comparison.otherDemand.duplicate_reviewed_at)
        "
        color="secondary"
        :loading="dismissing"
        prepend-icon="check"
        variant="soft"
        @click="emit('dismissDuplicate', [currentDemand.id, comparison.otherDemand.id])"
      >
        Confirmar como solicitações distintas
      </UiButton>
      <UiSpacer />
      <UiButton variant="ghost" @click="isOpen = false">Fechar</UiButton>
    </template>
  </UiModal>
</template>
