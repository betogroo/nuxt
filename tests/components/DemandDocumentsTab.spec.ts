import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DemandDocumentsTab from '~/components/demands/DemandDocumentsTab.vue'

describe('DemandDocumentsTab', () => {
  const stubs = {
    UiRow: { template: '<div><slot /></div>' },
    UiCol: { template: '<div><slot /></div>' },
    UiCard: { template: '<div><slot name="header" /><slot /></div>' },
    UiIcon: { template: '<i />' },
    UiChip: { template: '<span><slot /></span>' },
    UiButton: {
      props: ['disabled', 'to'],
      template: '<button :disabled="disabled" :data-to="to"><slot /></button>',
    },
  }

  it('shows create buttons disabled when productsCount is 0 and enabled when products exist', async () => {
    const wrapper = mount(DemandDocumentsTab, {
      props: {
        demand: {
          dfd_number: '00012/2026',
          reserve_note_number: '2026NR00045',
          risk_matrix_number: '00003/2026',
        },
        demandEtp: null,
        demandTr: null,
        productsCount: 0,
        canWorkOnDemand: true,
      },
      global: { stubs },
    })

    expect(
      wrapper.find('[data-testid="btn-create-demand-etp"]').attributes('disabled'),
    ).toBeDefined()
    expect(
      wrapper.find('[data-testid="btn-create-demand-tr"]').attributes('disabled'),
    ).toBeDefined()
    expect(wrapper.find('[data-testid="demand-dfd-number"]').text()).toBe('00012/2026')
    expect(wrapper.find('[data-testid="demand-reserve-note-number"]').text()).toBe('2026NR00045')
    expect(wrapper.find('[data-testid="demand-risk-matrix-number"]').text()).toBe('00003/2026')

    await wrapper.setProps({ productsCount: 2 })
    await wrapper.find('[data-testid="btn-create-demand-etp"]').trigger('click')
    await wrapper.find('[data-testid="btn-create-demand-tr"]').trigger('click')
    await wrapper.find('[data-testid="btn-edit-bidding-docs-tab"]').trigger('click')
    await wrapper.find('[data-testid="btn-open-tables-hub-from-docs"]').trigger('click')

    expect(wrapper.emitted('create-etp')).toHaveLength(1)
    expect(wrapper.emitted('create-tr')).toHaveLength(1)
    expect(wrapper.emitted('edit-bidding-docs')).toHaveLength(1)
    expect(wrapper.emitted('open-tables-hub')).toHaveLength(1)
  })

  it('renders direct links when ETP and TR already exist', () => {
    const wrapper = mount(DemandDocumentsTab, {
      props: {
        demand: {},
        demandEtp: {
          id: 'etp-1',
          etp_number: '00008/2026',
          demand_id: 'dem-1',
          status: 'completed',
          sections_data: {},
          issue_date: '2026-12-04',
          justification: null,
          observation: null,
          created_by: null,
          created_at: '2026-12-04T10:00:00Z',
          updated_at: '2026-12-04T10:00:00Z',
        },
        demandTr: {
          id: 'tr-1',
          tr_number: '00015/2026',
          demand_id: 'dem-1',
          status: 'draft',
          sections_data: {},
          issue_date: '2026-12-08',
          observation: null,
          created_by: null,
          created_at: '2026-12-08T10:00:00Z',
          updated_at: '2026-12-08T10:00:00Z',
        },
        productsCount: 3,
        canWorkOnDemand: true,
      },
      global: { stubs },
    })

    expect(wrapper.find('[data-testid="demand-etp-link"]').attributes('data-to')).toBe(
      '/etps/etp-1',
    )
    expect(wrapper.find('[data-testid="demand-tr-link"]').attributes('data-to')).toBe('/trs/tr-1')
  })

  it('shows contracting notice card for dispensation demands and emits create-contracting-notice', async () => {
    const wrapper = mount(DemandDocumentsTab, {
      props: {
        demand: { modality: 'dispensation' },
        demandEtp: null,
        demandTr: null,
        demandContractingNotice: null,
        productsCount: 2,
        canWorkOnDemand: true,
      },
      global: { stubs },
    })

    expect(wrapper.find('[data-testid="demand-contracting-notice-card"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="demand-bidding-edital-card"]').exists()).toBe(false)

    await wrapper.find('[data-testid="btn-create-demand-contracting-notice"]').trigger('click')
    expect(wrapper.emitted('create-contracting-notice')).toHaveLength(1)
  })

  it('renders direct link when contracting notice already exists for dispensation demand', () => {
    const wrapper = mount(DemandDocumentsTab, {
      props: {
        demand: { modality: 'dispensation' },
        demandEtp: null,
        demandTr: null,
        demandContractingNotice: {
          id: 'notice-1',
          notice_number: '90015/2026',
          demand_id: 'dem-1',
          status: 'completed',
          sections_data: {},
          issue_date: '2026-12-14',
          observation: null,
          created_by: null,
          created_at: '2026-12-14T10:00:00Z',
          updated_at: '2026-12-14T10:00:00Z',
        },
        productsCount: 2,
        canWorkOnDemand: true,
      },
      global: { stubs },
    })

    expect(
      wrapper.find('[data-testid="demand-contracting-notice-link"]').attributes('data-to'),
    ).toBe('/contracting-notices/notice-1')
  })

  it('hides contracting notice and shows future Edital notice when demand modality is bidding (Pregão)', () => {
    const wrapper = mount(DemandDocumentsTab, {
      props: {
        demand: { modality: 'bidding' },
        demandEtp: null,
        demandTr: null,
        demandContractingNotice: null,
        productsCount: 5,
        canWorkOnDemand: true,
      },
      global: { stubs },
    })

    expect(wrapper.find('[data-testid="demand-bidding-edital-card"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="demand-contracting-notice-card"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="btn-create-demand-contracting-notice"]').exists()).toBe(
      false,
    )
    expect(wrapper.text()).toContain('Edital')
  })
})
