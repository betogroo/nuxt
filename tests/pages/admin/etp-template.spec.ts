import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import EtpTemplatePage from '~/pages/admin/etp-template.vue'

const fetchEtpDefaultTemplateMock = vi.fn()
const saveEtpDefaultTemplateMock = vi.fn()
const resetEtpDefaultTemplateMock = vi.fn()
const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useSystemSettings', () => () => ({
  fetchEtpDefaultTemplate: fetchEtpDefaultTemplateMock,
  saveEtpDefaultTemplate: saveEtpDefaultTemplateMock,
  resetEtpDefaultTemplate: resetEtpDefaultTemplateMock,
}))
mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  error: toastErrorMock,
  info: vi.fn(),
}))

describe('Admin ETP Template Page', () => {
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
      props: ['modelValue', 'label'],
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
    fetchEtpDefaultTemplateMock.mockResolvedValue({
      requesting_area: 'Setor Customizado',
    })
    saveEtpDefaultTemplateMock.mockImplementation(async (payload) => payload)
    resetEtpDefaultTemplateMock.mockResolvedValue({})
  })

  it('loads all 16 sections and saves customized template', async () => {
    const wrapper = mount(EtpTemplatePage, {
      global: { stubs },
    })
    await flushPromises()

    for (let i = 1; i <= 16; i++) {
      expect(wrapper.find(`[data-testid="template-section-${i}"]`).exists()).toBe(true)
    }

    const areaInput = wrapper.find('[data-testid="textarea-template-requesting_area"]')
    await areaInput.setValue('Novo Setor Padrão {{processo_sei}}')
    await wrapper.find('[data-testid="btn-save-etp-template"]').trigger('click')
    await flushPromises()

    expect(saveEtpDefaultTemplateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        requesting_area: 'Novo Setor Padrão {{processo_sei}}',
      }),
    )
    expect(toastSuccessMock).toHaveBeenCalled()
  })

  it('restores section default when clicking restore button', async () => {
    const wrapper = mount(EtpTemplatePage, {
      global: { stubs },
    })
    await flushPromises()

    const restoreBtn = wrapper.find('[data-testid="btn-restore-section-3"]')
    expect(restoreBtn.exists()).toBe(true)
    await restoreBtn.trigger('click')
    await flushPromises()

    const areaInput = wrapper.find('[data-testid="textarea-template-requesting_area"]')
      .element as HTMLTextAreaElement
    expect(areaInput.value).toBe('Setor de Almoxarifado')
  })
})
