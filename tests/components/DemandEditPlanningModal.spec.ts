import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import DemandEditPlanningModal from '~/components/demands/DemandEditPlanningModal.vue'
import type { DemandRow } from '~/composables/useDemands'

const { updateDemandMock, toastMock } = vi.hoisted(() => ({
  updateDemandMock: vi.fn().mockResolvedValue({}),
  toastMock: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

mockNuxtImport('useDemands', () => () => ({
  updateDemand: updateDemandMock,
}))

mockNuxtImport('usePermissions', () => () => ({
  isAdmin: ref(true),
}))

mockNuxtImport('useToast', () => () => toastMock)

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiInput: true,
  UiSelect: true,
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiButton: true,
  DemandBiddingDocumentsFields: true,
}

const baseCeilingCheck = {
  isExceeded: false,
  ceilingAmount: 65492.11,
  exceedingClasses: [],
}

describe('DemandEditPlanningModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('populates planning fields from demand prop and saves updates including admin internal_process_number', async () => {
    const demand = {
      id: 'demand-123',
      name: 'Demanda de Teste',
      type: 'consumption',
      modality: 'dispensation',
      internal_process_number: '2026-0001',
      process_number: '058.00100793/2026-21',
      id_pca: 'PCA-2026',
      contract_number: '12345',
      siafem_number: '2026NE0001',
      status: 'planning',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandEditPlanningModal, {
      props: {
        modelValue: true,
        demand,
        ceilingCheck: baseCeilingCheck,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      epName: string
      epProcess: string
      epInternalProcess: string
      epReserveNoteNumber: string
      savePlanning: () => Promise<void>
    }

    expect(vm.epName).toBe('Demanda de Teste')
    expect(vm.epProcess).toBe('058.00100793/2026-21')
    expect(vm.epInternalProcess).toBe('2026-0001')

    vm.epProcess = '058.00100793/2026-99'
    vm.epInternalProcess = '2026-0042'
    vm.epReserveNoteNumber = '2026nr00010'
    await wrapper.vm.$nextTick()

    await vm.savePlanning()
    await flushPromises()

    expect(updateDemandMock).toHaveBeenCalledWith(
      'demand-123',
      expect.objectContaining({
        name: 'Demanda de Teste',
        process_number: '058.00100793/2026-99',
        internal_process_number: '2026-0042',
        reserve_note_number: '2026NR00010',
      }),
    )
    expect(toastMock.success).toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('forces modality to bidding when class ceiling is exceeded', async () => {
    const demand = {
      id: 'demand-456',
      name: 'Demanda Acima do Teto',
      type: 'consumption',
      modality: 'dispensation',
      status: 'planning',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandEditPlanningModal, {
      props: {
        modelValue: true,
        demand,
        ceilingCheck: {
          isExceeded: true,
          ceilingAmount: 1000,
          exceedingClasses: [{ classId: '5915', label: 'Informática', totalAmount: 2500 }],
        },
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      epModality: string
      savePlanning: () => Promise<void>
    }

    expect(vm.epModality).toBe('bidding')

    await vm.savePlanning()
    await flushPromises()

    expect(updateDemandMock).toHaveBeenCalledWith(
      'demand-456',
      expect.objectContaining({
        modality: 'bidding',
      }),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })
})
