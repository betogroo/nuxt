<script setup lang="ts">
  import { computed } from 'vue'
  import type { DemandContractingNoticeRow } from '~/composables/useContractingNotices'
  import type { DemandEtpRow } from '~/composables/useEtps'
  import type { DemandTrRow } from '~/composables/useTrs'
  import { formatDate } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'

  const props = defineProps<{
    demand: {
      modality?: 'dispensation' | 'bidding' | string | null
      dfd_number?: string | null
      reserve_note_number?: string | null
      risk_matrix_number?: string | null
    } | null
    demandEtp: DemandEtpRow | null
    demandTr: DemandTrRow | null
    demandContractingNotice?: DemandContractingNoticeRow | null
    productsCount: number
    canWorkOnDemand: boolean
  }>()

  const emit = defineEmits<{
    (
      e:
        | 'create-etp'
        | 'create-tr'
        | 'create-contracting-notice'
        | 'edit-bidding-docs'
        | 'open-tables-hub',
    ): void
  }>()

  const isBiddingModality = computed(() => props.demand?.modality === 'bidding')
</script>

<template>
  <div data-testid="demand-documents-tab">
    <!-- Documentos com Gerador Próprio (ETP, TR e Aviso de Contratação / Edital) -->
    <UiRow class="mb-4">
      <UiCol cols="12" md="4">
        <UiCard class="pa-5 h-100" elevation="1" variant="outline">
          <div class="d-flex align-center justify-space-between mb-3 flex-wrap ga-2">
            <div class="d-flex align-center ga-2">
              <UiIcon color="primary" name="document" size="22" />
              <div>
                <div class="text-subtitle-1 font-weight-bold">Estudo Técnico Preliminar (ETP)</div>
                <div class="text-caption text-grey">Documento gerador em 16 seções</div>
              </div>
            </div>
            <UiChip
              v-if="demandEtp"
              :color="demandEtp.status === 'completed' ? 'success' : 'warning'"
              size="xs"
            >
              {{ demandEtp.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
            </UiChip>
          </div>

          <div v-if="demandEtp" class="mt-2" data-testid="demand-etp-number">
            <div class="text-h6 font-weight-bold text-primary mb-1">
              ETP {{ demandEtp.etp_number }}
            </div>
            <div v-if="demandEtp.issue_date" class="text-caption text-grey mb-4">
              Emitido em {{ formatDate(demandEtp.issue_date) }}
            </div>
            <UiButton
              color="primary"
              data-testid="demand-etp-link"
              prepend-icon="document"
              size="sm"
              :to="APP_ROUTES.etps.detail(demandEtp.id)"
            >
              Abrir ETP
            </UiButton>
          </div>

          <div v-else class="mt-2" data-testid="demand-etp-number">
            <p class="text-body-2 text-grey mb-3">
              Nenhum Estudo Técnico Preliminar vinculado a esta demanda.
            </p>
            <div v-if="canWorkOnDemand" class="d-flex flex-column align-start ga-1">
              <UiButton
                color="primary"
                data-testid="btn-create-demand-etp"
                :disabled="productsCount === 0"
                prepend-icon="plus"
                size="sm"
                variant="outline"
                @click="emit('create-etp')"
              >
                Criar ETP
              </UiButton>
              <span v-if="productsCount === 0" class="text-caption text-grey">
                Adicione ao menos 1 produto para criar o ETP
              </span>
            </div>
          </div>
        </UiCard>
      </UiCol>

      <UiCol cols="12" md="4">
        <UiCard class="pa-5 h-100" elevation="1" variant="outline">
          <div class="d-flex align-center justify-space-between mb-3 flex-wrap ga-2">
            <div class="d-flex align-center ga-2">
              <UiIcon color="indigo" name="document" size="22" />
              <div>
                <div class="text-subtitle-1 font-weight-bold">Termo de Referência (TR)</div>
                <div class="text-caption text-grey">
                  Documento gerador com especificações técnicas
                </div>
              </div>
            </div>
            <UiChip
              v-if="demandTr"
              :color="demandTr.status === 'completed' ? 'success' : 'warning'"
              size="xs"
            >
              {{ demandTr.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
            </UiChip>
          </div>

          <div v-if="demandTr" class="mt-2" data-testid="demand-tr-number">
            <div class="text-h6 font-weight-bold text-primary mb-1">
              TR {{ demandTr.tr_number }}
            </div>
            <div v-if="demandTr.issue_date" class="text-caption text-grey mb-4">
              Emitido em {{ formatDate(demandTr.issue_date) }}
            </div>
            <UiButton
              color="primary"
              data-testid="demand-tr-link"
              prepend-icon="document"
              size="sm"
              :to="APP_ROUTES.trs.detail(demandTr.id)"
            >
              Abrir TR
            </UiButton>
          </div>

          <div v-else class="mt-2" data-testid="demand-tr-number">
            <p class="text-body-2 text-grey mb-3">
              Nenhum Termo de Referência vinculado a esta demanda.
            </p>
            <div v-if="canWorkOnDemand" class="d-flex flex-column align-start ga-1">
              <UiButton
                color="primary"
                data-testid="btn-create-demand-tr"
                :disabled="productsCount === 0"
                prepend-icon="plus"
                size="sm"
                variant="outline"
                @click="emit('create-tr')"
              >
                Criar TR
              </UiButton>
              <span v-if="productsCount === 0" class="text-caption text-grey">
                Adicione ao menos 1 produto para criar o TR
              </span>
            </div>
          </div>
        </UiCard>
      </UiCol>

      <UiCol cols="12" md="4">
        <UiCard
          v-if="isBiddingModality"
          class="pa-5 h-100"
          data-testid="demand-bidding-edital-card"
          elevation="1"
          variant="outline"
        >
          <div class="d-flex align-center justify-space-between mb-3 flex-wrap ga-2">
            <div class="d-flex align-center ga-2">
              <UiIcon color="blue-grey" name="document" size="22" />
              <div>
                <div class="text-subtitle-1 font-weight-bold">Edital de Licitação (Pregão)</div>
                <div class="text-caption text-grey">
                  Substitui o Aviso de Contratação na modalidade Pregão
                </div>
              </div>
            </div>
            <UiChip color="info" size="xs" variant="soft">Em breve</UiChip>
          </div>
          <p class="text-body-2 text-grey mt-2 mb-0">
            Demandas de <strong>Pregão</strong> não possuem Aviso de Contratação Direta. O gerador
            de <strong>Edital</strong> será desenvolvido futuramente.
          </p>
        </UiCard>

        <UiCard
          v-else
          class="pa-5 h-100"
          data-testid="demand-contracting-notice-card"
          elevation="1"
          variant="outline"
        >
          <div class="d-flex align-center justify-space-between mb-3 flex-wrap ga-2">
            <div class="d-flex align-center ga-2">
              <UiIcon color="teal" name="document" size="22" />
              <div>
                <div class="text-subtitle-1 font-weight-bold">Aviso de Contratação Direta</div>
                <div class="text-caption text-grey">Documento gerador da Dispensa Eletrônica</div>
              </div>
            </div>
            <UiChip
              v-if="demandContractingNotice"
              :color="demandContractingNotice.status === 'completed' ? 'success' : 'warning'"
              size="xs"
            >
              {{ demandContractingNotice.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
            </UiChip>
          </div>

          <div
            v-if="demandContractingNotice"
            class="mt-2"
            data-testid="demand-contracting-notice-number"
          >
            <div class="text-h6 font-weight-bold text-primary mb-1">
              Aviso {{ demandContractingNotice.notice_number }}
            </div>
            <div v-if="demandContractingNotice.issue_date" class="text-caption text-grey mb-4">
              Emitido em {{ formatDate(demandContractingNotice.issue_date) }}
            </div>
            <UiButton
              color="primary"
              data-testid="demand-contracting-notice-link"
              prepend-icon="document"
              size="sm"
              :to="APP_ROUTES.contractingNotices.detail(demandContractingNotice.id)"
            >
              Abrir Aviso
            </UiButton>
          </div>

          <div v-else class="mt-2" data-testid="demand-contracting-notice-number">
            <p class="text-body-2 text-grey mb-3">
              Nenhum Aviso de Contratação Direta vinculado a esta demanda.
            </p>
            <div v-if="canWorkOnDemand" class="d-flex flex-column align-start ga-1">
              <UiButton
                color="primary"
                data-testid="btn-create-demand-contracting-notice"
                :disabled="productsCount === 0"
                prepend-icon="plus"
                size="sm"
                variant="outline"
                @click="emit('create-contracting-notice')"
              >
                Criar Aviso
              </UiButton>
              <span v-if="productsCount === 0" class="text-caption text-grey">
                Adicione ao menos 1 produto para criar o Aviso
              </span>
            </div>
          </div>
        </UiCard>
      </UiCol>
    </UiRow>

    <!-- Demais Documentos da Contratação -->
    <UiCard class="mb-4" elevation="1" variant="outline">
      <template #header>
        <div class="d-flex align-center justify-space-between w-100 flex-wrap ga-2">
          <div class="d-flex align-center ga-2">
            <UiIcon color="primary" name="recordsList" size="20" />
            <span class="text-subtitle-1 font-weight-bold"> Demais Documentos da Contratação </span>
          </div>
          <UiButton
            v-if="canWorkOnDemand"
            color="primary"
            data-testid="btn-edit-bidding-docs-tab"
            prepend-icon="pencil"
            size="xs"
            variant="outline"
            @click="emit('edit-bidding-docs')"
          >
            Editar Documentos
          </UiButton>
        </div>
      </template>

      <UiRow>
        <UiCol cols="12" md="4" sm="6">
          <div class="text-caption text-grey">DFD (Doc. Formalização de Demanda)</div>
          <div class="text-body-1 font-weight-medium" data-testid="demand-dfd-number">
            {{ demand?.dfd_number || '-' }}
          </div>
        </UiCol>
        <UiCol cols="12" md="4" sm="6">
          <div class="text-caption text-grey">Nota de Reserva</div>
          <div class="text-body-1 font-weight-medium" data-testid="demand-reserve-note-number">
            {{ demand?.reserve_note_number || '-' }}
          </div>
        </UiCol>
        <UiCol cols="12" md="4" sm="6">
          <div class="text-caption text-grey">Matriz de Risco (MR)</div>
          <div class="text-body-1 font-weight-medium" data-testid="demand-risk-matrix-number">
            {{ demand?.risk_matrix_number || '-' }}
          </div>
        </UiCol>
      </UiRow>
    </UiCard>

    <!-- Acesso Rápido: Hub de Tabelas -->
    <UiCard elevation="1" variant="outline">
      <div class="pa-4 d-flex align-center justify-space-between flex-wrap ga-3">
        <div>
          <div class="text-subtitle-2 font-weight-bold">
            Tabelas e Relatórios da Fase Preparatória
          </div>
          <div class="text-caption text-grey">
            Gere a tabela consolidada do Termo de Referência, Saldo por Classe (Art. 75, II) e
            Intervalos de Lances.
          </div>
        </div>
        <UiButton
          color="primary"
          data-testid="btn-open-tables-hub-from-docs"
          :disabled="productsCount === 0"
          prepend-icon="recordsList"
          size="sm"
          variant="outline"
          @click="emit('open-tables-hub')"
        >
          Abrir Hub de Tabelas
        </UiButton>
      </div>
    </UiCard>
  </div>
</template>
