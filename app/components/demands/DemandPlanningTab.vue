<script setup lang="ts">
  import type { DemandRow } from '~/composables/useDemands'
  import type { DemandClassCeilingCheckResult } from '~/utils/demandModality'
  import { formatDemandModality } from '~/utils/formatters'

  export interface DemandResponsibleItem {
    user_id?: string | null
    profiles?: {
      name?: string | null
      avatar_url?: string | null
    } | null
  }

  export interface ResolvedDemandBudgetCodes {
    workProgram: string
    ptres: string
  }

  defineProps<{
    demand: DemandRow | null
    demandClassCeilingCheck: DemandClassCeilingCheckResult
    resolvedBudgetCodes: ResolvedDemandBudgetCodes
    isPlanningIncomplete: boolean
    missingPlanningFields: string[]
    responsibles: DemandResponsibleItem[]
    canWorkOnDemand: boolean
    isAdmin: boolean
  }>()

  const emit = defineEmits<{
    (
      e: 'edit-planning' | 'edit-bidding-docs' | 'edit-bidding-notice' | 'open-responsible-modal',
    ): void
    (e: 'remove-responsible', userId: string): void
  }>()
</script>

<template>
  <div data-testid="demand-planning-tab">
    <UiRow>
      <UiCol cols="12" md="8">
        <!-- Dados do Planejamento -->
        <UiCard class="mb-4" variant="outline">
          <template #header>
            <div class="d-flex align-center w-100">
              <UiIcon class="mr-2 text-primary" left name="document" />
              <span>Dados do Planejamento</span>
              <UiSpacer />
              <UiButton
                v-if="
                  demand &&
                  canWorkOnDemand &&
                  demand.status !== 'completed' &&
                  demand.status !== 'cancelled'
                "
                color="primary"
                prepend-icon="edit"
                size="sm"
                variant="ghost"
                @click="emit('edit-planning')"
              >
                Editar
              </UiButton>
              <UiButton
                v-else-if="demand && canWorkOnDemand && demand.status === 'completed'"
                color="primary"
                data-testid="btn-edit-bidding-docs"
                prepend-icon="edit"
                size="sm"
                variant="ghost"
                @click="emit('edit-bidding-docs')"
              >
                Editar Documentos
              </UiButton>
            </div>
          </template>
          <UiRow class="px-2 pb-2 mt-2">
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Processo Oficial</div>
              <div class="text-body-1 font-weight-bold text-primary">
                {{ demand?.process_number || 'Aguardando autuação' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Processo Interno</div>
              <div class="text-body-1 font-weight-medium">
                {{ demand?.internal_process_number || '-' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">ID PCA</div>
              <div class="text-body-1 font-weight-medium">
                {{ demand?.id_pca || '-' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Tipo</div>
              <div class="text-body-1 font-weight-medium">
                {{ demand?.type === 'consumption' ? 'Consumo' : 'Permanente' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Modalidade</div>
              <div class="text-body-1 font-weight-medium d-flex align-center ga-1">
                <span>{{ formatDemandModality(demand?.modality) }}</span>
                <UiChip
                  v-if="demandClassCeilingCheck.isExceeded && demand?.modality !== 'bidding'"
                  color="warning"
                  size="xs"
                  title="Teto anual por classe excedido: Dispensa indisponível"
                  variant="soft"
                >
                  Acima do teto
                </UiChip>
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Nº da Contratação</div>
              <div class="text-body-1 font-weight-medium">
                {{ demand?.contract_number || '-' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Nº SIAFEM</div>
              <div class="text-body-1 font-weight-medium">
                {{ demand?.siafem_number || '-' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Programa de Trabalho</div>
              <div class="text-body-1 font-weight-medium d-flex align-center ga-1">
                <span>{{ resolvedBudgetCodes.workProgram }}</span>
                <UiChip
                  v-if="demand?.work_program"
                  color="warning"
                  size="xs"
                  title="Código personalizado (exceção)"
                  variant="soft"
                >
                  Exceção
                </UiChip>
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">PTRES</div>
              <div class="text-body-1 font-weight-medium d-flex align-center ga-1">
                <span>{{ resolvedBudgetCodes.ptres }}</span>
                <UiChip
                  v-if="demand?.ptres"
                  color="warning"
                  size="xs"
                  title="Código personalizado (exceção)"
                  variant="soft"
                >
                  Exceção
                </UiChip>
              </div>
            </UiCol>
            <UiCol cols="12">
              <UiAlert
                v-if="isPlanningIncomplete"
                class="mt-2 text-caption"
                size="sm"
                type="warning"
                variant="soft"
              >
                <div class="d-flex flex-wrap align-center justify-space-between ga-2">
                  <span>
                    Para avançar para a próxima etapa, preencha os campos pendentes:
                    <strong>{{ missingPlanningFields.join(', ') }}</strong
                    >.
                  </span>
                  <UiButton
                    v-if="canWorkOnDemand"
                    color="warning"
                    prepend-icon="edit"
                    size="xs"
                    variant="solid"
                    @click="emit('edit-planning')"
                  >
                    Preencher agora
                  </UiButton>
                </div>
              </UiAlert>
            </UiCol>
          </UiRow>
        </UiCard>

        <!-- Dados da Disputa -->
        <UiCard
          v-if="demand?.status !== 'planning' && demand?.status !== 'quotation'"
          class="mb-4"
          variant="outline"
        >
          <template #header>
            <div class="d-flex align-center w-100">
              <UiIcon class="mr-2 text-primary" left name="fileText" />
              <span>Dados do Aviso de Contratação e Disputa</span>
              <UiSpacer />
              <UiButton
                v-if="
                  canWorkOnDemand &&
                  (demand?.status === 'bidding_notice' || demand?.status === 'dispute')
                "
                color="primary"
                prepend-icon="edit"
                size="sm"
                variant="ghost"
                @click="emit('edit-bidding-notice')"
              >
                Editar
              </UiButton>
            </div>
          </template>
          <UiRow class="px-2 pb-2 mt-2">
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Aviso de Contratação</div>
              <div class="text-body-1 font-weight-medium">
                {{ demand?.bidding_notice_number || '-' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Nº Disputa</div>
              <div class="text-body-1">
                {{ demand?.dispute_number || '-' }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Data da Disputa</div>
              <div class="text-body-1">
                {{
                  demand?.dispute_date
                    ? new Date(demand.dispute_date).toLocaleDateString('pt-BR', {
                        timeZone: 'UTC',
                      })
                    : '-'
                }}
              </div>
            </UiCol>
            <UiCol cols="12" md="4" sm="6">
              <div class="text-caption text-grey">Abertura de Ofertas</div>
              <div class="text-body-1">
                {{
                  demand?.offer_opening_date
                    ? new Date(demand.offer_opening_date).toLocaleString([], {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : '-'
                }}
              </div>
            </UiCol>
          </UiRow>
        </UiCard>
      </UiCol>

      <!-- Responsáveis -->
      <UiCol class="mt-4 mt-md-0" cols="12" md="4">
        <UiCard class="mb-4" variant="outline">
          <template #header>
            <div class="d-flex align-center w-100">
              <UiIcon class="mr-2 text-primary" left name="userOutline" />
              <span class="font-weight-semibold">Responsáveis</span>
              <UiSpacer />
              <UiButton
                v-if="canWorkOnDemand"
                icon="add"
                size="xs"
                variant="ghost"
                @click="emit('open-responsible-modal')"
              />
            </div>
          </template>
          <UiList class="bg-transparent pa-2" size="sm">
            <UiListItem
              v-for="(resp, idx) in responsibles"
              :key="resp?.user_id || idx"
              class="px-0"
            >
              <template #prepend>
                <UiAvatar class="text-caption text-white" color="primary" size="32">
                  <UiImg
                    v-if="resp?.profiles?.avatar_url"
                    :alt="resp?.profiles?.name || 'Responsável'"
                    class="rounded-circle"
                    cover
                    :src="resp.profiles.avatar_url"
                  />
                  <span v-else>{{ (resp?.profiles?.name || 'U').charAt(0).toUpperCase() }}</span>
                </UiAvatar>
              </template>
              <UiListItemTitle class="text-body-2">{{
                resp?.profiles?.name || 'Usuário Desconhecido'
              }}</UiListItemTitle>
              <template #append>
                <UiButton
                  v-if="isAdmin"
                  color="error"
                  icon="close"
                  size="xs"
                  variant="ghost"
                  @click="emit('remove-responsible', resp?.user_id || '')"
                />
              </template>
            </UiListItem>
            <UiListItem v-if="!responsibles?.length" class="px-0">
              <UiListItemTitle class="text-caption text-grey"
                >Nenhum responsável definido.</UiListItemTitle
              >
            </UiListItem>
          </UiList>
        </UiCard>
      </UiCol>
    </UiRow>
  </div>
</template>
