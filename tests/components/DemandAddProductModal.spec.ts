import { flushPromises, shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandAddProductModal from '~/components/demands/DemandAddProductModal.vue'

const { addDemandItemMock, resolveOrCreateUnitMock } = vi.hoisted(() => ({
  addDemandItemMock: vi.fn().mockResolvedValue({}),
  resolveOrCreateUnitMock: vi.fn().mockResolvedValue('unit-1'),
}))

mockNuxtImport('useDemandProducts', () => () => ({
  addDemandItemWithDependencies: addDemandItemMock,
}))

mockNuxtImport('useMeasurementUnits', () => () => ({
  resolveOrCreateUnit: resolveOrCreateUnitMock,
}))

mockNuxtImport('useSystemSettings', () => () => ({
  getCeilingForYear: vi.fn().mockReturnValue({ amount: 65492.11, isConfigured: true }),
}))

const commonStubs = {
  UiModal: { template: '<div class="ui-modal"><slot /><slot name="actions" /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiAutocomplete: true,
  UiButton: true,
  UiSwitch: true,
  UiInput: true,
  MeasurementUnitSelect: true,
  DemandProductClassBalanceCard: true,
}

describe('DemandAddProductModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('resolves final unit and calls addDemandItemWithDependencies with alias', async () => {
    const wrapper = shallowMount(DemandAddProductModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        demandYear: 2026,
        allMeasurementUnits: [
          {
            id: 'unit-1',
            name: 'CX',
            measurement_unit_aliases: [{ id: 'alias-1', code: 38, name: 'Caixa' }],
          },
        ],
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      isNewProductMode: boolean
      selectedProductId: string | null
      selectedUnitSearch: string
      selectedAliasId: string | null
      itemQuantity: number
      itemReferencePrice: number | null
      saveError: string
      saveToDemand: () => Promise<void>
    }

    vm.isNewProductMode = false
    vm.selectedProductId = 'prod-1'
    vm.selectedUnitSearch = 'cx'
    vm.selectedAliasId = 'alias-1'
    vm.itemQuantity = 10
    vm.itemReferencePrice = 5.5

    await vm.saveToDemand()
    await flushPromises()

    expect(vm.saveError).toBe('')
    expect(resolveOrCreateUnitMock).toHaveBeenCalledWith('cx')
    expect(addDemandItemMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demandId: 'demand-123',
        selectedProductId: 'prod-1',
        finalUnitId: 'unit-1',
        selectedAliasId: 'alias-1',
        itemQuantity: 10,
        itemReferencePrice: 5.5,
      }),
    )
    expect(wrapper.emitted('added')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('sets validation error when alias is neither selected nor suggested', async () => {
    const wrapper = shallowMount(DemandAddProductModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        demandYear: 2026,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      selectedProductId: string | null
      selectedAliasId: string | null
      isSuggestingAlias: boolean
      saveError: string
      saveToDemand: () => Promise<void>
    }

    vm.selectedProductId = 'prod-1'
    vm.selectedAliasId = null
    vm.isSuggestingAlias = false

    await vm.saveToDemand()

    expect(vm.saveError).toBe('Selecione ou sugira um registro alternativo (alias) para o item.')
    expect(addDemandItemMock).not.toHaveBeenCalled()
  })

  it('passes new product, class, cat_mat, cat_bec and suggested alias to addDemandItemWithDependencies', async () => {
    const wrapper = shallowMount(DemandAddProductModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        demandYear: 2026,
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      isNewProductMode: boolean
      newProductName: string
      newProductExpenseNatureId: string | null
      newProductClassId: string | null
      isSuggestingClass: boolean
      newProductCatMat: number | null
      newProductCatBec: number | null
      selectedUnitSearch: string
      isSuggestingAlias: boolean
      suggestedAliasCode: number | null
      suggestedAliasName: string
      itemQuantity: number
      itemReferencePrice: number | null
      saveToDemand: () => Promise<void>
    }

    vm.isNewProductMode = true
    vm.newProductName = 'Teclado Mecânico'
    vm.newProductExpenseNatureId = '33903000'
    vm.newProductClassId = '5915'
    vm.isSuggestingClass = false
    vm.newProductCatMat = 123456
    vm.newProductCatBec = 78910
    vm.selectedUnitSearch = 'un'
    vm.isSuggestingAlias = true
    vm.suggestedAliasCode = 201
    vm.suggestedAliasName = 'Pacote 100'
    vm.itemQuantity = 2
    vm.itemReferencePrice = 150

    await vm.saveToDemand()
    await flushPromises()

    expect(addDemandItemMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demandId: 'demand-123',
        isNewProductMode: true,
        newProductName: 'Teclado Mecânico',
        newProductExpenseNatureId: '33903000',
        newProductClassId: '5915',
        isSuggestingClass: false,
        newProductCatMat: 123456,
        newProductCatBec: 78910,
        isSuggestingAlias: true,
        suggestedAliasCode: 201,
        suggestedAliasName: 'Pacote 100',
      }),
    )
    expect(wrapper.emitted('added')).toHaveLength(1)
  })

  it('auto-selects first product unit when a product is selected', async () => {
    const wrapper = shallowMount(DemandAddProductModal, {
      props: {
        modelValue: true,
        demandId: 'demand-123',
        demandYear: 2026,
        allProducts: [
          {
            id: 'prod-1',
            name: 'Caneta',
            product_units: [{ measurement_units: { id: 'u1', name: 'Unidade' } }],
          },
        ],
      },
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      selectedProductId: string | null
      selectedUnitSearch: string
    }

    vm.selectedProductId = 'prod-1'
    await wrapper.vm.$nextTick()

    expect(vm.selectedUnitSearch).toBe('Unidade')
  })
})
