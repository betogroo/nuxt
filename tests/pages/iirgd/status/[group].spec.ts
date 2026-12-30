/* eslint-disable */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref, reactive } from 'vue'
import GroupPage from '~/pages/iirgd/status/[group].vue'

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())

const mockRoute = reactive({ params: { group: 'in-progress' } })
mockNuxtImport('useRoute', () => () => mockRoute)
mockNuxtImport('useRouter', () => () => ({ push: vi.fn() }))
mockNuxtImport('useSupabaseClient', () => () => ({}))
mockNuxtImport('useSupabaseUser', () => () => ({ value: { id: 'test-user' } }))

const mockProfile = ref<{ role: string }>({ role: 'admin' })
mockNuxtImport('useProfile', () => () => ({ profile: mockProfile }))

const updateDemandsBatchMock = vi.fn().mockResolvedValue([])
const updateDemandMock = vi.fn().mockResolvedValue({})
const fetchDemandsMock = vi.fn()
const checkBlockedDemandsMock = vi.fn().mockResolvedValue(new Map())
mockNuxtImport('useIirgdDemands', () => {
  return () => ({
    fetchDemands: fetchDemandsMock,
    updateDemand: updateDemandMock,
    updateDemandsBatch: updateDemandsBatchMock,
    checkBlockedDemands: checkBlockedDemandsMock,
  })
})

const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()
mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  error: toastErrorMock,
}))

mockNuxtImport('useIirgdSettings', () => {
  return () => ({
    fetchSettings: vi.fn(),
    computePriority: vi.fn(() => 'none'),
  })
})

const mockDemandsList = [
  { id: '1', status: 'new', iirgd_citizens: { name: 'JOAO SILVA', rg: '11.111.111-1' } },
  { id: '2', status: 'new', iirgd_citizens: { name: 'MARIA SANTOS', rg: '22.222.222-2' } },
  { id: '3', status: 'new', iirgd_citizens: { name: 'PEDRO SOUZA', rg: '33.333.333-3' } },
]

mockNuxtImport('useAsyncData', () => {
  return () => ({
    data: ref(mockDemandsList),
    pending: ref(false),
    refresh: vi.fn(),
  })
})

mockNuxtImport('usePagination', () => {
  return () => ({
    currentPage: ref(1),
    itemsPerPage: ref(10),
    totalItems: ref(3),
    totalPages: ref(1),
    resetPage: vi.fn(),
  })
})

const defaultStubs = {
  NuxtLink: true,
  UiContainer: { template: '<div><slot /></div>' },
  UiCard: { template: '<div><slot name="header" /><slot /></div>' },
  UiTabs: { template: '<div><slot /></div>' },
  UiTab: { template: '<div><slot /></div>' },
  UiInput: true,
  UiTable: {
    name: 'UiTable',
    props: ['headers', 'items', 'loading'],
    template: '<div class="mock-table"><slot name="header-select" /><slot /></div>',
  },
  UiPagination: true,
  UiModal: {
    props: ['modelValue', 'title'],
    template: `
      <div v-if="modelValue" class="mock-modal">
        <slot />
        <slot name="actions" />
      </div>
    `,
  },
  UiSelect: true,
  UiTextarea: true,
  UiButton: {
    template: '<button @click="$emit(\'click\')"><slot /></button>',
  },
  UiIcon: true,
  UiChip: true,
  UiList: true,
  UiListItem: true,
  UiAlert: true,
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiCheckbox: {
    props: ['modelValue', 'indeterminate'],
    template:
      '<input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />',
  },
  IirgdErrorReportModal: {
    props: ['modelValue'],
    template: '<div v-if="modelValue" class="mock-error-report-modal">Error Report Modal</div>',
  },
  IirgdPendenciesSummary: {
    name: 'IirgdPendenciesSummary',
    props: ['summary', 'selectedStatus', 'selectedPriority', 'loading'],
    template: '<div class="mock-pendencies-summary">Pendencies Summary</div>',
  },
  IirgdPendenciesBoard: {
    name: 'IirgdPendenciesBoard',
    props: [
      'columns',
      'loading',
      'canEditStatus',
      'canBatchEdit',
      'selectedIds',
      'blockedDemandsMap',
      'hasActiveFilters',
    ],
    template: '<div class="mock-pendencies-board">Pendencies Board</div>',
  },
  UiBtnToggle: {
    props: ['modelValue'],
    template: '<div class="mock-btn-toggle"><slot /></div>',
  },
}

