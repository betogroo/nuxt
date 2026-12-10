import { describe, it, expect, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import DemandItemsPage from '~/pages/demands/[id]/index.vue'

const {
  mockProductsList,
  mockDemandData,
  mockDemandPending,
  mockDemandProducts,
  mockUpdateDemandDb,
  mockRoute,
  mockRouterPush,
  mockRouterReplace,
  mockDownloadDemandCatalogCsv,
  mockToast,
  mockLogAction,
} = vi.hoisted(() => ({
  mockProductsList: { value: [] as unknown[] },
  mockDemandData: { value: null as Record<string, unknown> | null },
  mockDemandPending: { value: false },
  mockDemandProducts: { value: [] as unknown[] },
  mockUpdateDemandDb: vi.fn().mockResolvedValue({}),
  mockRoute: {
    params: { id: 'demand-123' },
    query: {} as Record<string, unknown>,
  },
  mockRouterPush: vi.fn(),
  mockRouterReplace: vi.fn(),
  mockDownloadDemandCatalogCsv: vi.fn(),
  mockToast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
  mockLogAction: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('~/utils/demandCatalogCsv', () => ({
  downloadDemandCatalogCsv: mockDownloadDemandCatalogCsv,
}))

mockNuxtImport('useAsyncData', () => (key: string) => {
  if (key === 'all-active-products') {
    return { data: mockProductsList, pending: { value: false }, refresh: vi.fn() }
  }
  if (key === 'demand-demand-123') {
    return { data: mockDemandData, pending: mockDemandPending, refresh: vi.fn() }
  }
  if (key === 'demand-items-demand-123') {
    return { data: mockDemandProducts, pending: { value: false }, refresh: vi.fn() }
  }
  return { data: { value: [] }, pending: { value: false }, refresh: vi.fn() }
})
mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('useMeasurementUnits', () => () => ({
  fetchAliases: vi.fn().mockResolvedValue([]),
  resolveOrCreateUnit: vi.fn().mockResolvedValue('unit-1'),
  registerPendingAliasAndUnit: vi.fn().mockResolvedValue({ alias: {}, unit: {} }),
}))
const getFutureDate = (daysAhead: number): string => {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

mockNuxtImport('useSystemSettings', () => () => ({
  fetchProductClassAnnualCeilings: vi.fn().mockResolvedValue({ '2026': 65492.11 }),
  getCeilingForYear: vi.fn().mockReturnValue({ amount: 65492.11, isConfigured: true }),
}))
mockNuxtImport('useDemandReports', () => () => ({
  fetchDemandsForClassSpending: vi.fn().mockResolvedValue([]),
  resolveDemandYear: vi.fn().mockReturnValue(new Date().getFullYear()),
}))
mockNuxtImport('useSupabaseClient', () => () => ({
  from: vi.fn().mockReturnValue({
    insert: vi.fn().mockReturnValue({
      select: vi
        .fn()
        .mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'new-unit' } }) }),
    }),
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    }),
  }),
}))
const mockAddDemandItemWithDependencies = vi.fn().mockResolvedValue({})
const mockUpdateDemandItemWithDependencies = vi.fn().mockResolvedValue({})

mockNuxtImport('useProductClasses', () => () => ({
  fetchAllActiveProductClasses: vi.fn().mockResolvedValue([]),
}))
mockNuxtImport('useDemandProducts', () => () => ({
  fetchDemandItemDetails: vi.fn().mockResolvedValue({}),
  addDemandItemWithDependencies: mockAddDemandItemWithDependencies,
  updateDemandItemWithDependencies: mockUpdateDemandItemWithDependencies,
  removeDemandProduct: vi.fn().mockResolvedValue({}),
}))
mockNuxtImport('useRoute', () => () => mockRoute)
mockNuxtImport('useRouter', () => () => ({
  push: mockRouterPush,
  replace: mockRouterReplace,
}))
mockNuxtImport('useSupabaseUser', () => () => ({
  value: { id: 'user-1' },
}))
mockNuxtImport('useProfile', () => () => ({
  profile: { value: { id: 'user-1', role: 'admin' } },
  fetchAllProfiles: vi.fn().mockResolvedValue([]),
}))
mockNuxtImport('useDemands', () => () => ({
  fetchDemandDetails: vi.fn().mockResolvedValue({}),
  fetchDemandById: vi.fn().mockResolvedValue({}),
  updateDemand: mockUpdateDemandDb,
  fetchDemandResponsibles: vi.fn().mockResolvedValue([]),
  addDemandResponsible: vi.fn(),
  removeDemandResponsible: vi.fn(),
}))
mockNuxtImport('useProducts', () => () => ({
  fetchProducts: vi.fn().mockResolvedValue([]),
}))
mockNuxtImport('useExpenseNatures', () => () => ({
  fetchExpenseNatures: vi.fn().mockResolvedValue([]),
}))
mockNuxtImport('useToast', () => () => mockToast)
mockNuxtImport('useLogger', () => () => ({
  logAction: mockLogAction,
}))

