import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandDeleteModal from '~/components/demands/DemandDeleteModal.vue'

const deleteDemandMock = vi.fn().mockResolvedValue({})
const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()

mockNuxtImport('useDemands', () => () => ({
  deleteDemand: deleteDemandMock,
}))

mockNuxtImport('useToast', () => () => ({
  success: toastSuccessMock,
  error: toastErrorMock,
}))

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiButton: {
    props: ['disabled', 'loading'],
    template: '<button :disabled="disabled"><slot /></button>',
  },
}

describe('DemandDeleteModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays demand info and confirms safe delete', async () => {
    const wrapper = mount(DemandDeleteModal, {
      props: {
        modelValue: true,
        demand: {
          id: 'dem-99',
          name: 'Demanda para Excluir',
          process_number: '058.001/2026',
          internal_process_number: '2026-0009',
        } as unknown as Record<string, unknown>,
      },
      global: {
        stubs: commonStubs,
      },
    })

    expect(wrapper.text()).toContain('Demanda para Excluir')
    expect(wrapper.text()).toContain('058.001/2026')
    expect(wrapper.text()).toContain('2026-0009')

    const confirmBtn = wrapper.findAll('button').find((b) => b.text().includes('Sim, Excluir'))
    expect(confirmBtn).toBeDefined()
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(deleteDemandMock).toHaveBeenCalledWith('dem-99')
    expect(toastSuccessMock).toHaveBeenCalledWith(
      expect.stringContaining('Demanda "Demanda para Excluir" excluída com sucesso!'),
    )
    expect(wrapper.emitted('deleted')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})