describe('IIRGD Group Status Page - Batch Status Update', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.params.group = 'in-progress'
    mockProfile.value = { role: 'admin' }
  })

  it('should include select column in tableHeaders when user is admin', async () => {
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.canBatchEdit).toBe(true)
    expect(vm.tableHeaders.some((h: { value: string }) => h.value === 'select')).toBe(true)
  })

  it('should include select column in tableHeaders when user is iirgd_manager', async () => {
    mockProfile.value = { role: 'iirgd_manager' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.canBatchEdit).toBe(true)
    expect(vm.tableHeaders.some((h: { value: string }) => h.value === 'select')).toBe(true)
  })

  it('should NOT include select column in tableHeaders when user is iirgd_user', async () => {
    mockProfile.value = { role: 'iirgd_user' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.canBatchEdit).toBe(false)
    expect(vm.tableHeaders.some((h: { value: string }) => h.value === 'select')).toBe(false)
  })

  it('should toggle selection for page items and execute updateDemandsBatch on confirmation', async () => {
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any

    // Initial state
    expect(vm.selectedDemandIds).toEqual([])
    expect(vm.isAllPageSelected).toBe(false)
    expect(vm.isSomePageSelected).toBe(false)

    // Select row 1
    vm.toggleSelectRow('1')
    expect(vm.selectedDemandIds).toEqual(['1'])
    expect(vm.isRowSelected('1')).toBe(true)
    expect(vm.isSomePageSelected).toBe(true)
    expect(vm.isAllPageSelected).toBe(false)

    // Select all items
    vm.toggleSelectAllPage(true)
    expect(vm.selectedDemandIds).toEqual(['1', '2', '3'])
    expect(vm.isAllPageSelected).toBe(true)
    expect(vm.isSomePageSelected).toBe(false)

    // Open batch modal
    vm.openBatchModal()
    expect(vm.batchModal.isOpen).toBe(true)

    // Set target status and optional observation
    vm.batchModal.newStatus = 'released'
    vm.batchModal.observation = 'Lote liberado pela supervisão'

    // Confirm batch status change
    await vm.confirmBatchStatusChange()

    expect(updateDemandsBatchMock).toHaveBeenCalledWith(['1', '2', '3'], {
      status: 'released',
      observation: 'Lote liberado pela supervisão',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith('3 demandas atualizadas com sucesso!')
    expect(vm.selectedDemandIds).toEqual([])
    expect(vm.batchModal.isOpen).toBe(false)
  })

  it('should clear selection when clearSelection is called', async () => {
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    vm.toggleSelectAllPage(true)
    expect(vm.selectedDemandIds.length).toBe(3)

    vm.clearSelection()
    expect(vm.selectedDemandIds).toEqual([])
  })

  it('should support issued-antecedents group for iirgd_user', async () => {
    mockRoute.params.group = 'issued-antecedents'
    mockProfile.value = { role: 'iirgd_user' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.titles['issued-antecedents']).toBe('Antecedentes Emitidos')
    expect(vm.titles['issued']).toBe('RGs Emitidos')
    expect(vm.currentTab).toBe('issued-antecedents')
  })

  it('should include observation column in tableHeaders when group is errors', async () => {
    mockRoute.params.group = 'errors'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.tableHeaders.some((h: { value: string }) => h.value === 'observation')).toBe(true)
  })

  it('should open status modal with observation and pass it to updateDemand on confirmStatusChange', async () => {
    mockRoute.params.group = 'errors'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    const sampleDemand = {
      id: 'dem-99',
      status: 'new',
      observation: 'Observação anterior',
      iirgd_citizens: { name: 'CARLOS SILVA' },
    }

    vm.openStatusModal(sampleDemand)
    expect(vm.statusModal.isOpen).toBe(true)
    expect(vm.statusModal.newStatus).toBe('new')
    expect(vm.statusModal.observation).toBe('Observação anterior')

    // Alterar para unknown_error e atualizar a observação
    vm.statusModal.newStatus = 'unknown_error'
    vm.statusModal.observation = 'Erro desconhecido na verificação biométrica'

    await vm.confirmStatusChange()

    expect(updateDemandMock).toHaveBeenCalledWith('dem-99', {
      status: 'unknown_error',
      observation: 'Erro desconhecido na verificação biométrica',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith('Status atualizado!')
    expect(vm.statusModal.isOpen).toBe(false)
  })

  it('should render error report button and update modal state when group is errors', async () => {
    mockRoute.params.group = 'errors'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.group).toBe('errors')
    expect(wrapper.text()).toContain('Relatório de Erros')

    expect(vm.isErrorReportModalOpen).toBe(false)
    const reportBtn = wrapper.findAll('button').find((b) => b.text().includes('Relatório de Erros'))
    expect(reportBtn).toBeDefined()
    await reportBtn?.trigger('click')
    expect(vm.isErrorReportModalOpen).toBe(true)
  })

  it('should reactively show error report button when route group transitions to errors', async () => {
    mockRoute.params.group = 'in-progress'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.group).toBe('in-progress')
    expect(wrapper.text()).not.toContain('Relatório de Erros')

    // Simulate clicking the "errors" tab / route parameter transition
    mockRoute.params.group = 'errors'
    await flushPromises()

    expect(vm.group).toBe('errors')
    expect(wrapper.text()).toContain('Relatório de Erros')
  })

  it('should include observation header when group is pendencies', async () => {
    mockRoute.params.group = 'pendencies'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.group).toBe('pendencies')
    expect(vm.tableHeaders.some((h: { value: string }) => h.value === 'observation')).toBe(true)
  })

  it('should render summary and Kanban board by default on pendencies and allow switching to table', async () => {
    mockRoute.params.group = 'pendencies'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.isPendenciesGroup).toBe(true)
    expect(vm.pendenciesViewMode).toBe('board')
    expect(wrapper.find('.mock-pendencies-summary').exists()).toBe(true)
    expect(wrapper.find('.mock-pendencies-board').exists()).toBe(true)
    expect(wrapper.find('.mock-table').exists()).toBe(false)

    // Switch to table view
    vm.pendenciesViewMode = 'table'
    await flushPromises()

    expect(wrapper.find('.mock-pendencies-board').exists()).toBe(false)
    expect(wrapper.find('.mock-table').exists()).toBe(true)
  })

  it('should support column batch selection via toggleSelectColumn', async () => {
    mockRoute.params.group = 'pendencies'
    mockProfile.value = { role: 'admin' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    vm.toggleSelectColumn(['1', '2'], true)
    expect(vm.selectedDemandIds).toEqual(['1', '2'])

    vm.toggleSelectColumn(['1'], false)
    expect(vm.selectedDemandIds).toEqual(['2'])
  })

  it('should allow iirgd_user to open inline status modal only for non-concluded demands with other_pending default', async () => {
    mockRoute.params.group = 'in-progress'
    mockProfile.value = { role: 'iirgd_user' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.inlineStatusOptions).toEqual([
      {
        title: 'Outra Pendência (constar) (Pendências)',
        value: 'other_pending',
      },
    ])

    // Blocked on concluded demand
    vm.openStatusModal({ id: 'dem-issued', status: 'issued', observation: '' })
    expect(vm.statusModal.isOpen).toBe(false)

    // Allowed on non-concluded demand, pre-filling other_pending and default Receita Federal observation
    vm.openStatusModal({ id: 'dem-new', status: 'new', observation: '' })
    expect(vm.statusModal.isOpen).toBe(true)
    expect(vm.statusModal.newStatus).toBe('other_pending')
    expect(vm.statusModal.observation).toBe('Aguardando Receita Federal')

    await vm.confirmStatusChange()
    expect(updateDemandMock).toHaveBeenCalledWith('dem-new', {
      status: 'other_pending',
      observation: 'Aguardando Receita Federal',
    })
  })

  it('should allow iirgd_user to access released group without 403', async () => {
    mockRoute.params.group = 'released'
    mockProfile.value = { role: 'iirgd_user' }
    const wrapper = mount(GroupPage, {
      global: {
        stubs: defaultStubs,
      },
    })
    await flushPromises()

    const vm = wrapper.vm as any
    expect(vm.currentTab).toBe('released')
    expect(vm.titles['released']).toBe('Liberados')
  })
})
