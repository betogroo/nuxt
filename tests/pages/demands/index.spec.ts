import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import DemandsIndexPage from '~/pages/demands/index.vue'

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useRoute', () => () => ({ query: {} }))
mockNuxtImport('useRouter', () => () => ({ replace: vi.fn(), push: vi.fn() }))
mockNuxtImport('useAsyncData', () => () => ({
  data: ref([]),
  pending: ref(false),
  refresh: vi.fn(),
}))

const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()
mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  error: toastErrorMock,
  info: vi.fn(),
  warning: vi.fn(),
}))

const createDemandMock = vi.fn().mockResolvedValue({ id: 'new-dem-1' })
const deleteDemandMock = vi.fn().mockResolvedValue({})
const fetchDemandsMock = vi.fn().mockResolvedValue({
  data: [
    {
      id: 'dem-1',
      name: 'Demanda Material de Escritório',
      type: 'consumption',
      status: 'planning',
      user_id: 'user-123',
      process_number: '058.001/2026',
      internal_process_number: 'INT-001',
    },
  ],
  count: 1,
})

mockNuxtImport('useDemands', () => () => ({
  fetchDemands: fetchDemandsMock,
  createDemand: createDemandMock,
  updateDemand: vi.fn().mockResolvedValue({}),
  deleteDemand: deleteDemandMock,
  restoreDemand: vi.fn().mockResolvedValue({}),
}))

const canEditDemandMock = vi.fn().mockReturnValue(true)
const canDeleteDemandMock = vi.fn().mockReturnValue(true)
mockNuxtImport('usePermissions', () => () => ({
  isAdmin: ref(true),
  canEditDemand: canEditDemandMock,
  canDeleteDemand: canDeleteDemandMock,
}))

mockNuxtImport('useProfile', () => () => ({
  profile: ref({ id: 'user-123', role: 'admin' }),
}))

