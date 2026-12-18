import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandEditBiddingDocsModal from '~/components/demands/DemandEditBiddingDocsModal.vue'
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

mockNuxtImport('useToast', () => () => toastMock)

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiButton: true,
  DemandBiddingDocumentsFields: true,
}

describe('DemandEditBiddingDocsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads current bidding documents and saves normalized values', async () => {
    const demand = {
      id: 'demand-789',
      dfd_number: '00001/2026',
      reserve_note_number: '2026NR00001',
      risk_matrix_number: '00002/2026',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandEditBiddingDocsModal, {
      props: {
        modelValue: true,
        demand,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      dfdNumber: string
      reserveNoteNumber: string
      riskMatrixNumber: string
      saveBiddingDocuments: () => Promise<void>
    }

    expect(vm.dfdNumber).toBe('00001/2026')
    vm.dfdNumber = '00055/2026'
    vm.reserveNoteNumber = '2026nr00088'
    vm.riskMatrixNumber = '00019/2026'
    await wrapper.vm.$nextTick()

    await vm.saveBiddingDocuments()
    await flushPromises()

    expect(updateDemandMock).toHaveBeenCalledWith('demand-789', {
      dfd_number: '00055/2026',
      reserve_note_number: '2026NR00088',
      risk_matrix_number: '00019/2026',
    })
    expect(toastMock.success).toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})
