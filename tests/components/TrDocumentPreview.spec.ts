import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import TrDocumentPreview from '~/components/trs/TrDocumentPreview.vue'
import { buildResolvedTrSections } from '~/utils/trDocument'

describe('TrDocumentPreview', () => {
  it('renders all 11 blocks and emits export actions', async () => {
    const demand = {
      id: 'dem-1',
      name: 'Demanda Teste',
      type: 'consumption',
      internal_process_number: '2026-0001',
      process_number: '058.0001/2026',
      id_pca: '180297-1/2026',
      reserve_note_number: '2026NR00010',
    }

    const sections = buildResolvedTrSections({
      trNumber: '00015/2026',
      issueDate: '2026-12-08',
      sectionsData: {},
      demand,
      products: [],
    })

    const wrapper = mount(TrDocumentPreview, {
      props: {
        trNumber: '00015/2026',
        demand,
        sections,
      },
      global: {
        stubs: {
          UiCard: { template: '<div><slot /></div>' },
          UiTable: { template: '<table><slot /></table>' },
          UiButton: { template: '<button><slot /></button>' },
        },
      },
    })

    for (let i = 1; i <= 11; i++) {
      expect(wrapper.find(`[data-testid="tr-preview-section-${i}"]`).exists()).toBe(true)
    }

    await wrapper.find('[data-testid="btn-print-tr"]').trigger('click')
    await wrapper.find('[data-testid="btn-export-tr-pdf"]').trigger('click')
    await wrapper.find('[data-testid="btn-copy-tr-text"]').trigger('click')

    expect(wrapper.emitted('print')).toHaveLength(1)
    expect(wrapper.emitted('export-pdf')).toHaveLength(1)
    expect(wrapper.emitted('copy-text')).toHaveLength(1)
  })
})
