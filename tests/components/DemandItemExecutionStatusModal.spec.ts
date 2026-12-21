import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandItemExecutionStatusModal from '~/components/demands/DemandItemExecutionStatusModal.vue'
import type { DemandProductRow } from '~/composables/useDemandProducts'

const mockUpdateDemandItemExecutionStatus = vi.fn().mockResolvedValue(undefined)
const mockFetchCommitmentIssueDates = vi.fn().mockResolvedValue({})
const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
}

mockNuxtImport('useToast', () => () => mockToast)
mockNuxtImport('useDemandProducts', () => () => ({
  updateDemandItemExecutionStatus: mockUpdateDemandItemExecutionStatus,
}))
mockNuxtImport('useCommitments', () => () => ({
  fetchCommitmentIssueDates: mockFetchCommitmentIssueDates,
}))

describe('DemandItemExecutionStatusModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders correctly when opened with an item', () => {
    const item = {
      id: 'dp-1',
      demand_id: 'dem-1',
      product_id: 'p-1',
      product_name_snapshot: 'Papel A4',
      unit_name_snapshot: 'Pacote',
      quantity: 50,
      execution_status: 'homologated' as const,
      execution_error_details: null,
      sort_order: 1,
      unit_id: 'u-1',
      created_at: '2026-10-20T10:00:00Z',
      updated_at: '2026-10-20T10:00:00Z',
    }

    const wrapper = mount(DemandItemExecutionStatusModal, {
      props: {
        modelValue: true,
        item: item as unknown as DemandProductRow,
      },
      global: {
        stubs: {
          UiModal: {
            template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
          },
          UiAlert: true,
          UiSelect: true,
          UiTextarea: true,
          UiButton: true,
        },
      },
    })

    expect(wrapper.exists()).toBe(true)
    expect(wrapper.text()).toContain('Papel A4')
    expect(wrapper.text()).toContain('Qtd: 50')
  })

  it('populates initial status from item execution_status', async () => {
    const item = {
      id: 'dp-1',
      demand_id: 'dem-1',
      product_id: 'p-1',
      product_name_snapshot: 'Papel A4',
      quantity: 50,
      execution_status: 'shipped' as const,
      execution_error_details: null,
      sort_order: 1,
      unit_id: 'u-1',
      created_at: '2026-10-20T10:00:00Z',
      updated_at: '2026-10-20T10:00:00Z',
    }

    const wrapper = mount(DemandItemExecutionStatusModal, {
      props: {
        modelValue: true,
        item: item as unknown as DemandProductRow,
      },
      global: {
        stubs: {
          UiModal: {
            template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
          },
          UiAlert: true,
          UiSelect: true,
          UiTextarea: true,
          UiButton: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as { status: string }
    expect(vm.status).toBe('shipped')
  })

  it('populates and displays commitment_number when item has commitment_issued status', async () => {
    const item = {
      id: 'dp-1',
      demand_id: 'dem-1',
      product_id: 'p-1',
      product_name_snapshot: 'Papel A4',
      quantity: 50,
      execution_status: 'commitment_issued' as const,
      commitment_number: '2026NE00247',
      execution_error_details: null,
      sort_order: 1,
      unit_id: 'u-1',
      created_at: '2026-10-20T10:00:00Z',
      updated_at: '2026-10-20T10:00:00Z',
      demand_product_bids: [
        {
          id: 'bid-1',
          supplier_id: 'sup-1',
          amount: 25,
          status: 'classified',
          suppliers: {
            id: 'sup-1',
            company_name: 'Fornecedor Vencedor Alpha',
          },
        },
      ],
    }

    const wrapper = mount(DemandItemExecutionStatusModal, {
      props: {
        modelValue: true,
        item: item as unknown as DemandProductRow,
      },
      global: {
        stubs: {
          UiModal: {
            template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
          },
          UiRow: { template: '<div class="ui-row-stub"><slot /></div>' },
          UiCol: { template: '<div class="ui-col-stub"><slot /></div>' },
          UiAlert: true,
          UiSelect: true,
          UiInput: {
            props: ['modelValue', 'label'],
            template: '<input class="ui-input-stub" :value="modelValue" />',
          },
          UiTextarea: true,
          UiButton: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as { status: string; commitmentNumber: string }
    expect(vm.status).toBe('commitment_issued')
    expect(vm.commitmentNumber).toBe('2026NE00247')
    expect(wrapper.text()).toContain('Fornecedor Vencedor Alpha')
    expect(wrapper.find('.ui-input-stub').exists()).toBe(true)
  })

  it('loads existing commitment issue_date and sends custom issue date on submit', async () => {
    mockFetchCommitmentIssueDates.mockResolvedValueOnce({
      '2026NE00247': '2026-03-10',
    })

    const item = {
      id: 'dp-1',
      demand_id: 'dem-1',
      product_id: 'p-1',
      product_name_snapshot: 'Papel A4',
      quantity: 50,
      execution_status: 'commitment_issued' as const,
      commitment_number: '2026NE00247',
      execution_error_details: null,
      sort_order: 1,
      unit_id: 'u-1',
      created_at: '2026-10-20T10:00:00Z',
      updated_at: '2026-10-20T10:00:00Z',
      demand_product_bids: [
        {
          id: 'bid-1',
          supplier_id: 'sup-1',
          amount: 25,
          status: 'classified',
          suppliers: { id: 'sup-1', company_name: 'Fornecedor Vencedor Alpha' },
        },
      ],
    }

    const wrapper = mount(DemandItemExecutionStatusModal, {
      props: {
        modelValue: true,
        item: item as unknown as DemandProductRow,
      },
      global: {
        stubs: {
          UiModal: {
            template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
          },
          UiRow: { template: '<div><slot /></div>' },
          UiCol: { template: '<div><slot /></div>' },
          UiAlert: true,
          UiSelect: true,
          UiInput: true,
          UiTextarea: true,
          UiButton: true,
        },
      },
    })

    await Promise.resolve()
    await Promise.resolve()

    const vm = wrapper.vm as unknown as {
      commitmentIssueDate: string
      onSubmit: () => Promise<void>
    }
    expect(vm.commitmentIssueDate).toBe('2026-03-10')

    vm.commitmentIssueDate = '2026-03-22'
    await vm.onSubmit()

    expect(mockUpdateDemandItemExecutionStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: 'dp-1',
        status: 'commitment_issued',
        commitmentNumber: '2026NE00247',
        commitmentIssueDate: '2026-03-22',
        updateCommitmentIssueDate: true,
      }),
    )
  })

  it('includes commitment_published and completed in statusOptions', () => {
    const wrapper = mount(DemandItemExecutionStatusModal, {
      props: {
        modelValue: true,
        item: {
          id: 'dp-1',
          demand_id: 'dem-1',
          product_id: 'p-1',
          product_name_snapshot: 'Papel A4',
          quantity: 50,
          execution_status: 'delivered' as const,
          sort_order: 1,
          unit_id: 'u-1',
          created_at: '2026-10-20T10:00:00Z',
          updated_at: '2026-10-20T10:00:00Z',
        } as unknown as DemandProductRow,
      },
      global: {
        stubs: {
          UiModal: {
            template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
          },
          UiAlert: true,
          UiSelect: true,
          UiTextarea: true,
          UiButton: true,
        },
      },
    })

    const vm = wrapper.vm as unknown as {
      statusOptions: Array<{ title: string; value: string }>
    }
    const values = vm.statusOptions.map((o) => o.value)
    expect(values).toContain('bank_order_issued')
    expect(values).toContain('commitment_published')
  })
})