describe('Demands Index Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders successfully with shallowMount', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          PageHeader: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiSpacer: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
        },
      },
    })

    expect(wrapper.exists()).toBe(true)
  })

  it('opens delete modal and sets demandToDelete correctly', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          PageHeader: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiSpacer: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      openDeleteModal: (demand: Record<string, unknown>) => void
      closeDeleteModal: () => void
      isDeleteModalOpen: boolean
      demandToDelete: Record<string, unknown> | null
    }

    const testDemand = {
      id: 'dem-1',
      name: 'Demanda de Teste',
      process_number: '123/2026',
    }

    vm.openDeleteModal(testDemand)
    expect(vm.isDeleteModalOpen).toBe(true)
    expect(vm.demandToDelete).toEqual(testDemand)

    vm.closeDeleteModal()
    expect(vm.isDeleteModalOpen).toBe(false)
    expect(vm.demandToDelete).toBeNull()
  })

  it('handleConfirmDelete calls deleteDemand and shows success toast', async () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          PageHeader: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiSpacer: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      openDeleteModal: (demand: Record<string, unknown>) => void
      handleConfirmDelete: () => Promise<void>
      isDeleteModalOpen: boolean
      isDeleting: boolean
      demandToDelete: Record<string, unknown> | null
    }

    const testDemand = {
      id: 'dem-99',
      name: 'Demanda para Excluir',
    }

    vm.openDeleteModal(testDemand)
    await vm.handleConfirmDelete()

    expect(deleteDemandMock).toHaveBeenCalledWith('dem-99')
    expect(toastSuccessMock).toHaveBeenCalledWith(
      expect.stringContaining('Demanda "Demanda para Excluir" excluída com sucesso!'),
    )
    expect(vm.isDeleteModalOpen).toBe(false)
    expect(vm.demandToDelete).toBeNull()
  })

  it('checks canDelete correctly via usePermissions', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          PageHeader: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiSpacer: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      canDelete: (demand: Record<string, unknown>) => boolean
    }

    const testDemand = { id: 'dem-1', user_id: 'user-123' }
    expect(vm.canDelete(testDemand)).toBe(true)
    expect(canDeleteDemandMock).toHaveBeenCalledWith(testDemand)
  })

  it('manages hideCompleted filter and clears it on clearAllFilters', async () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          PageHeader: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiSpacer: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      hideCompleted: boolean
      hasActiveFilters: boolean
      clearAllFilters: () => void
      toggleStatusFilter: (target: string | null) => void
      statusFilter: string | null
    }

    expect(vm.hideCompleted).toBe(false)
    expect(vm.hasActiveFilters).toBe(false)

    vm.hideCompleted = true
    expect(vm.hasActiveFilters).toBe(true)

    // Turning on status completed turns off hideCompleted
    vm.toggleStatusFilter('completed')
    expect(vm.statusFilter).toBe('completed')
    expect(vm.hideCompleted).toBe(false)

    vm.hideCompleted = true
    vm.clearAllFilters()
    expect(vm.hideCompleted).toBe(false)
    expect(vm.hasActiveFilters).toBe(false)
  })

  it('allows filling bidding document fields when creating a new bidding demand', async () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          PageHeader: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiSpacer: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
          DemandCeilingStatusAlert: true,
          DemandBiddingDocumentsFields: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      modal: { open: (item?: Record<string, unknown>) => void }
      name: string
      type: 'consumption' | 'permanent'
      modality: 'dispensation' | 'bidding'
      dfdNumber: string
      reserveNoteNumber: string
      riskMatrixNumber: string
      saveDemand: () => Promise<void>
    }

    vm.modal.open()
    vm.name = 'Pregão Novo'
    vm.type = 'consumption'
    vm.modality = 'bidding'
    vm.dfdNumber = '00012/2026'
    vm.reserveNoteNumber = '2026nr00045'
    vm.riskMatrixNumber = '00003/2026'
    await wrapper.vm.$nextTick()

    await vm.saveDemand()
    await flushPromises()
    expect(vm.errors).toEqual({})

    expect(createDemandMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Pregão Novo',
        modality: 'bidding',
        dfd_number: '00012/2026',
        reserve_note_number: '2026NR00045',
        risk_matrix_number: '00003/2026',
      }),
    )

    createDemandMock.mockClear()
    vm.modal.open()
    vm.name = 'Dispensa Nova'
    vm.type = 'consumption'
    vm.modality = 'dispensation'
    vm.dfdNumber = '00021/2026'
    vm.reserveNoteNumber = '2026nr00099'
    vm.riskMatrixNumber = '00024/2026'
    await wrapper.vm.$nextTick()

    await vm.saveDemand()
    await flushPromises()

    expect(createDemandMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Dispensa Nova',
        modality: 'dispensation',
        dfd_number: '00021/2026',
        reserve_note_number: '2026NR00099',
        risk_matrix_number: '00024/2026',
      }),
    )
  })

  it('renders unified stage tabs bar and toggles statusFilter on tab click', async () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: {
        stubs: {
          UiPageHeader: true,
          UiMenu: true,
          UiList: true,
          UiListItem: true,
          UiCard: true,
          UiIcon: true,
          UiChip: true,
          UiInput: true,
          UiSelect: true,
          UiDivider: true,
          UiActionButton: true,
          UiButton: true,
          UiTable: true,
          UiPagination: true,
          UiModal: true,
          UiAlert: true,
          UiSwitch: true,
          NuxtLink: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      statusFilter: string | null
    }

    expect(wrapper.find('[data-testid="demands-stage-tabs"]').exists()).toBe(true)
    const planningTab = wrapper.find('[data-testid="tab-stage-planning"]')
    expect(planningTab.exists()).toBe(true)

    await planningTab.trigger('click')
    expect(vm.statusFilter).toBe('planning')
    expect(planningTab.classes()).toContain('demands-stage-tab--active')

    const allTab = wrapper.find('[data-testid="tab-stage-all"]')
    await allTab.trigger('click')
    expect(vm.statusFilter).toBeNull()
    expect(allTab.classes()).toContain('demands-stage-tab--active')
  })
})
