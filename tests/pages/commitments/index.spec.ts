import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import CommitmentsIndexPage from '~/pages/commitments/index.vue'

const mockCommitmentsList = ref([
  {
    id: 'comm-1',
    commitment_number: '2026NE00313',
    demand_id: 'dem-1',
    supplier_id: 'sup-1',
    expense_nature_id: 'nat-1',
    issue_date: '2026-04-10',
    status: 'delivered',
    error_details: null,
    observation: 'Mercadoria conferida',
    disbursement_program_number: '2026PD00010',
    disbursement_program_issued_at: '2026-04-12',
    disbursement_program_observation: null,
    bank_order_number: null,
    bank_order_issued_at: null,
    bank_order_observation: null,
    created_at: '2026-04-10T10:00:00Z',
    updated_at: '2026-04-12T10:00:00Z',
    suppliers: {
      id: 'sup-1',
      company_name: 'Fornecedor Alpha LTDA',
      cnpj: '12345678000190',
    },
    demands: {
      id: 'dem-1',
      name: 'Aquisição de Materiais de Escritório',
      internal_process_number: '042/2026',
      process_number: null,
      status: 'in_progress',
    },
    expense_natures: {
      id: 'nat-1',
      name: '339030 - Material de Consumo',
    },
    demand_commitment_liquidations: [
      {
        id: 'nl-1',
        commitment_id: 'comm-1',
        liquidation_number: '2026NL00101',
        issue_date: '2026-04-11',
        observation: null,
        created_at: '2026-04-11T10:00:00Z',
      },
      {
        id: 'nl-2',
        commitment_id: 'comm-1',
        liquidation_number: '2026NL00102',
        issue_date: '2026-04-11',
        observation: null,
        created_at: '2026-04-11T11:00:00Z',
      },
    ],
    items_count: 3,
    total_amount: 1500.5,
    liquidations_count: 2,
  },
])

const mockFetchCommitments = vi.fn().mockResolvedValue(mockCommitmentsList.value)
const mockUpdateCommitmentIssueDate = vi.fn().mockResolvedValue('2026-03-19')
const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useToast', () => () => mockToast)

mockNuxtImport('useCommitments', () => () => ({
  fetchCommitments: mockFetchCommitments,
  updateCommitmentIssueDate: mockUpdateCommitmentIssueDate,
}))

mockNuxtImport('useAsyncData', () => {
  return (_key: string, fn: () => Promise<unknown>) => {
    fn()
    return {
      data: mockCommitmentsList,
      pending: ref(false),
      refresh: vi.fn(),
    }
  }
})

const stubs = {
  UiRow: { template: '<div class="ui-row"><slot /></div>' },
  UiCol: { template: '<div class="ui-col"><slot /></div>' },
  UiCard: { template: '<div class="ui-card"><slot /></div>' },
  UiButton: {
    template: '<button class="ui-button" :data-to="to" @click="$emit(\'click\')"><slot /></button>',
    props: ['color', 'variant', 'size', 'loading', 'to', 'prependIcon'],
  },
  UiChip: { template: '<span class="ui-chip"><slot /></span>' },
  UiIcon: { template: '<i class="ui-icon" />' },
  UiInput: { template: '<input class="ui-input" />' },
  UiSelect: { template: '<select class="ui-select" />' },
  UiTable: {
    template: `
      <div class="ui-table-stub">
        <slot name="header-commitment_number" />
        <div v-for="item in items" :key="item.id" class="table-row">
          <slot name="item-commitment_number" :item="item" />
          <slot name="item-demand" :item="item" />
          <slot name="item-supplier" :item="item" />
          <slot name="item-amount" :item="item" />
          <slot name="item-status" :item="item" />
          <slot name="item-financial" :item="item" />
          <slot name="item-actions" :item="item" />
        </div>
      </div>
    `,
    props: ['headers', 'items', 'loading'],
  },
  NuxtLink: {
    template: '<a :href="to"><slot /></a>',
    props: ['to'],
  },
  CancelCommitmentModal: {
    template: '<div class="cancel-commitment-modal-stub" />',
    props: ['modelValue', 'commitment'],
  },
  CommitmentQuickViewModal: {
    template: '<div class="commitment-quick-view-modal-stub" :data-open="modelValue" />',
    props: ['modelValue', 'commitment', 'itemsCache'],
  },
  UiActionButton: {
    template: '<button class="ui-action-button" @click="$emit(\'click\')" />',
    props: ['action', 'color', 'icon', 'tooltip'],
  },
  UiModal: {
    template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
    props: ['modelValue', 'title'],
  },
  UiAlert: { template: '<div class="ui-alert-stub"><slot /></div>' },
}

