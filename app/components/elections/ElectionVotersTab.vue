<script lang="ts">
  import type { ElectionVoterRow } from '~/types/election-voter'
</script>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { formatDateTime } from '~/utils/formatters'

  export interface ElectionVoterWithAttendanceAndVote extends ElectionVoterRow {
    hasVoted: boolean
    votedAt: string | null
    ballotBoxId: string | null
    isBlank: boolean
    isNull: boolean
    candidateName: string | null
    candidateNumber: string | null
  }

  const props = withDefaults(
    defineProps<{
      voters?: ElectionVoterWithAttendanceAndVote[]
      isAnonymous?: boolean
      totalVotersCount?: number
      votedVotersCount?: number
      pendingVotersCount?: number
      turnoutPercentage?: number
      loading?: boolean
    }>(),
    {
      voters: () => [],
      isAnonymous: true,
      totalVotersCount: 0,
      votedVotersCount: 0,
      pendingVotersCount: 0,
      turnoutPercentage: 0,
      loading: false,
    },
  )

  const emit = defineEmits<{
    (e: 'refresh'): void
  }>()

  const votersSearch = ref('')
  const votersFilter = ref<'all' | 'voted' | 'pending'>('all')

  const filteredVoters = computed<ElectionVoterWithAttendanceAndVote[]>(() => {
    let list = props.voters || []
    const term = votersSearch.value.trim().toLowerCase()
    if (term) {
      list = list.filter(
        (v) =>
          v.name.toLowerCase().includes(term) ||
          v.voter_registration_number.toLowerCase().includes(term),
      )
    }
    if (votersFilter.value === 'voted') {
      list = list.filter((v) => v.hasVoted)
    } else if (votersFilter.value === 'pending') {
      list = list.filter((v) => !v.hasVoted)
    }
    return list
  })

  const votersTableHeaders = computed(() => {
    const headers: Array<{
      text: string
      value: string
      align?: 'left' | 'center' | 'right'
      width?: string | number
    }> = [
      { text: 'Nº do Título', value: 'voter_registration_number', width: 140 },
      { text: 'Nome do Eleitor', value: 'name' },
      { text: 'Comparecimento nesta Eleição', value: 'attendance', align: 'center', width: 220 },
    ]

    if (props.isAnonymous === false) {
      headers.push({ text: 'Voto Registrado', value: 'vote', align: 'center', width: 220 })
    }

    headers.push({ text: 'Situação', value: 'is_active', align: 'center', width: 120 })
    return headers
  })
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between mb-4 ga-3">
      <div>
        <h3 class="text-subtitle-1 font-weight-bold mb-1">
          Eleitores Cadastrados & Comparecimento
        </h3>
        <p class="text-caption text-medium-emphasis mb-0">
          Consulte a relação de eleitores aptos e acompanhe o registro de presença em tempo real.
        </p>
      </div>

      <UiButton
        color="primary"
        :loading="loading"
        prepend-icon="refresh"
        size="sm"
        variant="tonal"
        @click="emit('refresh')"
      >
        Atualizar Lista
      </UiButton>
    </div>

    <!-- Cards de Métricas dos Eleitores -->
    <UiRow class="g-3 mb-4">
      <UiCol cols="12" sm="4">
        <UiStatCard
          color="primary"
          icon="usersGroup"
          label="Total de Eleitores Aptos"
          :value="totalVotersCount"
          value-color="primary"
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiStatCard
          color="success"
          icon="checkCircle"
          label="Compareceram (Votaram)"
          :subtitle="`${turnoutPercentage.toFixed(1)}% de comparecimento`"
          :value="votedVotersCount"
          value-color="success"
        />
      </UiCol>
      <UiCol cols="12" sm="4">
        <UiStatCard
          color="warning"
          icon="clockOutline"
          label="Aguardando Votação"
          :value="pendingVotersCount"
          value-color="warning"
        />
      </UiCol>
    </UiRow>

    <!-- Barra de Busca e Filtros -->
    <UiCard class="pa-3 mb-4" variant="outline">
      <UiRow align="center" class="g-2">
        <UiCol cols="12" md="6">
          <UiInput
            v-model="votersSearch"
            clearable
            density="compact"
            hide-details
            placeholder="Buscar por nome ou nº do título..."
            prepend-inner-icon="search"
            size="sm"
            variant="outline"
          />
        </UiCol>
        <UiCol cols="12" md="6">
          <div class="d-flex align-center justify-md-end ga-2 flex-wrap">
            <UiButton
              :color="votersFilter === 'all' ? 'primary' : 'default'"
              size="xs"
              :variant="votersFilter === 'all' ? 'solid' : 'tonal'"
              @click="votersFilter = 'all'"
            >
              Todos ({{ totalVotersCount }})
            </UiButton>
            <UiButton
              :color="votersFilter === 'voted' ? 'success' : 'default'"
              size="xs"
              :variant="votersFilter === 'voted' ? 'solid' : 'tonal'"
              @click="votersFilter = 'voted'"
            >
              Já Votaram ({{ votedVotersCount }})
            </UiButton>
            <UiButton
              :color="votersFilter === 'pending' ? 'warning' : 'default'"
              size="xs"
              :variant="votersFilter === 'pending' ? 'solid' : 'tonal'"
              @click="votersFilter = 'pending'"
            >
              Pendentes ({{ pendingVotersCount }})
            </UiButton>
          </div>
        </UiCol>
      </UiRow>
    </UiCard>

    <!-- Tabela de Eleitores -->
    <UiCard variant="outline">
      <UiTable
        :headers="votersTableHeaders"
        :items="filteredVoters as unknown as Array<Record<string, unknown>>"
        :loading="loading"
      >
        <template #item-voter_registration_number="{ item }">
          <span class="font-weight-bold text-caption font-monospace">
            {{ (item as unknown as ElectionVoterWithAttendanceAndVote).voter_registration_number }}
          </span>
        </template>

        <template #item-name="{ item }">
          <span class="font-weight-medium">
            {{ (item as unknown as ElectionVoterWithAttendanceAndVote).name }}
          </span>
        </template>

        <template #item-attendance="{ item }">
          <UiChip
            v-if="(item as unknown as ElectionVoterWithAttendanceAndVote).hasVoted"
            color="success"
            label
            size="xs"
            variant="tonal"
          >
            <UiIcon class="mr-1" name="check" size="12" />
            Votou em
            {{ formatDateTime((item as unknown as ElectionVoterWithAttendanceAndVote).votedAt) }}
          </UiChip>
          <UiChip v-else color="warning" label size="xs" variant="tonal">
            <UiIcon class="mr-1" name="clockOutline" size="12" />
            Não votou
          </UiChip>
        </template>

        <template v-if="isAnonymous === false" #item-vote="{ item }">
          <template v-if="(item as unknown as ElectionVoterWithAttendanceAndVote).hasVoted">
            <UiChip
              v-if="(item as unknown as ElectionVoterWithAttendanceAndVote).isBlank"
              color="default"
              label
              size="xs"
              variant="tonal"
            >
              Voto em Branco
            </UiChip>
            <UiChip
              v-else-if="(item as unknown as ElectionVoterWithAttendanceAndVote).isNull"
              color="error"
              label
              size="xs"
              variant="tonal"
            >
              Voto Nulo
            </UiChip>
            <UiChip
              v-else-if="
                (item as unknown as ElectionVoterWithAttendanceAndVote).candidateNumber ||
                (item as unknown as ElectionVoterWithAttendanceAndVote).candidateName
              "
              color="primary"
              label
              size="xs"
              variant="tonal"
            >
              <UiIcon class="mr-1" name="account" size="12" />
              {{ (item as unknown as ElectionVoterWithAttendanceAndVote).candidateNumber }} -
              {{
                (item as unknown as ElectionVoterWithAttendanceAndVote).candidateName || 'Candidato'
              }}
            </UiChip>
            <span v-else class="text-caption text-medium-emphasis">Voto Registrado</span>
          </template>
          <span v-else class="text-caption text-medium-emphasis text-disabled">
            Aguardando voto
          </span>
        </template>

        <template #item-is_active="{ item }">
          <UiChip
            :color="
              (item as unknown as ElectionVoterWithAttendanceAndVote).is_active
                ? 'success'
                : 'error'
            "
            label
            size="xs"
            variant="tonal"
          >
            {{
              (item as unknown as ElectionVoterWithAttendanceAndVote).is_active
                ? 'Ativo'
                : 'Inativo'
            }}
          </UiChip>
        </template>

        <template #empty>
          <UiEmptyState
            compact
            icon="usersGroup"
            :title="
              votersSearch.trim()
                ? 'Nenhum eleitor encontrado para o termo pesquisado.'
                : 'Nenhum eleitor cadastrado no sistema.'
            "
          >
            <UiButton
              v-if="votersSearch.trim() || votersFilter !== 'all'"
              color="secondary"
              prepend-icon="clear"
              size="xs"
              variant="soft"
              @click="
                () => {
                  votersSearch = ''
                  votersFilter = 'all'
                }
              "
            >
              Limpar filtros
            </UiButton>
          </UiEmptyState>
        </template>
      </UiTable>
    </UiCard>
  </div>
</template>
