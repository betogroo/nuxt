import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import EtpDocumentPreview from '~/components/etps/EtpDocumentPreview.vue'
import { buildResolvedEtpSections } from '~/utils/etpDocument'

describe('EtpDocumentPreview', () => {
  it('renders all 16 sections and emits export actions', async () => {
    const sections = buildResolvedEtpSections({
      etpNumber: '00008/2026',
      sectionsData: {
        information_number: '010/2026',
        pca_publication_date: '15/01/2026',
        responsibles_text: 'Responsável Teste',
        overrides: {},
      },
      demand: {
        id: 'dem-1',
        name: 'Demanda Teste',
        type: 'consumption',
        internal_process_number: '2026-0001',
        process_number: '058.0001/2026',
        id_pca: '180297-1/2026',
        reserve_note_number: '2026NR00010',
      },
      products: [],
    })

    const wrapper = mount(EtpDocumentPreview, {
      props: {
        etpNumber: '00008/2026',
        demandName: 'Demanda Teste',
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

    for (let i = 1; i <= 16; i++) {
      expect(wrapper.find(`[data-testid="etp-preview-section-${i}"]`).exists()).toBe(true)
    }

    await wrapper.find('[data-testid="btn-print-etp"]').trigger('click')
    await wrapper.find('[data-testid="btn-export-etp-pdf"]').trigger('click')
    await wrapper.find('[data-testid="btn-copy-etp-text"]').trigger('click')

    expect(wrapper.emitted('print')).toHaveLength(1)
    expect(wrapper.emitted('export-pdf')).toHaveLength(1)
    expect(wrapper.emitted('copy-text')).toHaveLength(1)
  })
})
