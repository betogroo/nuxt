import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import ProductCharacteristicModal from '~/components/products/ProductCharacteristicModal.vue'

const upsertProductCharacteristicMock = vi.fn().mockResolvedValue({})
const fetchDistinctValuesForKeyMock = vi.fn().mockResolvedValue(['110V', '220V'])
const toastSuccessMock = vi.fn()

mockNuxtImport('useToast', () => () => ({ success: toastSuccessMock, error: vi.fn() }))
mockNuxtImport('useProducts', () => () => ({
  upsertProductCharacteristic: upsertProductCharacteristicMock,
}))
mockNuxtImport('useProductCharacteristics', () => () => ({
  fetchDistinctValuesForKey: fetchDistinctValuesForKeyMock,
}))

const stubs = {
  UiModal: { template: '<div><slot /><slot name="actions" /></div>' },
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiCombobox: true,
  UiAlert: { template: '<div><slot /></div>' },
  UiButton: true,
}

describe('ProductCharacteristicModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('saves characteristic and clears fields when keepOpen is true', async () => {
    const wrapper = shallowMount(ProductCharacteristicModal, {
      props: {
        modelValue: true,
        productId: 'prod-1',
        characteristic: null,
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      keyInput: string
      valueInput: string
      saveCharacteristic: (keepOpen?: boolean) => Promise<void>
    }

    vm.keyInput = 'Voltagem'
    vm.valueInput = '220V'
    await vm.saveCharacteristic(true)
    await flushPromises()

    expect(upsertProductCharacteristicMock).toHaveBeenCalledWith('prod-1', 'Voltagem', '220V')
    expect(toastSuccessMock).toHaveBeenCalledWith('Característica vinculada ao produto!')
    expect(vm.keyInput).toBe('')
    expect(vm.valueInput).toBe('')
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('prepopulates key and value in edit mode and closes on save', async () => {
    const wrapper = shallowMount(ProductCharacteristicModal, {
      props: {
        modelValue: true,
        productId: 'prod-1',
        characteristic: {
          id: 'char-1',
          key_id: 'k-1',
          key_name: 'Ponta',
          value: '1.0mm',
          is_pending: false,
          is_active: true,
        },
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      keyInput: string
      valueInput: string
      isEditing: boolean
      saveCharacteristic: (keepOpen?: boolean) => Promise<void>
    }

    expect(vm.isEditing).toBe(true)
    expect(vm.keyInput).toBe('Ponta')
    expect(vm.valueInput).toBe('1.0mm')

    vm.valueInput = '0.7mm'
    await vm.saveCharacteristic(false)
    await flushPromises()

    expect(upsertProductCharacteristicMock).toHaveBeenCalledWith('prod-1', 'Ponta', '0.7mm')
    expect(toastSuccessMock).toHaveBeenCalledWith('Característica atualizada com sucesso!')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})