describe('Demand Items Page', () => {
  it('should resolve final unit and call saveToDemand with alias', async () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.demandId = '123'
    vm.isNewProductMode = false
    vm.selectedProductId = 'prod-1'
    vm.selectedUnitSearch = 'cx'
    vm.selectedAliasId = 'alias-1'
    vm.itemQuantity = 10
    vm.itemReferencePrice = 5.5

    // Mock allMeasurementUnits
    vm.allMeasurementUnits = [
      {
        id: 'unit-1',
        name: 'CX',
        measurement_unit_aliases: [{ id: 'alias-1', code: 38, name: 'Caixa' }],
      },
    ]

    await vm.saveToDemand()

    expect(vm.saveError).toBe('')
    expect(mockAddDemandItemWithDependencies).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedAliasId: 'alias-1',
      }),
    )
  })

  it('should fail saveToDemand if alias is not selected or suggested', async () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.demandId = '123'
    vm.isNewProductMode = false
    vm.selectedProductId = 'prod-1'
    vm.selectedUnitSearch = 'cx'
    vm.selectedAliasId = null
    vm.isSuggestingAlias = false
    vm.itemQuantity = 10
    vm.itemReferencePrice = 5.5

    await vm.saveToDemand()

    expect(vm.saveError).toBe('Selecione ou sugira um registro alternativo (alias) para o item.')
  })

  it('should successfully open the Add Modal without errors and reset alias state', async () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    // Call the function
    vm.openAddModal()

    // Check state
    expect(vm.isModalOpen).toBe(true)
    expect(vm.selectedUnitSearch).toBe('')
    expect(vm.selectedAliasId).toBe(null)
    expect(vm.isSuggestingAlias).toBe(false)
    expect(vm.suggestedAliasCode).toBe(null)
    expect(vm.suggestedAliasName).toBe('')
    expect(vm.selectedProductId).toBe(null)
    expect(vm.newProductClassId).toBe(null)
    expect(vm.isSuggestingClass).toBe(false)
    expect(vm.suggestedClassId).toBe('')
    expect(vm.suggestedClassName).toBe('')
    expect(vm.newProductCatMat).toBe(null)
    expect(vm.newProductCatBec).toBe(null)
  })

  it('should pass product class, cat_mat, cat_bec, and suggested alias to addDemandItemWithDependencies', async () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.demandId = 'demand-123'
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

    expect(mockAddDemandItemWithDependencies).toHaveBeenCalledWith(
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
  })
  it('should extract available product units and pre-select first unit when product is selected', async () => {
    mockProductsList.value = [
      {
        id: 'prod-abc',
        name: 'Caneta Esferográfica',
        product_units: [
          {
            unit_id: 'unit-cx',
            measurement_units: { id: 'unit-cx', name: 'Caixa com 50', legacy_alias: 'CX' },
          },
          {
            unit_id: 'unit-un',
            measurement_units: { id: 'unit-un', name: 'Unidade', legacy_alias: null },
          },
        ],
      },
    ]

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    // Select the product
    vm.selectedProductId = 'prod-abc'
    await wrapper.vm.$nextTick()

    // Verify units belonging to the product are correctly extracted
    expect(vm.availableUnitsForSelectedProduct).toHaveLength(2)
    expect(vm.availableUnitsForSelectedProduct[0].name).toBe('Caixa com 50')

    // Verify first unit was auto pre-selected
    expect(vm.selectedUnitSearch).toBe('Caixa com 50')
  })

  it('should render successfully with shallowMount', () => {
    const wrapper = shallowMount(DemandItemsPage)
    expect(wrapper.exists()).toBe(true)
  })

  it('should populate bid interval fields when openEditItemModal is called', () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.openEditItemModal({
      id: 'item-1',
      quantity: 5,
      reference_price: 25.5,
      bid_interval: 2.5,
      bid_interval_type: 'monetary',
      product_id: 'prod-1',
      product: { id: 'prod-1', name: 'Notebook' },
      unit_id: 'unit-1',
      measurement_units: { id: 'unit-1', name: 'Unidade' },
    })

    expect(vm.isEditItemModalOpen).toBe(true)
    expect(vm.editItemFormMeta.productName).toBe('Notebook')
    expect(vm.eiBidInterval).toBe(2.5)
    expect(vm.eiBidIntervalType).toBe('monetary')
  })

  it('should leave bid interval empty (no 3% default) when item has no interval', () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.openEditItemModal({
      id: 'item-2',
      quantity: 1,
      reference_price: 10,
      bid_interval: null,
      bid_interval_type: null,
      product_id: 'prod-2',
      product: { id: 'prod-2', name: 'Mouse' },
      unit_id: 'unit-1',
      measurement_units: { id: 'unit-1', name: 'Unidade' },
    })

    expect(vm.eiBidInterval).toBeUndefined()
    expect(vm.eiBidIntervalType).toBeUndefined()
  })

  it('should not hardcode a default bid interval in the add/edit item form', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const filePath = path.resolve(process.cwd(), 'app/pages/demands/[id]/index.vue')
    const pageContent = fs.readFileSync(filePath, 'utf-8')
    expect(pageContent).not.toMatch(/bid_interval:\s*3\b/)
    expect(pageContent).not.toMatch(/bid_interval_type:\s*'percentage',\s*\n\s*searchUnitText/)
  })

  it('should pass bid interval fields to updateDemandItemWithDependencies when saveEditItem is executed', async () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.demandId = 'demand-123'
    vm.openEditItemModal({
      id: 'item-10',
      quantity: 10,
      reference_price: 100,
      bid_interval: 4,
      bid_interval_type: 'percentage',
      product_id: 'prod-10',
      product: { id: 'prod-10', name: 'Projetor' },
      unit_id: 'unit-10',
      measurement_units: { id: 'unit-10', name: 'Unidade' },
    })

    await vm.saveEditItem()

    expect(mockUpdateDemandItemWithDependencies).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: 'item-10',
        demandId: 'demand-123',
        quantity: 10,
        referencePrice: 100,
        bidInterval: 4,
        bidIntervalType: 'percentage',
      }),
    )
  })

  it('should accept and pass decimal bid interval smaller than 0.1 (0.05) when saved', async () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.demandId = 'demand-123'
    vm.openEditItemModal({
      id: 'item-11',
      quantity: 10,
      reference_price: 100,
      bid_interval: 2,
      bid_interval_type: 'percentage',
      product_id: 'prod-11',
      product: { id: 'prod-11', name: 'Presilha' },
      unit_id: 'unit-1',
      measurement_units: { id: 'unit-1', name: 'Unidade' },
    })

    // Simulate user editing the inputs with pt-BR comma format and decimals < 0.1
    vm.eiReferencePrice = '0,05'
    vm.eiBidInterval = '0,05'

    await vm.saveEditItem()

    expect(mockUpdateDemandItemWithDependencies).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: 'item-11',
        demandId: 'demand-123',
        quantity: 10,
        referencePrice: 0.05,
        bidInterval: 0.05,
        bidIntervalType: 'percentage',
      }),
    )
  })

  it('should open edit bidding notice modal and save updated notice data', async () => {
    const disputeDate = getFutureDate(10)
    const offerDate = getFutureDate(6)
    mockDemandData.value = {
      id: 'demand-123',
      bidding_notice_number: 'AV-01',
      dispute_number: 'DISP-01',
      dispute_date: disputeDate,
      offer_opening_date: `${offerDate}T14:00:00.000Z`,
    }
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.openEditBiddingNoticeModal()
    expect(vm.editBiddingNoticeModal.isOpen.value).toBe(true)
    expect(vm.editBiddingNoticeModal.payload.value.bidding_notice_number).toBe('AV-01')
    expect(vm.editBiddingNoticeModal.payload.value.dispute_number).toBe('DISP-01')

    vm.editBiddingNoticeModal.payload.value.bidding_notice_number = 'AV-02-UPDATED'

    await vm.saveBiddingNoticeData()
    expect(mockUpdateDemandDb).toHaveBeenCalledWith(
      'demand-123',
      expect.objectContaining({
        bidding_notice_number: 'AV-02-UPDATED',
      }),
    )
    expect(vm.editBiddingNoticeModal.isOpen.value).toBe(false)
  })

  it('correctly calculates disputeSummary for winners, failed, and deserted items', () => {
    mockDemandProducts.value = [
      // 1. Deserted item: 0 bids
      {
        id: 'item-deserted',
        product: { name: 'Item Sem Lances' },
        quantity: 5,
        demand_product_bids: [],
      },
      // 2. Failed item: only disqualified bids
      {
        id: 'item-failed',
        product: { name: 'Item Fracassado' },
        quantity: 2,
        demand_product_bids: [
          {
            id: 'bid-f1',
            amount: 50,
            status: 'disqualified',
          },
        ],
      },
      // 3. Winner item: classified bid
      {
        id: 'item-winner',
        product: { name: 'Item com Vencedor' },
        quantity: 10,
        demand_product_bids: [
          {
            id: 'bid-w1',
            amount: 15,
            status: 'classified',
            suppliers: { company_name: 'Fornecedor Campeão' },
          },
        ],
      },
    ]

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(vm.disputeSummary.total).toBe(3)
    expect(vm.disputeSummary.desertedCount).toBe(1)
    expect(vm.disputeSummary.failedCount).toBe(1)
    expect(vm.disputeSummary.winnersCount).toBe(1)
  })

  it('opens report modal on handleGenerateReport', () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(vm.isReportModalOpen).toBe(false)
    vm.handleGenerateReport()
    expect(vm.isReportModalOpen).toBe(true)
  })

  it('includes execution_status column when demand status is homologation or completed', () => {
    mockDemandData.value = {
      id: 'demand-123',
      status: 'homologation',
    }
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const headers = vm.demandProductHeaders as any[]
    const execHeader = headers.find((h) => h.value === 'execution_status')
    expect(execHeader).toBeDefined()
    expect(execHeader.text).toBe('Execução')
  })

  it('does not include execution_status column when demand status is quotation', () => {
    mockDemandData.value = {
      id: 'demand-123',
      status: 'quotation',
    }
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const headers = vm.demandProductHeaders as any[]
    const execHeader = headers.find((h) => h.value === 'execution_status')
    expect(execHeader).toBeUndefined()
  })

  it('opens execution status modal on openExecutionStatusModal', () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(vm.isExecutionStatusModalOpen).toBe(false)
    vm.openExecutionStatusModal({ id: 'item-1', product_name_snapshot: 'Item Teste' })
    expect(vm.isExecutionStatusModalOpen).toBe(true)
    expect(vm.selectedItemForExecutionStatus.id).toBe('item-1')
  })

  it('opens edit planning modal and populates form values', () => {
    mockDemandData.value = {
      id: 'demand-123',
      name: 'Demanda de Teste',
      type: 'consumption',
      process_number: '058.00100793/2026-21',
      id_pca: 'PCA-2026',
      contract_number: '12345',
      siafem_number: '2026NE0001',
      status: 'planning',
    }

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.openEditPlanning()
    expect(vm.editPlanningModal.isOpen.value).toBe(true)
    expect(vm.epProcess).toBe('058.00100793/2026-21')
    expect(vm.epName).toBe('Demanda de Teste')
  })

  it('saves planning data calling updateDemand with payload', async () => {
    mockDemandData.value = {
      id: 'demand-123',
      name: 'Demanda de Teste',
      type: 'consumption',
      process_number: '058.00100793/2026-21',
      status: 'planning',
    }

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.openEditPlanning()
    vm.epProcess = '058.00100793/2026-99'
    await vm.savePlanning()

    expect(mockUpdateDemandDb).toHaveBeenCalledWith(
      'demand-123',
      expect.objectContaining({
        process_number: '058.00100793/2026-99',
      }),
    )
  })

  it('saves internal_process_number when user is admin', async () => {
    mockDemandData.value = {
      id: 'demand-123',
      name: 'Demanda de Teste',
      type: 'consumption',
      internal_process_number: '2026-0001',
      process_number: '058.00100793/2026-21',
      status: 'planning',
    }

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    vm.openEditPlanning()
    expect(vm.epInternalProcess).toBe('2026-0001')
    vm.epInternalProcess = '2026-0042'
    await vm.savePlanning()

    expect(mockUpdateDemandDb).toHaveBeenCalledWith(
      'demand-123',
      expect.objectContaining({
        internal_process_number: '2026-0042',
      }),
    )
  })

  it('computes winning suppliers with commitments and alerts', () => {
    mockDemandProducts.value = [
      {
        id: 'item-1',
        quantity: 10,
        commitment_number: '2026-NE-00500',
        product_name_snapshot: 'Papel A4',
        demand_product_bids: [
          {
            id: 'bid-1',
            supplier_id: 'sup-winner',
            amount: 20.0,
            status: 'classified',
            suppliers: {
              id: 'sup-winner',
              company_name: 'Fornecedor Vencedor Alpha LTDA',
              cnpj: '12345678000199',
            },
          },
        ],
      },
      {
        id: 'item-2',
        quantity: 5,
        commitment_number: '2026-NE-00500',
        product_name_snapshot: 'Papel A3',
        demand_product_bids: [
          {
            id: 'bid-2',
            supplier_id: 'sup-winner',
            amount: 30.0,
            status: 'classified',
            suppliers: {
              id: 'sup-winner',
              company_name: 'Fornecedor Vencedor Alpha LTDA',
              cnpj: '12345678000199',
            },
          },
        ],
      },
    ]

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(vm.winningSuppliersSummary).toHaveLength(1)
    const winner = vm.winningSuppliersSummary[0]
    expect(winner.company_name).toBe('Fornecedor Vencedor Alpha LTDA')
    expect(winner.totalAmountWon).toBe(350)
    expect(winner.allPendingCommitments).toBe(false)
    expect(winner.commitments).toHaveLength(1)
    expect(winner.commitments[0].commitmentNumber).toBe('2026-NE-00500')
    expect(winner.commitments[0].totalAmount).toBe(350)
    expect(winner.commitments[0].itemsCount).toBe(2)

    vm.openCommitmentsBatchModal(winner)
    expect(vm.isCommitmentsBatchModalOpen).toBe(true)
    expect(vm.selectedSupplierForCommitments).toEqual(winner)

    vm.openConvocationEmailModal(winner)
    expect(vm.isConvocationEmailModalOpen).toBe(true)
    expect(vm.selectedSupplierForConvocationEmail).toEqual(winner)
  })

  it('manages activeTab navigation and calculates quick summary amounts correctly', () => {
    mockDemandProducts.value = [
      {
        id: 'item-1',
        quantity: 10,
        reference_price: 25.0,
      },
      {
        id: 'item-2',
        quantity: 5,
        reference_price: 40.0,
      },
    ]

    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(vm.activeTab).toBe('planning')
    // 10 * 25 + 5 * 40 = 250 + 200 = 450
    expect(vm.totalEstimatedAmount).toBe(450)

    vm.activeTab = 'items'
    expect(vm.activeTab).toBe('items')

    vm.activeTab = 'suppliers'
    expect(vm.activeTab).toBe('suppliers')
  })

  it('provides handlers for generating tables in the planning tab', () => {
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(typeof vm.handleGenerateInfoTable).toBe('function')
    expect(typeof vm.handleGenerateTermsTable).toBe('function')
    expect(() => vm.handleGenerateInfoTable()).not.toThrow()

    expect(vm.isTermsTableModalOpen).toBe(false)
    vm.handleGenerateTermsTable()
    expect(vm.isTermsTableModalOpen).toBe(true)
  })

  it('handles loading state gracefully without crashing', () => {
    mockDemandPending.value = true
    mockDemandData.value = null

    expect(() => {
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any
      expect(vm.demandPending.value).toBe(true)
      expect(vm.demand.value).toBeNull()
    }).not.toThrow()

    mockDemandPending.value = false
  })

  it('handles null demand gracefully without crashing even if planning tab is active', () => {
    mockDemandPending.value = false
    mockDemandData.value = null

    expect(() => {
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any
      expect(vm.demandPending.value).toBe(false)
      expect(vm.demand.value).toBeNull()
      vm.activeTab = 'planning'
      expect(vm.activeTab).toBe('planning')
    }).not.toThrow()
  })

  it('does not include characteristics column in demandProductHeaders and keeps product table clean', () => {
    mockDemandPending.value = false
    mockDemandData.value = {
      id: 'demand-123',
      status: 'quotation',
    }
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const headers = vm.demandProductHeaders as any[]
    expect(headers.some((h) => h.value === 'characteristics')).toBe(false)
    expect(headers.some((h) => h.value === 'product_characteristics')).toBe(false)
    expect(headers.some((h) => h.value === 'expense_nature')).toBe(false)
    expect(headers.map((h) => h.value)).toEqual([
      'order',
      'product',
      'cat_bec',
      'units',
      'quantity',
      'reference_values',
      'actions',
    ])
  })

  it('configures cat_bec and units headers correctly', () => {
    mockDemandPending.value = false
    mockDemandData.value = {
      id: 'demand-123',
      status: 'planning',
    }
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const headers = vm.demandProductHeaders as any[]
    const becHeader = headers.find((h) => h.value === 'cat_bec')
    const unitsHeader = headers.find((h) => h.value === 'units')
    const orderHeader = headers.find((h) => h.value === 'order')

    expect(becHeader).toBeDefined()
    expect(becHeader.text).toBe('BEC')
    expect(unitsHeader).toBeDefined()
    expect(unitsHeader.text).toBe('Unidade / Apresentação')
    expect(orderHeader).toBeDefined()
    expect(orderHeader.text).toBe('#')
  })

  it('does not include "Alias:" prefix in the products table alias chip', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const filePath = path.resolve(process.cwd(), 'app/pages/demands/[id]/index.vue')
    const pageContent = fs.readFileSync(filePath, 'utf-8')
    expect(pageContent).not.toMatch(/<UiChip[^>]*>[\s\n]*Alias:/)
  })

  it('opens class balance table modal when handleGenerateClassBalanceTable is called', () => {
    mockDemandPending.value = false
    mockDemandData.value = {
      id: 'demand-123',
      name: 'Demanda Cotação',
      status: 'quotation',
    }
    const wrapper = shallowMount(DemandItemsPage)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vm = wrapper.vm as any

    expect(vm.isClassBalanceTableModalOpen).toBe(false)
    vm.handleGenerateClassBalanceTable()
    expect(vm.isClassBalanceTableModalOpen).toBe(true)
  })

  it('navigates deterministically to /demands and does not call router.back', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const filePath = path.resolve(process.cwd(), 'app/pages/demands/[id]/index.vue')
    const pageContent = fs.readFileSync(filePath, 'utf-8')
    expect(pageContent).not.toContain('router.back()')
    expect(pageContent).toMatch(/router\.push\(APP_ROUTES\.demands\.index\)/)
  })

  describe('Intelligent Tab Selection & Query Sync', () => {
    it('intelligently selects "items" tab when demand is in quotation status without query param', async () => {
      mockRoute.query = {}
      mockDemandData.value = {
        id: 'demand-123',
        status: 'quotation',
      }
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.activeTab).toBe('items')
    })

    it('intelligently selects "suppliers" tab when demand is in homologation status without query param', async () => {
      mockRoute.query = {}
      mockDemandData.value = {
        id: 'demand-123',
        status: 'homologation',
      }
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.activeTab).toBe('suppliers')
    })

    it('prioritizes explicit URL query tab over demand status default', async () => {
      mockRoute.query = { tab: 'planning' }
      mockDemandData.value = {
        id: 'demand-123',
        status: 'quotation',
      }
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.activeTab).toBe('planning')
    })

    it('synchronizes route query with router.replace when activeTab changes', async () => {
      mockRoute.query = {}
      mockDemandData.value = {
        id: 'demand-123',
        status: 'planning',
      }
      mockRouterReplace.mockClear()
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      vm.activeTab = 'items'
      await wrapper.vm.$nextTick()

      expect(mockRouterReplace).toHaveBeenCalledWith({
        query: { tab: 'items' },
      })
    })
  })

  it('renders external link icon button pointing to supplier details in suppliers tab', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const filePath = path.resolve(process.cwd(), 'app/pages/demands/[id]/index.vue')
    const pageContent = fs.readFileSync(filePath, 'utf-8')

    expect(pageContent).toContain(':to="APP_ROUTES.suppliers.detail(supplier.id)"')
    expect(pageContent).toContain('tooltip="Cadastro do Fornecedor"')
    expect(pageContent).toContain('icon="externalLink"')
  })

  describe('Batch Execution Status in Items Tab', () => {
    it('includes select column in demandProductHeaders during homologation phase', () => {
      mockDemandData.value = {
        id: 'demand-123',
        status: 'homologation',
      }
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      const selectHeader = vm.demandProductHeaders.find(
        (h: { value: string }) => h.value === 'select',
      )
      expect(selectHeader).toBeDefined()
      expect(selectHeader.width).toBe(48)
    })

    it('does not include select column during quotation or planning phases', () => {
      mockDemandData.value = {
        id: 'demand-123',
        status: 'quotation',
      }
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      const selectHeader = vm.demandProductHeaders.find(
        (h: { value: string }) => h.value === 'select',
      )
      expect(selectHeader).toBeUndefined()
    })

    it('manages row selection of winner items and opens batch execution modal', () => {
      mockDemandData.value = {
        id: 'demand-123',
        status: 'homologation',
      }
      mockDemandProducts.value = [
        {
          id: 'item-1',
          demand_product_bids: [
            { id: 'b-1', amount: 10, status: 'classified', supplier_id: 's-1' },
          ],
        },
        {
          id: 'item-2',
          demand_product_bids: [
            { id: 'b-2', amount: 20, status: 'classified', supplier_id: 's-1' },
          ],
        },
      ]
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.eligibleExecutionItems).toHaveLength(2)
      expect(vm.isBatchExecutionModalOpen).toBe(false)

      vm.toggleSelectRow('item-1')
      expect(vm.selectedItemIds).toEqual(['item-1'])
      expect(vm.selectedItemsForBatch).toHaveLength(1)

      vm.openBatchExecutionModal()
      expect(vm.isBatchExecutionModalOpen).toBe(true)

      vm.clearSelection()
      expect(vm.selectedItemIds).toHaveLength(0)
    })
  })

  describe('Winning Supplier Filter in Items Tab', () => {
    it('populates winningSupplierFilterOptions with "Todos os vencedores" and only winners with counts', () => {
      mockDemandData.value = {
        id: 'demand-123',
        status: 'homologation',
      }
      mockDemandProducts.value = [
        {
          id: 'item-1',
          quantity: 10,
          demand_product_bids: [
            {
              id: 'b-1',
              amount: 10,
              status: 'classified',
              supplier_id: 'sup-alpha',
              suppliers: {
                id: 'sup-alpha',
                company_name: 'Alpha Fornecedora LTDA',
                cnpj: '11111111000101',
              },
            },
          ],
        },
        {
          id: 'item-2',
          quantity: 5,
          demand_product_bids: [
            {
              id: 'b-2',
              amount: 25,
              status: 'classified',
              supplier_id: 'sup-beta',
              suppliers: {
                id: 'sup-beta',
                company_name: 'Beta Suprimentos LTDA',
                cnpj: '22222222000102',
              },
            },
          ],
        },
        {
          id: 'item-3',
          quantity: 2,
          demand_product_bids: [
            {
              id: 'b-3',
              amount: 15,
              status: 'disqualified',
              supplier_id: 'sup-gamma',
              suppliers: {
                id: 'sup-gamma',
                company_name: 'Gamma Comercio LTDA',
                cnpj: '33333333000103',
              },
            },
          ],
        },
      ]

      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.winningSuppliersSummary).toHaveLength(2)
      expect(vm.winningSupplierFilterOptions).toEqual([
        { title: 'Todos os vencedores', value: null },
        { title: 'Alpha Fornecedora LTDA (1 item)', value: 'sup-alpha' },
        { title: 'Beta Suprimentos LTDA (1 item)', value: 'sup-beta' },
      ])
    })

    it('filters demand items by selected winning supplier and keeps true item order index', () => {
      mockDemandData.value = {
        id: 'demand-123',
        status: 'homologation',
      }
      mockDemandProducts.value = [
        {
          id: 'item-1',
          quantity: 10,
          demand_product_bids: [
            {
              id: 'b-1',
              amount: 10,
              status: 'classified',
              supplier_id: 'sup-alpha',
              suppliers: { id: 'sup-alpha', company_name: 'Alpha Fornecedora LTDA' },
            },
          ],
        },
        {
          id: 'item-2',
          quantity: 5,
          demand_product_bids: [
            {
              id: 'b-2',
              amount: 25,
              status: 'classified',
              supplier_id: 'sup-beta',
              suppliers: { id: 'sup-beta', company_name: 'Beta Suprimentos LTDA' },
            },
          ],
        },
        {
          id: 'item-3',
          quantity: 20,
          demand_product_bids: [
            {
              id: 'b-3',
              amount: 30,
              status: 'classified',
              supplier_id: 'sup-alpha',
              suppliers: { id: 'sup-alpha', company_name: 'Alpha Fornecedora LTDA' },
            },
          ],
        },
      ]

      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      // Default: no filter
      expect(vm.selectedWinningSupplierId).toBeNull()
      expect(vm.filteredDemandItems).toHaveLength(3)

      // Filter by sup-beta
      vm.selectedWinningSupplierId = 'sup-beta'
      expect(vm.filteredDemandItems).toHaveLength(1)
      expect(vm.filteredDemandItems[0].id).toBe('item-2')
      expect(vm.getItemOriginalIndex('item-2')).toBe(2)

      // Filter by sup-alpha
      vm.selectedWinningSupplierId = 'sup-alpha'
      expect(vm.filteredDemandItems).toHaveLength(2)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(vm.filteredDemandItems.map((i: any) => i.id)).toEqual(['item-1', 'item-3'])
      expect(vm.getItemOriginalIndex('item-1')).toBe(1)
      expect(vm.getItemOriginalIndex('item-3')).toBe(3)

      // Reset filter
      vm.selectedWinningSupplierId = null
      expect(vm.filteredDemandItems).toHaveLength(3)
    })

    it('calculates totalSavings considering only homologated/executed items (excluding failed and cancelled items)', () => {
      mockDemandProducts.value = [
        // Item 1: Vencedor (Ref: 100 * 10 = 1.000 | Vencedor: 80 * 10 = 800 -> Economia: 200)
        {
          id: 'item-won',
          reference_price: 100,
          quantity: 10,
          execution_status: 'delivered',
          demand_product_bids: [
            {
              id: 'b-1',
              amount: 80,
              status: 'classified',
              supplier_id: 'sup-alpha',
              suppliers: { id: 'sup-alpha', company_name: 'Alpha Fornecedora LTDA' },
            },
          ],
        },
        // Item 2: Fracassado na disputa (Ref: 500 * 10 = 5.000 | Fracassado -> NÃO deve contar como economia)
        {
          id: 'item-failed',
          reference_price: 500,
          quantity: 10,
          execution_status: null,
          demand_product_bids: [
            {
              id: 'b-2',
              amount: 600,
              status: 'disqualified',
              supplier_id: 'sup-beta',
              suppliers: { id: 'sup-beta', company_name: 'Beta Suprimentos LTDA' },
            },
          ],
        },
        // Item 3: Cancelado na execução (Ref: 200 * 5 = 1.000 | Cancelado -> NÃO deve contar como economia)
        {
          id: 'item-cancelled',
          reference_price: 200,
          quantity: 5,
          execution_status: 'cancelled',
          demand_product_bids: [
            {
              id: 'b-3',
              amount: 150,
              status: 'classified',
              supplier_id: 'sup-alpha',
              suppliers: { id: 'sup-alpha', company_name: 'Alpha Fornecedora LTDA' },
            },
          ],
        },
      ]

      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      // Total Estimado da demanda inclui todos os itens para planejamento: 1.000 + 5.000 + 1.000 = 7.000
      expect(vm.totalEstimatedAmount).toBe(7000)

      // Total Homologado inclui apenas o item com fornecedor vencedor: 800
      expect(vm.totalHomologatedAmount).toBe(800)

      // Total Estimado dos itens efetivamente homologados: 1.000 (exclui os 5.000 do item fracassado e 1.000 do item cancelado)
      expect(vm.totalHomologatedEstimatedAmount).toBe(1000)

      // Economia Gerada: 1.000 - 800 = 200 (20.0%)
      expect(vm.totalSavings).not.toBeNull()
      expect(vm.totalSavings.amount).toBe(200)
      expect(vm.totalSavings.percentage).toBeCloseTo(20.0, 1)
    })

    it('warns when exporting catalog CSV with no items in demand', async () => {
      mockDemandProducts.value = []
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      await vm.handleExportCatalogCsv()

      expect(mockToast.warning).toHaveBeenCalledWith('A demanda não possui itens para exportação.')
      expect(mockDownloadDemandCatalogCsv).not.toHaveBeenCalled()
    })

    it('exports catalog CSV and logs action when items exist', async () => {
      mockDemandData.value = { id: 'demand-123', name: 'Demanda de Teste' }
      mockDemandProducts.value = [
        {
          id: 'item-1',
          demand_id: 'demand-123',
          product: { id: 'p1', name: 'Gasolina Especial', cat_mat: 69019 },
          reference_price: 12.8976,
        },
      ]
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      await vm.handleExportCatalogCsv()

      expect(mockDownloadDemandCatalogCsv).toHaveBeenCalledWith(
        expect.objectContaining({
          demand: expect.objectContaining({ name: 'Demanda de Teste' }),
          items: expect.arrayContaining([expect.objectContaining({ id: 'item-1' })]),
        }),
      )
      expect(mockLogAction).toHaveBeenCalledWith(
        'EXPORT_DEMAND_CATALOG_CSV',
        expect.stringContaining('Exportou catálogo CSV (1 itens)'),
        'user-1',
      )
      expect(mockToast.success).toHaveBeenCalledWith('Catálogo CSV exportado com sucesso!')
    })
  })

  describe('Bid Intervals Table Menu Item and Modal', () => {
    it('disables access and warns when items have missing bid intervals', async () => {
      mockDemandData.value = { id: 'demand-123', name: 'Demanda de Teste' }
      mockDemandProducts.value = [
        {
          id: 'item-1',
          demand_id: 'demand-123',
          product: { id: 'p1', name: 'Item Sem Intervalo' },
          reference_price: 10,
          bid_interval: null,
          bid_interval_type: null,
        },
      ]
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.canGenerateBidIntervalsTable).toBe(false)
      expect(vm.pendingBidIntervalsCount).toBe(1)

      vm.handleGenerateBidIntervalsTable()

      expect(mockToast.warning).toHaveBeenCalledWith(
        expect.stringContaining('Informe o intervalo de lances de todos os itens'),
      )
      expect(vm.isBidIntervalsTableModalOpen).toBe(false)
    })

    it('enables access, opens modal and logs action when all items have bid intervals', async () => {
      mockDemandData.value = { id: 'demand-123', name: 'Demanda de Teste' }
      mockDemandProducts.value = [
        {
          id: 'item-1',
          demand_id: 'demand-123',
          product: { id: 'p1', name: 'Item Configurado' },
          reference_price: 10,
          bid_interval: 0.05,
          bid_interval_type: 'monetary',
        },
        {
          id: 'item-2',
          demand_id: 'demand-123',
          product: { id: 'p2', name: 'Item 2 Configurado' },
          reference_price: 20,
          bid_interval: 1,
          bid_interval_type: 'percentage',
        },
      ]
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.canGenerateBidIntervalsTable).toBe(true)
      expect(vm.pendingBidIntervalsCount).toBe(0)

      vm.handleGenerateBidIntervalsTable()

      expect(vm.isBidIntervalsTableModalOpen).toBe(true)
      expect(mockLogAction).toHaveBeenCalledWith(
        'GENERATE_BID_INTERVALS_TABLE',
        expect.stringContaining('Abriu a tabela de intervalos entre lances'),
      )
    })

    it('opens tables hub modal and logs action when handleOpenTablesHub is called', () => {
      mockDemandData.value = { id: 'demand-123', name: 'Demanda de Teste' }
      const wrapper = shallowMount(DemandItemsPage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vm = wrapper.vm as any

      expect(vm.isTablesHubModalOpen).toBe(false)
      vm.handleOpenTablesHub()

      expect(vm.isTablesHubModalOpen).toBe(true)
      expect(mockLogAction).toHaveBeenCalledWith(
        'OPEN_TABLES_HUB',
        expect.stringContaining('Abriu a Central de Tabelas e Modelos'),
      )
    })
  })

  describe('Guided Workspace (Proposal 1)', () => {
    it('computes missingPlanningFields and recommends completing planning when fields are missing', () => {
      mockDemandData.value = {
        id: 'demand-123',
        name: 'Demanda Planejamento Incompleto',
        status: 'planning',
        process_number: '058.001/2026',
        internal_process_number: null,
        id_pca: null,
        type: 'consumption',
        modality: 'dispensation',
        contract_number: null,
        siafem_number: null,
      }
      mockDemandProducts.value = []

      const wrapper = shallowMount(DemandItemsPage)
      const vm = wrapper.vm as unknown as {
        missingPlanningFields: string[]
        nextStepGuidance: {
          key: string
          type: string
          title: string
          description: string
        } | null
      }

      expect(vm.missingPlanningFields).toEqual([
        'Processo Interno',
        'ID PCA',
        'Nº Contratação',
        'Nº SIAFEM',
      ])
      expect(vm.nextStepGuidance?.key).toBe('complete-planning')
      expect(vm.nextStepGuidance?.type).toBe('warning')
      expect(vm.nextStepGuidance?.description).toContain('ID PCA')
    })

    it('recommends adding first item when planning is complete but no items exist', () => {
      mockDemandData.value = {
        id: 'demand-123',
        name: 'Demanda Sem Itens',
        status: 'planning',
        process_number: '058.001/2026',
        internal_process_number: 'INT-01',
        id_pca: 'PCA-01',
        type: 'consumption',
        modality: 'dispensation',
        contract_number: '00001/2026',
        siafem_number: '2026NE00001',
      }
      mockDemandProducts.value = []

      const wrapper = shallowMount(DemandItemsPage)
      const vm = wrapper.vm as unknown as {
        nextStepGuidance: { key: string; type: string; actionLabel: string } | null
      }

      expect(vm.nextStepGuidance?.key).toBe('add-first-item')
      expect(vm.nextStepGuidance?.type).toBe('info')
      expect(vm.nextStepGuidance?.actionLabel).toBe('Adicionar Item')
    })

    it('hides nextStepGuidance when demand is completed or cancelled', () => {
      mockDemandData.value = {
        id: 'demand-123',
        name: 'Demanda Concluída',
        status: 'completed',
      }

      const wrapper = shallowMount(DemandItemsPage)
      const vm = wrapper.vm as unknown as {
        nextStepGuidance: unknown
      }

      expect(vm.nextStepGuidance).toBeNull()
    })
  })
})
