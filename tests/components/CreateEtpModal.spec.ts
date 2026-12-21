import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CreateEtpModal from '~/components/etps/CreateEtpModal.vue'

const createEtpMock = vi.fn()
const fetchEligibleDemandsMock = vi.fn()
const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()

vi.mock('~/composables/useEtps', () => ({
  useEtps: () => ({
    createEtp: createEtpMock,
    fetchEligibleDemandsForEtp: fetchEligibleDemandsMock,
  }),
}))

vi.mock('~/composables/useToast', () => ({
  useToast: () => ({
    success: toastSuccessMock,
    error: toastErrorMock,
  }),
}))

describe('CreateEtpModal', () => {
  const stubs = {
    UiModal: {
      props: ['modelValue', 'title'],
      template: '<div v-if="modelValue" class="ui-modal"><slot /><slot name="actions" /></div>',
    },
    UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
    UiRow: { template: '<div class="ui-row"><slot /></div>' },
    UiCol: { template: '<div class="ui-col"><slot /></div>' },
    UiChip: { template: '<span class="ui-chip"><slot /></span>' },
    UiSelect: {
      props: ['modelValue', 'items', 'label'],
      emits: ['update:modelValue'],
      template:
        '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiInput: {
      props: ['modelValue', 'label', 'errorMessages'],
      emits: ['update:modelValue'],
      template:
        '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiTextarea: {
      props: ['modelValue', 'label'],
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

  it('disables submit and shows warning when demand has no products', async () => {
    const wrapper = mount(CreateEtpModal, {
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

    expect(wrapper.find('[data-testid="etp-no-products-alert"]').exists()).toBe(true)
    const submitBtn = wrapper.find('[data-testid="btn-submit-create-etp"]')
    expect(submitBtn.attributes('disabled')).toBeDefined()
  })

  it('creates ETP when demand has products and valid etp_number is provided', async () => {
    const createdEtp = {
      id: 'etp-created-1',
      etp_number: '00008/2026',
      demand_id: '550e8400-e29b-41d4-a716-446655440001',
    }
    createEtpMock.mockResolvedValue(createdEtp)

    const wrapper = mount(CreateEtpModal, {
      props: {
        modelValue: false,
        demandId: '550e8400-e29b-41d4-a716-446655440001',
        demandName: 'Demanda Com Produtos',
        productsCount: 3,
      },
      global: { stubs },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const etpInput = wrapper.find('[data-testid="input-etp-number"]')
    await etpInput.setValue('00008/2026')
    await (wrapper.vm as unknown as { handleSave: () => Promise<void> }).handleSave()
    await flushPromises()

    expect(toastErrorMock).not.toHaveBeenCalled()
    expect(createEtpMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        etp_number: '00008/2026',
      }),
    )
    expect(wrapper.emitted('created')?.[0]).toEqual([createdEtp])
  })
})
