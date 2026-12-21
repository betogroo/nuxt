import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandReplaceEstablishmentModal from '~/components/demands/DemandReplaceEstablishmentModal.vue'
import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'

const { replaceSupplierMock, toastMock } = vi.hoisted(() => ({
  replaceSupplierMock: vi.fn().mockResolvedValue({ updatedCount: 3, skippedCommittedCount: 0 }),
  toastMock: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

mockNuxtImport('useSuppliers', () => () => ({
  replaceSupplierInDemandBids: replaceSupplierMock,
}))

mockNuxtImport('useToast', () => () => toastMock)

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiChip: { template: '<span><slot /></span>' },
  UiSelect: true,
  UiButton: true,
}

const baseSupplier = {
  id: 'sup-matriz',
  company_name: 'Empresa Alpha LTDA',
  cnpj: '12345678000190',
} as unknown as WinningSupplierSummaryItem

const relatedEstablishments = [
  {
    id: 'sup-filial',
    company_name: 'Empresa Alpha Filial SP',
    cnpj: '12345678000271',
  },
]

describe('DemandReplaceEstablishmentModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('pre-selects first related establishment, calls replaceSupplierInDemandBids and emits replaced', async () => {
    replaceSupplierMock.mockResolvedValueOnce({ updatedCount: 2, skippedCommittedCount: 0 })

    const wrapper = shallowMount(DemandReplaceEstablishmentModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        supplier: baseSupplier,
        relatedEstablishments,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      targetReplacementSupplierId: string | null
      handleConfirmReplaceEstablishment: () => Promise<void>
    }

    expect(vm.targetReplacementSupplierId).toBe('sup-filial')

    await vm.handleConfirmReplaceEstablishment()
    await flushPromises()

    expect(replaceSupplierMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demandId: 'demand-123',
        fromSupplierId: 'sup-matriz',
        toSupplierId: 'sup-filial',
      }),
    )
    expect(toastMock.success).toHaveBeenCalled()
    expect(wrapper.emitted('replaced')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('shows warning toast when some committed items were skipped', async () => {
    replaceSupplierMock.mockResolvedValueOnce({ updatedCount: 1, skippedCommittedCount: 2 })

    const wrapper = shallowMount(DemandReplaceEstablishmentModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        supplier: baseSupplier,
        relatedEstablishments,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      handleConfirmReplaceEstablishment: () => Promise<void>
    }

    await vm.handleConfirmReplaceEstablishment()
    await flushPromises()

    expect(toastMock.warning).toHaveBeenCalled()
    expect(wrapper.emitted('replaced')).toHaveLength(1)
  })
})
