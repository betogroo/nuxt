import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CreateContractingNoticeModal from '~/components/contracting-notices/CreateContractingNoticeModal.vue'

const createNoticeMock = vi.fn()
const fetchEligibleDemandsMock = vi.fn()
const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()

vi.mock('~/composables/useContractingNotices', () => ({
  useContractingNotices: () => ({
    createContractingNotice: createNoticeMock,
    fetchEligibleDemandsForNotice: fetchEligibleDemandsMock,
  }),
}))

vi.mock('~/composables/useToast', () => ({
  useToast: () => ({
    success: toastSuccessMock,
    error: toastErrorMock,
  }),
}))

describe('CreateContractingNoticeModal', () => {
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
      props: ['modelValue', 'disabled'],
      emits: ['update:modelValue'],
      template:
        '<input :disabled="disabled" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    UiTextarea: {
      props: ['modelValue', 'disabled'],
      emits: ['update:modelValue'],
      template:
        '<textarea :disabled="disabled" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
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

  it('blocks creation when demand modality is bidding (Pregão)', async () => {
    const wrapper = mount(CreateContractingNoticeModal, {
      props: {
        modelValue: false,
        demandId: '550e8400-e29b-41d4-a716-446655440001',
        demandName: 'Demanda Pregão',
        demandModality: 'bidding',
        productsCount: 3,
      },
      global: { stubs },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(wrapper.find('[data-testid="contracting-notice-bidding-blocked-alert"]').exists()).toBe(
      true,
    )
    expect(
      wrapper.find('[data-testid="btn-submit-create-contracting-notice"]').attributes('disabled'),
    ).toBeDefined()
  })

  it('disables submit when demand has no products', async () => {
    const wrapper = mount(CreateContractingNoticeModal, {
      props: {
        modelValue: false,
        demandId: '550e8400-e29b-41d4-a716-446655440001',
        demandName: 'Demanda Sem Produtos',
        demandModality: 'dispensation',
        productsCount: 0,
      },
      global: { stubs },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(wrapper.find('[data-testid="contracting-notice-no-products-alert"]').exists()).toBe(true)
    expect(
      wrapper.find('[data-testid="btn-submit-create-contracting-notice"]').attributes('disabled'),
    ).toBeDefined()
  })

  it('creates contracting notice when demand is dispensation with products and valid 5-digit number', async () => {
    const createdNotice = {
      id: 'notice-1',
      notice_number: '90015/2026',
      demand_id: '550e8400-e29b-41d4-a716-446655440001',
    }
    createNoticeMock.mockResolvedValue(createdNotice)

    const wrapper = mount(CreateContractingNoticeModal, {
      props: {
        modelValue: false,
        demandId: '550e8400-e29b-41d4-a716-446655440001',
        demandName: 'Demanda Dispensa',
        demandModality: 'dispensation',
        productsCount: 2,
      },
      global: { stubs },
    })

    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    await wrapper.find('[data-testid="input-contracting-notice-number"]').setValue('90015/2026')
    await (wrapper.vm as unknown as { handleSave: () => Promise<void> }).handleSave()
    await flushPromises()

    expect(toastErrorMock).not.toHaveBeenCalled()
    expect(createNoticeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        notice_number: '90015/2026',
      }),
    )
    expect(wrapper.emitted('created')?.[0]).toEqual([createdNotice])
  })
})
