import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import ProductRealProductModal from '~/components/products/ProductRealProductModal.vue'

const addRealProductMock = vi.fn().mockResolvedValue({})
const updateRealProductMock = vi.fn().mockResolvedValue({})
const toastSuccessMock = vi.fn()

mockNuxtImport('useToast', () => () => ({ success: toastSuccessMock, error: vi.fn() }))
mockNuxtImport('useProducts', () => () => ({
  addRealProduct: addRealProductMock,
  updateRealProduct: updateRealProductMock,
}))

const stubs = {
  UiModal: { template: '<div><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div><slot /></div>' },
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiCombobox: true,
  UiInput: true,
  UiButton: true,
}

describe('ProductRealProductModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('adds a new real product and emits saved', async () => {
    const wrapper = shallowMount(ProductRealProductModal, {
      props: {
        modelValue: true,
        productId: 'prod-1',
        realProduct: null,
        brandSuggestions: ['Faber-Castell', 'BIC'],
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      brandInput: string
      nameInput: string
      linkInput: string
      saveRealProduct: () => Promise<void>
    }

    vm.brandInput = 'Faber-Castell'
    vm.nameInput = 'Ecolápis Grafite'
    vm.linkInput = 'faber-castell.com.br/lapis'

    await vm.saveRealProduct()
    await flushPromises()

    expect(addRealProductMock).toHaveBeenCalledWith('prod-1', {
      brand: 'Faber-Castell',
      name: 'Ecolápis Grafite',
      link: 'faber-castell.com.br/lapis',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith('Produto real adicionado com sucesso!')
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('updates an existing real product in edit mode', async () => {
    const wrapper = shallowMount(ProductRealProductModal, {
      props: {
        modelValue: true,
        productId: 'prod-1',
        realProduct: {
          id: 'rp-1',
          brand: 'Chamex',
          name: 'Chamex Multi 75g',
          link: 'https://chamex.com.br',
          created_at: '2026-02-01T10:00:00Z',
        },
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      nameInput: string
      saveRealProduct: () => Promise<void>
    }

    vm.nameInput = 'Chamex Office 75g'
    await vm.saveRealProduct()
    await flushPromises()

    expect(updateRealProductMock).toHaveBeenCalledWith('rp-1', {
      brand: 'Chamex',
      name: 'Chamex Office 75g',
      link: 'https://chamex.com.br',
    })
    expect(toastSuccessMock).toHaveBeenCalledWith('Produto real atualizado com sucesso!')
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })
})
