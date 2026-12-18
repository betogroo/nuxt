import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import ProductEditModal from '~/components/products/ProductEditModal.vue'

const updateProductMock = vi.fn().mockResolvedValue({})
const registerPendingExpenseNatureMock = vi.fn().mockResolvedValue({ id: '339099', name: 'Nova' })
const registerPendingProductClassMock = vi
  .fn()
  .mockResolvedValue({ id: '9999', name: 'Nova Classe' })
const toastSuccessMock = vi.fn()

mockNuxtImport('useToast', () => () => ({ success: toastSuccessMock, error: vi.fn() }))
mockNuxtImport('useProducts', () => () => ({ updateProduct: updateProductMock }))
mockNuxtImport('useExpenseNatures', () => () => ({
  registerPendingExpenseNature: registerPendingExpenseNatureMock,
}))
mockNuxtImport('useProductClasses', () => () => ({
  registerPendingProductClass: registerPendingProductClassMock,
}))

const stubs = {
  UiModal: { template: '<div><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div><slot /></div>' },
  UiInput: true,
  UiSwitch: true,
  UiAutocomplete: true,
  UiButton: true,
}

describe('ProductEditModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('prepopulates fields and updates product including suggested pending catalog items', async () => {
    const wrapper = shallowMount(ProductEditModal, {
      props: {
        modelValue: true,
        productId: 'prod-1',
        product: {
          id: 'prod-1',
          name: 'Papel A4',
          expense_nature_id: '339030',
          product_class_id: '7510',
          cat_mat: 123456,
          cat_bec: 78910,
          is_active: true,
        },
        expenseNatures: [{ id: '339030', name: 'Consumo' }],
        productClasses: [{ id: '7510', name: 'Escritório' }],
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      name: string
      isSuggestingNature: boolean
      suggestedNatureId: string
      suggestedNatureName: string
      saveProductEdit: () => Promise<void>
    }

    expect(vm.name).toBe('Papel A4')
    vm.name = 'Papel A4 75g'
    vm.isSuggestingNature = true
    vm.suggestedNatureId = '339099'
    vm.suggestedNatureName = 'Nova Natureza'
    await wrapper.vm.$nextTick()

    await vm.saveProductEdit()
    await flushPromises()

    expect(registerPendingExpenseNatureMock).toHaveBeenCalledWith({
      id: '339099',
      name: 'Nova Natureza',
    })
    expect(updateProductMock).toHaveBeenCalledWith(
      'prod-1',
      expect.objectContaining({
        name: 'Papel A4 75g',
        expense_nature_id: '339099',
      }),
    )
    expect(toastSuccessMock).toHaveBeenCalledWith('Produto atualizado com sucesso!')
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})
