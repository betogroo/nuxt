import { shallowMount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import ElectionVotersTab, {
  type ElectionVoterWithAttendanceAndVote,
} from '~/components/elections/ElectionVotersTab.vue'

const mockVoters: ElectionVoterWithAttendanceAndVote[] = [
  {
    id: 'v-1',
    name: 'Bruno Alves Alves',
    voter_registration_number: '100599',
    is_active: true,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
    deleted_at: null,
    hasVoted: false,
    votedAt: null,
    ballotBoxId: null,
    isBlank: false,
    isNull: false,
    candidateName: null,
    candidateNumber: null,
  },
  {
    id: 'v-2',
    name: 'Carla Mendes',
    voter_registration_number: '200888',
    is_active: true,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
    deleted_at: null,
    hasVoted: true,
    votedAt: '2026-10-30T10:15:00Z',
    ballotBoxId: 'box-1',
    isBlank: false,
    isNull: false,
    candidateName: 'Chapa Renovação',
    candidateNumber: '10',
  },
]

const stubs = {
  UiButton: true,
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiStatCard: true,
  UiCard: { template: '<div><slot /></div>' },
  UiInput: true,
  UiTable: true,
  UiChip: true,
  UiIcon: true,
  UiEmptyState: true,
}

describe('ElectionVotersTab', () => {
  it('filters voters by search term and attendance filter', () => {
    const wrapper = shallowMount(ElectionVotersTab, {
      props: {
        voters: mockVoters,
        totalVotersCount: 2,
        votedVotersCount: 1,
        pendingVotersCount: 1,
        turnoutPercentage: 50,
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      votersSearch: string
      votersFilter: 'all' | 'voted' | 'pending'
      filteredVoters: ElectionVoterWithAttendanceAndVote[]
    }

    expect(vm.filteredVoters).toHaveLength(2)

    vm.votersSearch = '100599'
    expect(vm.filteredVoters).toHaveLength(1)
    expect(vm.filteredVoters[0]?.name).toBe('Bruno Alves Alves')

    vm.votersSearch = 'NonExistent'
    expect(vm.filteredVoters).toHaveLength(0)

    vm.votersSearch = ''
    vm.votersFilter = 'voted'
    expect(vm.filteredVoters).toHaveLength(1)
    expect(vm.filteredVoters[0]?.name).toBe('Carla Mendes')
  })

  it('includes vote column header when election is not anonymous', () => {
    const wrapper = shallowMount(ElectionVotersTab, {
      props: {
        voters: mockVoters,
        isAnonymous: false,
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      votersTableHeaders: Array<{ value: string }>
    }

    expect(vm.votersTableHeaders.some((h) => h.value === 'vote')).toBe(true)
  })
})
