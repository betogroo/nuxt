import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import IirgdPendenciesSummary from '~/components/iirgd/IirgdPendenciesSummary.vue'
import { buildPendencySummary, type IirgdDemandWithMeta } from '~/utils/iirgdPendencies'

const stubs = {
  UiRow: { template: '<div class="ui-row"><slot /></div>' },
  UiCol: { template: '<div class="ui-col"><slot /></div>' },
  UiCard: {
    emits: ['click'],
    template: '<div class="ui-card" @click="$emit(\'click\')"><slot /></div>',
  },
  UiAvatar: { template: '<div class="ui-avatar"><slot /></div>' },
  UiIcon: { template: '<span class="ui-icon" />' },
  UiChip: { template: '<span class="ui-chip"><slot /></span>' },
  UiSkeletonLoader: { template: '<div class="ui-skeleton" />' },
  UiButton: {
    emits: ['click'],
    template: '<button class="ui-btn" @click="$emit(\'click\')"><slot /></button>',
  },
}

const sampleDemands: IirgdDemandWithMeta[] = [
  {
    id: '1',
    citizen_id: 'c1',
    station_code: '001',
    status: 'mailbag',
    priority: 'delay',
    openDays: 20,
  },
  {
    id: '2',
    citizen_id: 'c2',
    station_code: '002',
    status: 'cegaf',
    priority: 'alert',
    openDays: 12,
  },
  {
    id: '3',
    citizen_id: 'c3',
    station_code: '003',
    status: 'other_pending',
    priority: 'normal',
    openDays: 2,
  },
]

describe('IirgdPendenciesSummary', () => {
  it('renders 4 summary cards with counts and SLA chips', () => {
    const summary = buildPendencySummary(sampleDemands)
    const wrapper = mount(IirgdPendenciesSummary, {
      props: {
        summary,
        selectedStatus: null,
        selectedPriority: 'all',
      },
      global: { stubs },
    })

    const cards = wrapper.findAll('.ui-card')
    expect(cards).toHaveLength(4)
    expect(wrapper.text()).toContain('Malote')
    expect(wrapper.text()).toContain('Cegaf')
    expect(wrapper.text()).toContain('Sem dados')
    expect(wrapper.text()).toContain('Outra Pendência')
    expect(wrapper.text()).toContain('1 atraso')
    expect(wrapper.text()).toContain('1 alerta')
  })

  it('toggles selectedStatus when clicking a summary card', async () => {
    const summary = buildPendencySummary(sampleDemands)
    const wrapper = mount(IirgdPendenciesSummary, {
      props: {
        summary,
        selectedStatus: null,
        selectedPriority: 'all',
      },
      global: { stubs },
    })

    const cards = wrapper.findAll('.ui-card')
    await cards[0].trigger('click')
    expect(wrapper.emitted('update:selectedStatus')?.[0]).toEqual(['mailbag'])

    await wrapper.setProps({ selectedStatus: 'mailbag' })
    await cards[0].trigger('click')
    expect(wrapper.emitted('update:selectedStatus')?.[1]).toEqual([null])
  })

  it('emits selectedPriority when clicking SLA quick filter buttons', async () => {
    const summary = buildPendencySummary(sampleDemands)
    const wrapper = mount(IirgdPendenciesSummary, {
      props: {
        summary,
        selectedStatus: null,
        selectedPriority: 'all',
      },
      global: { stubs },
    })

    const delayBtn = wrapper.findAll('button').find((b) => b.text().includes('Em Atraso'))
    expect(delayBtn).toBeDefined()
    await delayBtn?.trigger('click')
    expect(wrapper.emitted('update:selectedPriority')?.[0]).toEqual(['delay'])
  })
})
