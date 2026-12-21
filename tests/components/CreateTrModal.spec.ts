import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CreateTrModal from '~/components/trs/CreateTrModal.vue'

const createTrMock = vi.fn()
const fetchEligibleDemandsMock = vi.fn()
const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()

vi.mock('~/composables/useTrs', () => ({
  useTrs: () => ({
    createTr: createTrMock,
    fetchEligibleDemandsForTr: fetchEligibleDemandsMock,
  }),
}))

vi.mock('~/composables/useToast', () => ({
  useToast: () => ({
    success: toastSuccessMock,
    error: toastErrorMock,
  }),
}))

describe('CreateTrModal', () => {
  const stubs = {
    UiModal: {
      props: ['modelValue', 'title'],
      template: '<div v-if="modelValue"><slot /><slot name="actions" /></div>',
    },
    UiAlert: { template: '<div><slot /></div>' },
    UiRow: { template: '<div><slot /></div>' },
    UiCol: { template: '<div><slot /></div>' },
    UiChip: { template: '<span><slot /></span>' },
    UiSelect: {
      props: ['modelValue', 'items'],
      emits: ['update:modelValue'],
      template:
        '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiInput: {
      props: ['modelValue'],
      emits: ['update:modelValue'],
      template:
        '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiTextarea: {
      props: ['modelValue'],
      emits: ['update:modelValue'],
      template:
        '<textarea :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiButton: {
      props: ['disabled', 'loading'],
      template: '<button :disabled="disabled"><slot /></button>',
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    fetchEligibleDemandsMock.mockResolvedValue([])
  })

  it('disables submit when demand has no products', async () => {
    const wrapper = mount(CreateTrModal, {
      props: {
        modelValue: false,
        demandId: '550e8400-e29b-41d4-a716-446655440001',
        demandName: 'Demanda Sem Produtos',
        productsCount: 0,
      },
      global: { stubs },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(wrapper.find('[data-testid="tr-no-products-alert"]').exists()).toBe(true)
    expect(
      wrapper.find('[data-testid="btn-submit-create-tr"]').attributes('disabled'),
    ).toBeDefined()
  })

  it('creates TR when demand has products and valid tr_number is provided', async () => {
    const createdTr = {
      id: 'tr-1',
      tr_number: '00015/2026',
      demand_id: '550e8400-e29b-41d4-a716-446655440001',
    }
    createTrMock.mockResolvedValue(createdTr)

    const wrapper = mount(CreateTrModal, {
      props: {
        modelValue: false,
        demandId: '550e8400-e29b-41d4-a716-446655440001',
        demandName: 'Demanda Com Produtos',
        productsCount: 2,
      },
      global: { stubs },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    await wrapper.find('[data-testid="input-tr-number"]').setValue('00015/2026')
    await (wrapper.vm as unknown as { handleSave: () => Promise<void> }).handleSave()
    await flushPromises()

    expect(toastErrorMock).not.toHaveBeenCalled()
    expect(createTrMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        tr_number: '00015/2026',
      }),
    )
    expect(wrapper.emitted('created')?.[0]).toEqual([createdTr])
  })
})
