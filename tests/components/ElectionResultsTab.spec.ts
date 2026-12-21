import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import ElectionResultsTab from '~/components/elections/ElectionResultsTab.vue'
import type { ElectionTallySummary } from '~/types/election-vote'

const mockTally: ElectionTallySummary = {
  totalVotes: 100,
  validVotes: 85,
  blankVotes: 10,
  nullVotes: 5,
  validPercentage: 85,
  blankPercentage: 10,
  nullPercentage: 5,
  candidatesRanking: [
    {
      rank: 1,
      candidate: {
        id: 'c1',
        election_id: 'el-1',
        name: 'Chapa Renovação',
        candidate_number: '10',
        photo_url: null,
        created_at: '2026-10-01T10:00:00Z',
        updated_at: '2026-10-01T10:00:00Z',
        deleted_at: null,
      },
      votesCount: 55,
      percentageOfValid: 64.71,
      percentageOfTotal: 55,
    },
  ],
}

const stubs = {
  UiButton: {
    template: '<button><slot /></button>',
  },
  UiAlert: {
    props: ['title'],
    template: '<div class="ui-alert"><strong>{{ title }}</strong><slot /></div>',
  },
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiStatCard: {
    props: ['label', 'value', 'subtitle'],
    template: '<div class="ui-stat-card">{{ label }}: {{ value }} ({{ subtitle }})</div>',
  },
  UiCard: { template: '<div><slot /></div>' },
  UiTable: {
    props: ['items'],
    template: '<div><slot v-for="item in items" name="item-name" :item="item" /></div>',
  },
  UiChip: { template: '<span><slot /></span>' },
  UiAvatar: { template: '<div><slot /></div>' },
  UiEmptyState: true,
}

describe('ElectionResultsTab', () => {
  it('shows unavailable alert when election is awaiting_release or released', () => {
    const wrapper = mount(ElectionResultsTab, {
      props: {
        electionStatus: 'released',
        tally: mockTally,
      },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('Apuração Indisponível no Momento')
    expect(wrapper.text()).not.toContain('Chapa Renovação')
  })

  it('displays tally summary and emits open-report when finished', async () => {
    const wrapper = mount(ElectionResultsTab, {
      props: {
        electionStatus: 'finished',
        tally: mockTally,
      },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('Votos Válidos: 85')
    expect(wrapper.text()).toContain('Chapa Renovação')

    const finalBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Emitir Relatório Final de Apuração'))
    expect(finalBtn).toBeDefined()
    await finalBtn!.trigger('click')
    expect(wrapper.emitted('open-report')?.[0]).toEqual(['final'])
  })
})
