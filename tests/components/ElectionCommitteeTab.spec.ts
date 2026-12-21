import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import ElectionCommitteeTab from '~/components/elections/ElectionCommitteeTab.vue'

const addCommitteeMemberMock = vi.fn().mockResolvedValue({})
const updateCommitteeMemberMock = vi.fn().mockResolvedValue({})
const deleteCommitteeMemberMock = vi.fn().mockResolvedValue(undefined)
const toastSuccessMock = vi.fn()
const toastWarningMock = vi.fn()
const toastErrorMock = vi.fn()

mockNuxtImport('useElectionCommittee', () => () => ({
  addCommitteeMember: addCommitteeMemberMock,
  updateCommitteeMember: updateCommitteeMemberMock,
  deleteCommitteeMember: deleteCommitteeMemberMock,
}))

mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  warning: toastWarningMock,
  error: toastErrorMock,
}))

const stubs = {
  UiButton: true,
  UiCard: { template: '<div><slot /></div>' },
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiInput: true,
  UiProgressCircular: true,
  UiEmptyState: true,
  UiTable: true,
  UiChip: true,
  UiActionButton: true,
  UiModal: { template: '<div><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div><slot /></div>' },
}

describe('ElectionCommitteeTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('adds, edits, and removes committee members emitting refresh', async () => {
    const member = {
      id: 'mem-1',
      election_id: 'el-1',
      name: 'Maria Silva',
      role_name: 'Presidente',
      sort_order: 1,
      created_at: '2026-10-01T10:00:00Z',
    }

    const wrapper = shallowMount(ElectionCommitteeTab, {
      props: {
        electionId: 'el-1',
        electionStatus: 'awaiting_release',
        members: [member],
        canManage: true,
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      committeeFormName: string
      committeeFormRole: string
      handleSaveCommitteeMember: () => Promise<void>
      openEditModal: (m: typeof member) => void
      editFormName: string
      editFormRole: string
      handleSaveEditCommitteeMember: () => Promise<void>
      openDeleteModal: (m: typeof member) => void
      handleConfirmDeleteCommitteeMember: () => Promise<void>
    }

    vm.committeeFormName = 'João Souza'
    vm.committeeFormRole = 'Secretário'
    await vm.handleSaveCommitteeMember()
    await flushPromises()

    expect(addCommitteeMemberMock).toHaveBeenCalledWith({
      election_id: 'el-1',
      name: 'João Souza',
      role_name: 'Secretário',
      sort_order: 2,
    })

    vm.openEditModal(member)
    vm.editFormRole = 'Presidente Titular'
    await vm.handleSaveEditCommitteeMember()
    await flushPromises()

    expect(updateCommitteeMemberMock).toHaveBeenCalledWith('mem-1', {
      name: 'Maria Silva',
      role_name: 'Presidente Titular',
    })

    vm.openDeleteModal(member)
    await vm.handleConfirmDeleteCommitteeMember()
    await flushPromises()

    expect(deleteCommitteeMemberMock).toHaveBeenCalledWith('mem-1', 'Maria Silva')
    expect(wrapper.emitted('refresh')).toHaveLength(3)
  })
})
