<script setup lang="ts">
  import type { ElectionStatus } from '~/types/election'
  import type { CandidateTallyItem, ElectionTallySummary } from '~/types/election-vote'

  defineProps<{
    electionStatus: ElectionStatus
    tally: ElectionTallySummary
  }>()

  const emit = defineEmits<{
    (e: 'open-report', type: 'initial' | 'final'): void
  }>()

  const formatPct = (val: number): string =>
    `${Number(val || 0)
      .toFixed(2)
      .replace('.', ',')}%`

  const rankingTableHeaders: Array<{
    text: string
    value: string
    align?: 'left' | 'center' | 'right'
    width?: string | number
  }> = [
    { text: 'Classificação', value: 'rank', align: 'center', width: 120 },
    { text: 'Foto', value: 'photo', align: 'center', width: 80 },
    { text: 'Número', value: 'candidate_number', width: 100 },
    { text: 'Candidato', value: 'name' },
    { text: 'Votos', value: 'votesCount', align: 'right', width: 120 },
    { text: 'Porcentagem', value: 'percentage', align: 'right', width: 190 },
  ]
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between mb-4 ga-3">
      <div>
        <h3 class="text-subtitle-1 font-weight-bold mb-1">
          Boletim de Urna e Totalização de Votos
        </h3>
        <p class="text-caption text-medium-emphasis mb-0">
          Contagem de votos nominais, porcentagens, fotos, classificação e emissão de relatórios
          oficiais.
        </p>
      </div>
      <div class="d-flex align-center ga-2">
        <UiButton
          color="info"
          prepend-icon="printer"
          size="sm"
          variant="soft"
          @click="emit('open-report', 'initial')"
        >
          Relatório Inicial (Zerésima)
        </UiButton>
        <UiButton
          v-if="electionStatus === 'tallying' || electionStatus === 'finished'"
          color="primary"
          prepend-icon="document"
          size="sm"
          variant="solid"
          @click="emit('open-report', 'final')"
        >
          Emitir Relatório Final de Apuração
        </UiButton>
      </div>
    </div>

    <UiAlert
      v-if="electionStatus === 'awaiting_release' || electionStatus === 'released'"
      title="Apuração Indisponível no Momento"
      type="info"
      variant="soft"
    >
      Os resultados da apuração serão computados e exibidos assim que a fase de votação for
      concluída e a apuração for iniciada. Antes de iniciar a votação, você pode emitir o
      <strong>Relatório Inicial (Zerésima)</strong> para comprovar a condição inicial da urna.
    </UiAlert>

    <div v-else>
      <UiRow class="g-4 mb-5">
        <UiCol cols="12" sm="3">
          <UiStatCard
            color="success"
            highlight
            icon="checkCircle"
            label="Votos Válidos"
            :subtitle="`${formatPct(tally.validPercentage)} do total`"
            :value="tally.validVotes"
            value-color="success"
            value-size="xl"
          />
        </UiCol>
        <UiCol cols="12" sm="3">
          <UiStatCard
            color="primary"
            highlight
            icon="document"
            label="Votos em Branco"
            :subtitle="`${formatPct(tally.blankPercentage)} do total`"
            :value="tally.blankVotes"
            value-color="primary"
            value-size="xl"
          />
        </UiCol>
        <UiCol cols="12" sm="3">
          <UiStatCard
            color="warning"
            highlight
            icon="closeCircle"
            label="Votos Nulos"
            :subtitle="`${formatPct(tally.nullPercentage)} do total`"
            :value="tally.nullVotes"
            value-color="warning"
            value-size="xl"
          />
        </UiCol>
        <UiCol cols="12" sm="3">
          <UiStatCard
            color="info"
            icon="vote"
            label="Total de Votantes"
            subtitle="100,00% computados"
            :value="tally.totalVotes"
            value-size="xl"
          />
        </UiCol>
      </UiRow>

      <h4 class="text-subtitle-2 font-weight-bold text-uppercase text-primary mb-3">
        Ordem de Classificação dos Candidatos
      </h4>
      <UiCard class="mb-4" variant="outline">
        <UiTable
          density="comfortable"
          :headers="rankingTableHeaders"
          :items="tally.candidatesRanking as unknown as Record<string, unknown>[]"
        >
          <template #item-rank="{ item }">
            <UiChip
              class="font-weight-bold"
              :color="(item as unknown as CandidateTallyItem).rank === 1 ? 'warning' : 'secondary'"
              size="sm"
              :variant="(item as unknown as CandidateTallyItem).rank === 1 ? 'solid' : 'soft'"
            >
              {{ (item as unknown as CandidateTallyItem).rank }}º Lugar
            </UiChip>
          </template>
          <template #item-photo="{ item }">
            <div class="py-1">
              <UiAvatar color="primary" size="44">
                <img
                  :alt="(item as unknown as CandidateTallyItem).candidate.name"
                  class="w-100 h-100 object-cover"
                  :src="
                    (item as unknown as CandidateTallyItem).candidate.photo_url ||
                    'https://picsum.photos/seed/' +
                      (item as unknown as CandidateTallyItem).candidate.candidate_number +
                      '/300/300'
                  "
                />
              </UiAvatar>
            </div>
          </template>
          <template #item-candidate_number="{ item }">
            <UiChip color="primary" label size="sm" variant="outlined">
              Nº {{ (item as unknown as CandidateTallyItem).candidate.candidate_number }}
            </UiChip>
          </template>
          <template #item-name="{ item }">
            <span class="font-weight-bold">{{
              (item as unknown as CandidateTallyItem).candidate.name
            }}</span>
          </template>
          <template #item-votesCount="{ item }">
            <span class="font-weight-bold text-body-1">
              {{ (item as unknown as CandidateTallyItem).votesCount }} voto(s)
            </span>
          </template>
          <template #item-percentage="{ item }">
            <div class="font-weight-bold text-primary">
              {{ formatPct((item as unknown as CandidateTallyItem).percentageOfValid) }}
              dos válidos
            </div>
            <div class="text-caption text-medium-emphasis">
              {{ formatPct((item as unknown as CandidateTallyItem).percentageOfTotal) }}
              do total
            </div>
          </template>
          <template #empty>
            <UiEmptyState
              compact
              icon="usersGroup"
              title="Nenhum candidato registrado nesta eleição."
            />
          </template>
        </UiTable>
      </UiCard>

      <UiAlert type="success" variant="soft">
        <div class="d-flex flex-wrap align-center justify-space-between ga-2">
          <span>
            Boletim de urna consolidado e pronto para impressão e assinatura da comissão eleitoral.
          </span>
          <UiButton
            color="success"
            prepend-icon="printer"
            size="sm"
            variant="solid"
            @click="emit('open-report', 'final')"
          >
            Visualizar / Imprimir Relatório Final
          </UiButton>
        </div>
      </UiAlert>
    </div>
  </div>
</template>

<style scoped>
  .object-cover {
    object-fit: cover;
  }
</style>