describe('CommitmentsIndexPage (/commitments)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders commitment list, metrics, and financial badges cleanly', () => {
    const wrapper = mount(CommitmentsIndexPage, {
      global: {
        stubs,
      },
    })

    expect(mockFetchCommitments).toHaveBeenCalledTimes(1)
    const text = wrapper.text()
    expect(text).toContain('Notas de Empenho (NE)')
    expect(text).toContain('2026NE00313')
    expect(text).toContain('Fornecedor Alpha LTDA')
    expect(text).toContain('Aquisição de Materiais de Escritório')
    expect(text).toContain('NL: 2/2+')
    expect(text).toContain('PD: 2026PD00010')
    expect(text).toContain('OB: Pendente')
  })

  it('sorts commitments by commitment_number in numerical order (ascending by default, toggles to descending)', async () => {
    mockCommitmentsList.value = [
      {
        ...mockCommitmentsList.value[0],
        id: 'c-315',
        commitment_number: '2026NE00315',
      },
      {
        ...mockCommitmentsList.value[0],
        id: 'c-28',
        commitment_number: '2026NE00028',
      },
      {
        ...mockCommitmentsList.value[0],
        id: 'c-30',
        commitment_number: '2026NE00030',
      },
      {
        ...mockCommitmentsList.value[0],
        id: 'c-29',
        commitment_number: '2026NE00029',
      },
    ]

    const wrapper = mount(CommitmentsIndexPage, {
      global: {
        stubs,
      },
    })

    const renderedNumbers = () =>
      wrapper
        .findAll('.table-row')
        .map((row) => row.text())
        .map((t) => t.match(/2026NE\d{5}/)?.[0])
        .filter(Boolean)

    // Default ascending numeric order
    expect(renderedNumbers()).toEqual(['2026NE00028', '2026NE00029', '2026NE00030', '2026NE00315'])

    // Toggle to descending via header click
    const header = wrapper.find('.cursor-pointer')
    expect(header.exists()).toBe(true)
    await header.trigger('click')

    expect(renderedNumbers()).toEqual(['2026NE00315', '2026NE00030', '2026NE00029', '2026NE00028'])
  })

  it('allows editing a commitment issue date directly from the list page', async () => {
    const wrapper = mount(CommitmentsIndexPage, {
      global: {
        stubs,
      },
    })

    const vm = wrapper.vm as unknown as {
      issueDateModal: { isOpen: { value: boolean } }
      editingIssueDate: string
      openEditIssueDateModal: (item: (typeof mockCommitmentsList.value)[0]) => void
      handleSaveIssueDate: () => Promise<void>
    }

    const target = mockCommitmentsList.value[0]
    vm.openEditIssueDateModal(target)
    expect(vm.issueDateModal.isOpen.value).toBe(true)
    expect(vm.editingIssueDate).toBe(target.issue_date)

    vm.editingIssueDate = '2026-03-19'
    await vm.handleSaveIssueDate()

    expect(mockUpdateCommitmentIssueDate).toHaveBeenCalledWith({
      commitmentId: target.id,
      commitmentNumber: target.commitment_number,
      issueDate: '2026-03-19',
    })
    expect(mockToast.success).toHaveBeenCalledWith(
      `Data de emissão da NE ${target.commitment_number} atualizada!`,
    )
    expect(vm.issueDateModal.isOpen.value).toBe(false)
  })

  it('opens quick view modal on "Abrir NE" click without URL navigation while keeping link on NE number', async () => {
    const wrapper = mount(CommitmentsIndexPage, {
      global: {
        stubs,
      },
    })

    const vm = wrapper.vm as unknown as {
      filteredCommitments: Array<{ commitment_number: string }>
      isQuickViewModalOpen: boolean
      selectedCommitmentForQuickView: { commitment_number: string } | null
    }
    const firstVisibleNe = vm.filteredCommitments[0].commitment_number

    const neLink = wrapper.find(`a[href="/commitments/${firstVisibleNe}"]`)
    expect(neLink.exists()).toBe(true)

    const openBtn = wrapper.findAll('button.ui-button').find((b) => b.text().includes('Abrir NE'))
    expect(openBtn).toBeDefined()
    expect(openBtn!.attributes('data-to')).toBeUndefined()

    expect(vm.isQuickViewModalOpen).toBe(false)

    await openBtn!.trigger('click')

    expect(vm.isQuickViewModalOpen).toBe(true)
    expect(vm.selectedCommitmentForQuickView?.commitment_number).toBe(firstVisibleNe)
  })
})
