import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import DemandFormModal from '~/components/demands/DemandFormModal.vue'

const createDemandMock = vi.fn().mockResolvedValue({ id: 'new-dem-1' })
const updateDemandMock = vi.fn().mockResolvedValue({})

mockNuxtImport('useDemands', () => () => ({
  createDemand: createDemandMock,
  updateDemand: updateDemandMock,
}))

mockNuxtImport('usePermissions', () => () => ({
  isAdmin: ref(true),
}))

mockNuxtImport('useProfile', () => () => ({
  profile: ref({ id: 'user-123', role: 'admin' }),
}))

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiSwitch: true,
  UiInput: true,
  UiSelect: true,
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiButton: true,
  DemandBiddingDocumentsFields: true,
}

describe('DemandFormModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates a new bidding and dispensation demand normalizing bidding documents', async () => {
    const wrapper = shallowMount(DemandFormModal, {
      props: {
        modelValue: true,
        demand: null,
        ceilingsMap: { '2026': 65492.11 },
      },
      global: {
        stubs: commonStubs,
      },
    })

    const vm = wrapper.vm as unknown as {
      name: string
      type: 'consumption' | 'permanent'
      modality: 'dispensation' | 'bidding'
      dfdNumber: string
      reserveNoteNumber: string
      riskMatrixNumber: string
      errors: Record<string, string | undefined>
      saveDemand: () => Promise<void>
    }

    vm.name = 'Pregão Novo'
    vm.type = 'consumption'
    vm.modality = 'bidding'
    vm.dfdNumber = '00012/2026'
    vm.reserveNoteNumber = '2026nr00045'
    vm.riskMatrixNumber = '00003/2026'
    await wrapper.vm.$nextTick()

    await vm.saveDemand()
    await flushPromises()
    expect(vm.errors).toEqual({})

    expect(createDemandMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Pregão Novo',
        modality: 'bidding',
        dfd_number: '00012/2026',
        reserve_note_number: '2026NR00045',
        risk_matrix_number: '00003/2026',
        user_id: 'user-123',
      }),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('updates an existing demand and forces bidding when class ceiling is exceeded', async () => {
    const wrapper = shallowMount(DemandFormModal, {
      props: {
        modelValue: true,
        ceilingsMap: { '2026': 1000 },
        demand: {
          id: 'dem-42',
          name: 'Compra Acima do Teto',
          type: 'consumption',
          modality: 'dispensation',
          created_at: '2026-03-01T10:00:00Z',
          demand_products: [
            {
              quantity: 10,
              reference_price: 200,
              product: {
                product_class_id: '5915',
                product_classes: { id: '5915', name: 'Informática' },
              },
            },
          ] as unknown as Array<Record<string, unknown>>,
        } as unknown as Record<string, unknown>,
      },
      global: {
        stubs: commonStubs,
      },
    })

    const vm = wrapper.vm as unknown as {
      editingCeilingCheck: { isExceeded: boolean }
      modality: string
      saveDemand: () => Promise<void>
    }

    expect(vm.editingCeilingCheck.isExceeded).toBe(true)
    expect(vm.modality).toBe('bidding')

    await vm.saveDemand()
    await flushPromises()

    expect(updateDemandMock).toHaveBeenCalledWith(
      'dem-42',
      expect.objectContaining({
        name: 'Compra Acima do Teto',
        modality: 'bidding',
      }),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })
})
