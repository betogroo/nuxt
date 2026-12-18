import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandSupplierSnapshotModal from '~/components/demands/DemandSupplierSnapshotModal.vue'
import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'

const { updateSnapshotMock, toastMock } = vi.hoisted(() => ({
  updateSnapshotMock: vi.fn().mockResolvedValue({}),
  toastMock: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

mockNuxtImport('useSuppliers', () => () => ({
  updateSupplierNameSnapshotInDemand: updateSnapshotMock,
}))

mockNuxtImport('useToast', () => () => toastMock)

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiChip: { template: '<span><slot /></span>' },
  UiInput: true,
  UiCheckbox: true,
  UiButton: true,
}

describe('DemandSupplierSnapshotModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('pre-fills supplier name and updates snapshot in demand', async () => {
    const supplier = {
      id: 'sup-1',
      company_name: 'Fornecedor Antigo ME',
      current_company_name: 'Fornecedor Novo LTDA',
      former_company_names: ['Fornecedor Antigo ME'],
      cnpj: '12345678000190',
    } as unknown as WinningSupplierSummaryItem

    const wrapper = shallowMount(DemandSupplierSnapshotModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        supplier,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      snapshotSupplierNameInput: string
      alsoUpdateCurrentSupplierName: boolean
      handleConfirmSupplierSnapshot: () => Promise<void>
    }

    expect(vm.snapshotSupplierNameInput).toBe('Fornecedor Antigo ME')
    vm.snapshotSupplierNameInput = '  Fornecedor Histórico S/A  '
    vm.alsoUpdateCurrentSupplierName = true

    await vm.handleConfirmSupplierSnapshot()
    await flushPromises()

    expect(updateSnapshotMock).toHaveBeenCalledWith({
      demandId: 'demand-123',
      supplierId: 'sup-1',
      snapshotName: 'Fornecedor Histórico S/A',
      alsoUpdateCurrentCompanyName: true,
    })
    expect(toastMock.success).toHaveBeenCalled()
    expect(wrapper.emitted('updated')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})
