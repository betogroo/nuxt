import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import ProductCharacteristicBatchModal from '~/components/products/ProductCharacteristicBatchModal.vue'

const batchUpsertMock = vi.fn().mockResolvedValue({ count: 2 })
const toastSuccessMock = vi.fn()

mockNuxtImport('useToast', () => () => ({ success: toastSuccessMock, error: vi.fn() }))
mockNuxtImport('useProducts', () => () => ({
  batchUpsertProductCharacteristics: batchUpsertMock,
}))

const stubs = {
  UiModal: { template: '<div><slot /><slot name="actions" /></div>' },
  UiTextarea: true,
  UiAlert: { template: '<div><slot /></div>' },
  UiCard: { template: '<div><slot /></div>' },
  UiChip: { template: '<span><slot /></span>' },
  UiButton: true,
}

describe('ProductCharacteristicBatchModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('parses lines and batch upserts characteristics', async () => {
    const wrapper = shallowMount(ProductCharacteristicBatchModal, {
      props: {
        modelValue: true,
        productId: 'prod-1',
        selectableKeys: [{ id: 'k1', name: 'Cor' }],
      },
      global: { stubs },
    })

    const vm = wrapper.vm as unknown as {
      batchText: string
      parsedBatch: { items: Array<{ key: string; value: string }> }
      saveBatchCharacteristics: () => Promise<void>
    }

    vm.batchText = 'Cor: Azul\nPonta: 1.0mm'
    await wrapper.vm.$nextTick()

    expect(vm.parsedBatch.items).toHaveLength(2)

    await vm.saveBatchCharacteristics()
    await flushPromises()

    expect(batchUpsertMock).toHaveBeenCalledWith('prod-1', [
      { key: 'Cor', value: 'Azul' },
      { key: 'Ponta', value: '1.0mm' },
    ])
    expect(toastSuccessMock).toHaveBeenCalledWith(
      expect.stringContaining('2 características inseridas/atualizadas com sucesso!'),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})
