import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import UiEmptyState from '~/components/ui/UiEmptyState.vue'

const vuetify = createVuetify({ components, directives })

describe('UiEmptyState', () => {
  it('renders title and optional description', () => {
    const wrapper = mount(UiEmptyState, {
      props: {
        title: 'Nenhum produto encontrado',
        description: 'Cadastre um novo produto ou limpe os filtros.',
        icon: 'product',
      },
      global: {
        plugins: [vuetify],
      },
    })

    expect(wrapper.text()).toContain('Nenhum produto encontrado')
    expect(wrapper.text()).toContain('Cadastre um novo produto ou limpe os filtros.')
    expect(wrapper.find('.py-10').exists()).toBe(true)
  })

  it('applies compact layout classes when compact is true', () => {
    const wrapper = mount(UiEmptyState, {
      props: {
        title: 'Tabela vazia',
        compact: true,
      },
      global: {
        plugins: [vuetify],
      },
    })

    expect(wrapper.find('.py-4').exists()).toBe(true)
    expect(wrapper.text()).toContain('Tabela vazia')
  })

  it('renders CTA actions passed via default or actions slot', () => {
    const wrapper = mount(UiEmptyState, {
      props: {
        title: 'Sem registros',
      },
      slots: {
        default: '<button class="cta-btn">Cadastrar item</button>',
      },
      global: {
        plugins: [vuetify],
      },
    })

    const btn = wrapper.find('.cta-btn')
    expect(btn.exists()).toBe(true)
    expect(btn.text()).toBe('Cadastrar item')
  })
})
