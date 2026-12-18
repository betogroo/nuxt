import { mount, shallowMount } from '@vue/test-utils'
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
  fetchDemandYears: vi.fn().mockResolvedValue([2026]),
  fetchDemandDashboardSummary: vi.fn().mockResolvedValue({
    totalActive: 1,
    returnsCount: 0,
    byStatus: { planning: 1 },
  }),
}))

const canEditDemandMock = vi.fn().mockReturnValue(true)
const canDeleteDemandMock = vi.fn().mockReturnValue(true)
mockNuxtImport('usePermissions', () => () => ({
  isAdmin: ref(true),
  canEditDemand: canEditDemandMock,
  canDeleteDemand: canDeleteDemandMock,
}))

const commonStubs = {
  UiPageHeader: true,
  UiMenu: true,
  UiList: true,
  UiListItem: true,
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
  UiSwitch: true,
  NuxtLink: true,
  DemandFormModal: true,
  DemandDeleteModal: true,
}

describe('Demands Index Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders successfully with shallowMount', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: { stubs: commonStubs },
    })

    expect(wrapper.exists()).toBe(true)
  })

  it('opens and closes form modal with target demand', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      openFormModal: (item?: Record<string, unknown>) => void
      isFormModalOpen: boolean
      editingDemandItem: Record<string, unknown> | null
    }

    vm.openFormModal()
    expect(vm.isFormModalOpen).toBe(true)
    expect(vm.editingDemandItem).toBeNull()

    const demand = { id: 'dem-1', name: 'Demanda Teste' }
    vm.openFormModal(demand)
    expect(vm.editingDemandItem).toEqual(demand)
  })

  it('opens delete modal and sets demandToDelete correctly', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: { stubs: commonStubs },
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

  it('checks canDelete correctly via usePermissions', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      canDelete: (demand: Record<string, unknown>) => boolean
    }

    const testDemand = { id: 'dem-1', user_id: 'user-123' }
    expect(vm.canDelete(testDemand)).toBe(true)
    expect(canDeleteDemandMock).toHaveBeenCalledWith(testDemand)
  })

  it('manages hideCompleted filter and clears it on clearAllFilters', () => {
    const wrapper = shallowMount(DemandsIndexPage, {
      global: { stubs: commonStubs },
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

    vm.toggleStatusFilter('completed')
    expect(vm.statusFilter).toBe('completed')
    expect(vm.hideCompleted).toBe(false)

    vm.hideCompleted = true
    vm.clearAllFilters()
    expect(vm.hideCompleted).toBe(false)
    expect(vm.hasActiveFilters).toBe(false)
  })

  it('renders unified stage tabs bar and toggles statusFilter on tab click', async () => {
    const wrapper = mount(DemandsIndexPage, {
      global: { stubs: commonStubs },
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
