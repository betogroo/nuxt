import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import TrTemplatePage from '~/pages/admin/tr-template.vue'

const fetchTrDefaultTemplateMock = vi.fn()
const saveTrDefaultTemplateMock = vi.fn()
const resetTrDefaultTemplateMock = vi.fn()
const toastSuccessMock = vi.fn()

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useSystemSettings', () => () => ({
  fetchTrDefaultTemplate: fetchTrDefaultTemplateMock,
  saveTrDefaultTemplate: saveTrDefaultTemplateMock,
  resetTrDefaultTemplate: resetTrDefaultTemplateMock,
}))
mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  error: vi.fn(),
  info: vi.fn(),
}))

describe('Admin TR Template Page', () => {
  const stubs = {
    UiContainer: { template: '<div><slot /></div>' },
    UiCard: { template: '<div><slot /></div>' },
    UiButton: {
      props: ['disabled', 'loading'],
      template: '<button :disabled="disabled"><slot /></button>',
    },
    UiChip: { template: '<span><slot /></span>' },
    UiProgressCircular: { template: '<div />' },
    UiTextarea: {
      props: ['modelValue'],
      emits: ['update:modelValue'],
      template:
        '<textarea :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiModal: {
      props: ['modelValue'],
      template: '<div v-if="modelValue"><slot /><slot name="actions" /></div>',
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    fetchTrDefaultTemplateMock.mockResolvedValue({
      solution_description: 'Solução customizada',
    })
    saveTrDefaultTemplateMock.mockImplementation(async (payload) => payload)
    resetTrDefaultTemplateMock.mockResolvedValue({})
  })

  it('loads all 11 blocks and saves customized TR template', async () => {
    const wrapper = mount(TrTemplatePage, { global: { stubs } })
    await flushPromises()

    for (let i = 1; i <= 11; i++) {
      expect(wrapper.find(`[data-testid="tr-template-section-${i}"]`).exists()).toBe(true)
    }

    await wrapper
      .find('[data-testid="textarea-tr-template-solution_description"]')
      .setValue('Nova solução padrão {{processo_sei}}')
    await wrapper.find('[data-testid="btn-save-tr-template"]').trigger('click')
    await flushPromises()

    expect(saveTrDefaultTemplateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        solution_description: 'Nova solução padrão {{processo_sei}}',
      }),
    )
    expect(toastSuccessMock).toHaveBeenCalled()
  })
})
