import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import CommitmentPublicationModal from '~/components/commitments/CommitmentPublicationModal.vue'
import type { CommitmentItemWithTotals, CommitmentRow } from '~/composables/useCommitments'

const copyMock = vi.fn().mockResolvedValue(true)
const toastSuccessMock = vi.fn()
const updateCommitmentLogisticsStatusMock = vi.fn().mockResolvedValue(undefined)

mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  error: vi.fn(),
}))

mockNuxtImport('useCopyToClipboard', () => () => ({
  copy: copyMock,
}))

mockNuxtImport('useCommitments', () => () => ({
  updateCommitmentLogisticsStatus: updateCommitmentLogisticsStatusMock,
}))

describe('CommitmentPublicationModal', () => {
  const commonStubs = {
    UiModal: {
      template: '<div class="ui-modal"><slot /><slot name="actions" /></div>',
    },
    UiCard: {
      template: '<div class="ui-card"><slot /></div>',
    },
    UiAlert: {
      template: '<div class="ui-alert"><slot /></div>',
    },
    UiChip: {
      template: '<span class="ui-chip"><slot /></span>',
    },
    UiButton: {
      props: ['disabled', 'loading'],
      template: '<button class="ui-button" :disabled="disabled"><slot /></button>',
    },
    UiCopyButton: {
      props: ['value', 'disabled', 'tooltip'],
      template:
        '<button class="ui-copy-button" :data-value="value" :disabled="disabled" :title="tooltip">Copiar</button>',
    },
    UiTable: {
      props: ['items', 'headers'],
      template: `
        <div class="ui-table">
          <div v-for="(item, idx) in items" :key="item.id || idx" class="ui-table-row">
            <slot name="item-itemNumber" :item="item" />
            <slot name="item-name" :item="item" />
            <slot name="item-catMat" :item="item" />
            <slot name="item-quantity" :item="item" />
            <slot name="item-unitPriceFormatted" :item="item" />
            <slot name="item-totalFormatted" :item="item" />
          </div>
        </div>
      `,
    },
  }

  const dummyCommitment = {
    id: 'comm-1',
    commitment_number: '2026NE00386',
    demand_id: 'dem-1',
    supplier_id: 'sup-1',
    expense_nature_id: '33903016',
    status: 'delivered',
    issue_date: '2026-11-13',
    suppliers: {
      id: 'sup-1',
      company_name: 'FAROL SOLUÇÕES LTDA',
      cnpj: '22466779000178',
    },
    demands: {
      id: 'dem-1',
      name: 'Material de Escritório',
      contract_number: '63',
      process_number: '05800125162202603',
      dispute_date: '2026-11-01',
      internal_process_number: '2026-0063',
      status: 'completed',
    },
  } as unknown as CommitmentRow

  const dummyItems = [
    {
      id: 'item-1',
      demand_item_number: 3,
      quantity: 5,
      winning_unit_price: 20,
      total_item_value: 100,
      product: { name: 'Papel Sulfite A4', cat_mat: 334455 },
    },
  ] as unknown as CommitmentItemWithTotals[]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays formatted CNPJ, company, demand, contract 00000/YYYY, external process, items, and total', () => {
    const wrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: dummyCommitment,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    expect(wrapper.get('[data-testid="pub-cnpj"]').text()).toBe('22.466.779/0001-78')
    expect(wrapper.get('[data-testid="pub-company_name"]').text()).toBe('FAROL SOLUÇÕES LTDA')
    expect(wrapper.get('[data-testid="pub-demand_name"]').text()).toBe('Material de Escritório')
    expect(wrapper.get('[data-testid="pub-contract_number"]').text()).toBe('00063/2026')
    expect(wrapper.get('[data-testid="pub-external_process_number"]').text()).toBe(
      '058.00125162/2026-03',
    )
    expect(wrapper.get('[data-testid="pub-issue_date"]').text()).toBe('13/11/2026')
    expect(wrapper.get('[data-testid="pub-total-amount"]').text()).toContain('R$ 100,00')

    // Ensure CNPJ and issue date copy buttons receive formatted values
    const cnpjCopyBtn = wrapper.find('.ui-copy-button[data-value="22.466.779/0001-78"]')
    expect(cnpjCopyBtn.exists()).toBe(true)
    expect(wrapper.find('.ui-copy-button[data-value="13/11/2026"]').exists()).toBe(true)

    // Ensure item details are rendered
    const rowText = wrapper.find('.ui-table-row').text()
    expect(rowText).toContain('#3')
    expect(rowText).toContain('Papel Sulfite A4')
    expect(rowText).toContain('334455')
    expect(rowText).toContain('5')
    expect(rowText).toContain('R$ 20,0000')
    expect(rowText).toContain('R$ 100,00')
    expect(wrapper.find('.ui-copy-button[data-value="334455"]').exists()).toBe(true)
  })

  it('copies items list and full publication when clicking action buttons', async () => {
    const wrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: dummyCommitment,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    const copyItemsBtn = wrapper
      .findAll('.ui-button')
      .find((b) => b.text().includes('Copiar Itens'))
    expect(copyItemsBtn).toBeDefined()
    await copyItemsBtn!.trigger('click')

    expect(copyMock).toHaveBeenCalledWith(
      expect.stringContaining('Item 3 - Papel Sulfite A4'),
      'Lista de itens copiada para a área de transferência!',
    )

    const copyAllBtn = wrapper.findAll('.ui-button').find((b) => b.text().includes('Copiar Tudo'))
    expect(copyAllBtn).toBeDefined()
    await copyAllBtn!.trigger('click')

    expect(copyMock).toHaveBeenCalledWith(
      expect.stringContaining('CNPJ: 22.466.779/0001-78'),
      'Publicação completa copiada para a área de transferência!',
    )
    expect(toastSuccessMock).toHaveBeenCalledTimes(2)
  })

  it('updates commitment status to commitment_published when OB is registered, emits published, and closes modal', async () => {
    const wrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: {
          ...dummyCommitment,
          status: 'bank_order_issued',
          bank_order_number: '2026OB00001',
        } as CommitmentRow,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    const publishBtn = wrapper.find('[data-testid="btn-mark-commitment-published"]')
    expect(publishBtn.exists()).toBe(true)
    expect(publishBtn.attributes('disabled')).toBeUndefined()

    await publishBtn.trigger('click')
    await Promise.resolve()

    expect(updateCommitmentLogisticsStatusMock).toHaveBeenCalledWith({
      commitmentId: 'comm-1',
      commitmentNumber: '2026NE00386',
      status: 'commitment_published',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'Status da Nota de Empenho alterado para Empenho Publicado! Ciclo da NE concluído.',
    )
    expect(wrapper.emitted('published')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('blocks publishing commitment when bank order (OB) is not registered', async () => {
    const wrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: {
          ...dummyCommitment,
          status: 'delivered',
          bank_order_number: null,
        } as CommitmentRow,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    const publishBtn = wrapper.find('[data-testid="btn-mark-commitment-published"]')
    expect(publishBtn.exists()).toBe(true)
    expect(publishBtn.attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-testid="alert-bank-order-required"]').exists()).toBe(true)

    await publishBtn.trigger('click')
    await Promise.resolve()
    expect(updateCommitmentLogisticsStatusMock).not.toHaveBeenCalled()
  })

  it('disables publish button when already commitment_published and hides when cancelled or completed', () => {
    const publishedWrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: { ...dummyCommitment, status: 'commitment_published' } as CommitmentRow,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    const btn = publishedWrapper.find('[data-testid="btn-mark-commitment-published"]')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('disabled')).toBeDefined()
    expect(btn.text()).toContain('Empenho Publicado')

    const cancelledWrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: { ...dummyCommitment, status: 'cancelled' } as CommitmentRow,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    expect(cancelledWrapper.find('[data-testid="btn-mark-commitment-published"]').exists()).toBe(
      false,
    )
  })

  it('displays error alert and keeps modal open when status update fails', async () => {
    updateCommitmentLogisticsStatusMock.mockRejectedValueOnce(new Error('Falha ao gravar status'))

    const wrapper = mount(CommitmentPublicationModal, {
      props: {
        modelValue: true,
        commitment: {
          ...dummyCommitment,
          status: 'bank_order_issued',
          bank_order_number: '2026OB00001',
        } as CommitmentRow,
        items: dummyItems,
        totalAmount: 100,
      },
      global: { stubs: commonStubs },
    })

    await wrapper.find('[data-testid="btn-mark-commitment-published"]').trigger('click')
    await Promise.resolve()

    expect(wrapper.find('.ui-alert').text()).toContain('Falha ao gravar status')
    expect(wrapper.emitted('published')).toBeFalsy()
    expect(wrapper.emitted('update:modelValue')).toBeFalsy()
  })
})
