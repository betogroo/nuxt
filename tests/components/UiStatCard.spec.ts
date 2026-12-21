import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import UiStatCard from '~/components/ui/UiStatCard.vue'

const vuetify = createVuetify({ components, directives })

describe('UiStatCard', () => {
  it('renders stacked KPI label, value, and subtitle by default', () => {
    const wrapper = mount(UiStatCard, {
      props: {
        label: 'Acumulado Gasto no Ano',
        value: 'R$ 15.000,00',
        subtitle: 'Soma dos resultados de disputa empenhados',
        icon: 'currency',
        color: 'success',
        valueColor: 'success',
      },
      global: {
        plugins: [vuetify],
      },
    })

    expect(wrapper.text()).toContain('Acumulado Gasto no Ano')
    expect(wrapper.text()).toContain('R$ 15.000,00')
    expect(wrapper.text()).toContain('Soma dos resultados de disputa empenhados')
    expect(wrapper.find('.text-success').exists()).toBe(true)
  })

  it('renders compact horizontal layout and emits click when interactive', async () => {
    const wrapper = mount(UiStatCard, {
      props: {
        label: 'Tarefas Pendentes',
        value: 6,
        icon: 'clipboardClock',
        color: 'warning',
        compact: true,
        clickable: true,
        highlight: true,
      },
      global: {
        plugins: [vuetify],
      },
    })

    expect(wrapper.text()).toContain('Tarefas Pendentes')
    expect(wrapper.text()).toContain('6')
    expect(wrapper.classes()).toContain('ui-stat-card--interactive')
    expect(wrapper.classes()).toContain('ui-stat-card--highlight-warning')

    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('renders skeleton loader when loading is true or value is undefined', () => {
    const wrapper = mount(UiStatCard, {
      props: {
        label: 'Usuários',
        loading: true,
      },
      global: {
        plugins: [vuetify],
      },
    })

    const skeleton = wrapper.findComponent({ name: 'VSkeletonLoader' })
    expect(skeleton.exists()).toBe(true)
  })
})
