import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import CommitmentQuickViewModal from '~/components/commitments/CommitmentQuickViewModal.vue'
import type { CommitmentItemWithTotals, CommitmentListItem } from '~/composables/useCommitments'

const mockFetchCommitmentItems = vi.fn()

mockNuxtImport('useCommitments', () => () => ({
  fetchCommitmentItems: mockFetchCommitmentItems,
}))

const baseCommitment: CommitmentListItem = {
  id: 'comm-1',
  commitment_number: '2026NE00313',
  demand_id: 'dem-1',
  supplier_id: 'sup-1',
  supplier_name_snapshot: 'Fornecedor Histórico LTDA',
  expense_nature_id: 'nat-1',
  issue_date: '2026-04-10',
  status: 'delivered',
  error_details: null,
  observation: 'Mercadoria conferida',
  cancellation_commitment_number: null,
  cancels_commitment_number: null,
  disbursement_program_number: '2026PD00010',
  disbursement_program_issued_at: '2026-04-12',
  disbursement_program_paid_at: '2026-04-14',
  disbursement_program_observation: null,
  bank_order_number: '2026OB00050',
  bank_order_issued_at: '2026-04-14',
  bank_order_paid_at: '2026-04-15',
  bank_order_observation: null,
  created_by: null,
  created_at: '2026-04-10T10:00:00Z',
  updated_at: '2026-04-15T10:00:00Z',
  suppliers: {
    id: 'sup-1',
    company_name: 'Fornecedor Alpha LTDA',
    cnpj: '12345678000190',
    is_simples_optant: true,
  },
  demands: {
    id: 'dem-1',
    name: 'Aquisição de Materiais de Escritório',
    internal_process_number: '042/2026',
    process_number: 'SEI-123/2026',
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
      is_cancellation: false,
      is_ir_retention: false,
      ir_retention_amount: null,
      created_by: null,
      created_at: '2026-04-11T10:00:00Z',
    },
  ],
  items_count: 1,
  total_amount: 500,
  liquidations_count: 1,
}

const mockItems: CommitmentItemWithTotals[] = [
  {
    id: 'item-1',
    demand_id: 'dem-1',
    product_id: 'prod-1',
    product_name_snapshot: 'Caneta Esferográfica Azul',
    unit_name_snapshot: 'CX',
    quantity: 50,
    winning_unit_price: 10,
    total_item_value: 500,
    demand_item_number: 4,
  } as unknown as CommitmentItemWithTotals,
]

const stubs = {
  UiModal: {
    template: '<div class="ui-modal-stub"><slot /><slot name="actions" /></div>',
    props: ['modelValue', 'title', 'maxWidth'],
  },
  UiCard: { template: '<div class="ui-card-stub"><slot /></div>' },
  UiRow: { template: '<div class="ui-row-stub"><slot /></div>' },
  UiCol: { template: '<div class="ui-col-stub"><slot /></div>' },
  UiChip: { template: '<span class="ui-chip-stub"><slot /></span>' },
  UiAlert: { template: '<div class="ui-alert-stub"><slot /></div>' },
  UiCopyButton: { template: '<button class="ui-copy-stub" />' },
  UiProgressCircular: { template: '<div class="ui-progress-stub" />' },
  UiButton: {
    template:
      '<button class="ui-button-stub" :data-to="to" @click="$emit(\'click\')"><slot /></button>',
    props: ['color', 'variant', 'size', 'to', 'prependIcon'],
  },
  UiTable: {
    template: `
      <div class="ui-table-stub">
        <div v-for="item in items" :key="item.id" class="item-row">
          <slot name="item-item_number" :item="item" />
          <slot name="item-product" :item="item" />
          <slot name="item-unit" :item="item" />
          <slot name="item-quantity" :item="item" />
          <slot name="item-unit_price" :item="item" />
          <slot name="item-subtotal" :item="item" />
        </div>
        <div v-if="!items || items.length === 0"><slot name="empty" /></div>
      </div>
    `,
    props: ['headers', 'items', 'loading'],
  },
  NuxtLink: {
    template: '<a :href="to"><slot /></a>',
    props: ['to'],
  },
}

describe('CommitmentQuickViewModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFetchCommitmentItems.mockResolvedValue({ items: mockItems, total_amount: 500 })
  })

  it('renders commitment summary immediately and lazy-loads linked items when opened', async () => {
    const wrapper = mount(CommitmentQuickViewModal, {
      props: {
        modelValue: true,
        commitment: baseCommitment,
      },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('2026NE00313')
    expect(wrapper.text()).toContain('Fornecedor Histórico LTDA')
    expect(wrapper.text()).toContain('Simples Nacional')
    expect(wrapper.text()).toContain('Aquisição de Materiais de Escritório')
    expect(wrapper.text()).toContain('2026NL00101')
    expect(wrapper.text()).toContain('2026PD00010')
    expect(wrapper.text()).toContain('2026OB00050')

    await Promise.resolve()
    await Promise.resolve()

    expect(mockFetchCommitmentItems).toHaveBeenCalledTimes(1)
    expect(mockFetchCommitmentItems).toHaveBeenCalledWith(baseCommitment)
    expect(wrapper.text()).toContain('Caneta Esferográfica Azul')
    expect(wrapper.text()).toContain('#4')
    expect(wrapper.emitted('items-loaded')?.[0]).toEqual([
      { commitmentNumber: '2026NE00313', items: mockItems },
    ])

    const fullPageBtn = wrapper
      .findAll('button.ui-button-stub')
      .find((b) => b.text().includes('Página Completa da NE'))
    expect(fullPageBtn?.attributes('data-to')).toBe('/commitments/2026NE00313')
  })

  it('uses itemsCache without making an extra network request when already cached', async () => {
    const wrapper = mount(CommitmentQuickViewModal, {
      props: {
        modelValue: true,
        commitment: baseCommitment,
        itemsCache: {
          '2026NE00313': mockItems,
        },
      },
      global: { stubs },
    })

    await Promise.resolve()

    expect(mockFetchCommitmentItems).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Caneta Esferográfica Azul')
  })
})
