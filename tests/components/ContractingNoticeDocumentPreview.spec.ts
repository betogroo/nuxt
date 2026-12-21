import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ContractingNoticeDocumentPreview from '~/components/contracting-notices/ContractingNoticeDocumentPreview.vue'
import { buildResolvedContractingNoticeSections } from '~/utils/contractingNoticeDocument'

describe('ContractingNoticeDocumentPreview', () => {
  const stubs = {
    UiButton: { template: '<button><slot /></button>' },
    UiCard: { template: '<div><slot /></div>' },
    UiTable: { template: '<table><slot /></table>' },
  }

  it('renders notice header, Quadro Informativo Geral, all sections and emits actions', async () => {
    const demand = {
      id: 'dem-1',
      name: 'Materiais de Limpeza',
      type: 'consumption' as const,
      modality: 'dispensation' as const,
      internal_process_number: '2026-0010',
      process_number: '058.00012345/2026-99',
    }
    const sections = buildResolvedContractingNoticeSections({
      noticeNumber: '90015/2026',
      issueDate: '2026-12-14',
      demand,
      products: [
        {
          id: 'p1',
          sort_order: 1,
          quantity: 2,
          reference_price: 50,
          product_name_snapshot: 'Detergente Líquido',
          bid_interval: 0.25,
          bid_interval_type: 'monetary',
        },
      ],
      sectionsData: {
        session_date: '20/05/2026',
        contracting_email: 'compras@policiacivil.sp.gov.br',
        competent_authority_name: 'Dr. João',
      },
    })

    const wrapper = mount(ContractingNoticeDocumentPreview, {
      props: {
        noticeNumber: '90015/2026',
        demand,
        sections,
      },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('Aviso de Contratação Direta Nº 90015/2026')
    expect(wrapper.text()).toContain('058.00012345/2026-99')
    expect(wrapper.find('[data-testid="contracting-notice-preview-section-0"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="contracting-notice-preview-section-5"]').text()).toContain(
      'Detergente Líquido',
    )
    expect(wrapper.find('[data-testid="contracting-notice-preview-section-5"]').text()).toContain(
      'Intervalo entre lances',
    )
    expect(wrapper.find('[data-testid="contracting-notice-preview-section-14"]').exists()).toBe(
      true,
    )

    await wrapper.find('[data-testid="btn-copy-contracting-notice-text"]').trigger('click')
    await wrapper.find('[data-testid="btn-print-contracting-notice"]').trigger('click')
    await wrapper.find('[data-testid="btn-export-contracting-notice-pdf"]').trigger('click')

    expect(wrapper.emitted('copy-text')).toHaveLength(1)
    expect(wrapper.emitted('print')).toHaveLength(1)
    expect(wrapper.emitted('export-pdf')).toHaveLength(1)
  })
})
