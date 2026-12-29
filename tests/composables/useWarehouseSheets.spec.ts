import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import {
  addMissingExpenseNature,
  buildPastDemandExpenseNatureSummaries,
  calculateProductPurchasedStatsByYear,
  collectExpenseNatureIdsFromDemands,
  extractExpenseNaturesFromDemand,
  isDemandEligibleForTransfer,
  isDemandItemEffectivelyPurchased,
  isWarehouseSheetItemReadOnly,
  parseWarehouseQuantityInput,
  reconcileSheetExpenseNatures,
  removeOrphanedExpenseNature,
  useWarehouseSheets,
  type DemandExpenseNaturesSource,
  type PurchasedDemandSource,
  type WarehouseSheetDetail,
  type WarehouseSheetItemWithRelations,
} from '~/composables/useWarehouseSheets'

import {
  ensureProductDefaultAndFinalUnits,
  upsertDemandProductItem,
} from '~/utils/demandItemDependencies'

const fromMock = vi.fn()
const logActionMock = vi.fn().mockResolvedValue(undefined)
const createDemandMock = vi.fn()

vi.mock('~/utils/demandItemDependencies', () => ({
  ensureProductDefaultAndFinalUnits: vi.fn().mockResolvedValue(undefined),
  upsertDemandProductItem: vi.fn().mockResolvedValue(undefined),
}))

mockNuxtImport('useSupabaseClient', () => () => ({ from: fromMock }))
mockNuxtImport('useCurrentUserId', () => () => ({ userId: ref('user-1') }))
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))
mockNuxtImport('useDemands', () => () => ({ createDemand: createDemandMock }))

describe('useWarehouseSheets pure helpers', () => {
  it('identifies effectively purchased demand items accurately (ignoring failed items without commitment)', () => {
    expect(
      isDemandItemEffectivelyPurchased({ execution_status: null, commitment_number: null }),
    ).toBe(false)
    expect(
      isDemandItemEffectivelyPurchased({
        execution_status: 'homologated',
        commitment_number: null,
      }),
    ).toBe(false)
    expect(
      isDemandItemEffectivelyPurchased({
        commitment_number: '2025NE00100',
        execution_status: null,
      }),
    ).toBe(true)
    expect(isDemandItemEffectivelyPurchased({ execution_status: 'commitment_sent' })).toBe(true)
    expect(isDemandItemEffectivelyPurchased({ execution_status: 'delivered' })).toBe(true)
    expect(
      isDemandItemEffectivelyPurchased({
        commitment_number: '2025NE00100',
        execution_status: 'cancelled',
      }),
    ).toBe(false)
    expect(
      isDemandItemEffectivelyPurchased({
        commitment_number: '2025NE00100',
        execution_status: 'error',
      }),
    ).toBe(false)
  })

  it('aggregates purchased quantities per product for the chosen referenceYear only', () => {
    const demands: PurchasedDemandSource[] = [
      {
        id: 'd1',
        status: 'completed',
        internal_process_number: '2025-0001',
        dispute_date: null,
        created_at: '2025-03-10T10:00:00Z',
        deleted_at: null,
        demand_products: [
          {
            product_id: 'prod-1',
            quantity: 10,
            unit_id: 'unit-cx',
            commitment_number: '2025NE001',
            execution_status: 'delivered',
          },
          {
            product_id: 'prod-2',
            quantity: 5,
            unit_id: 'unit-un',
            commitment_number: null,
            execution_status: 'cancelled',
          },
          {
            product_id: 'prod-failed-no-commitment',
            quantity: 1000,
            unit_id: 'unit-un',
            commitment_number: null,
            execution_status: null,
          },
        ],
      },
      {
        id: 'd2',
        status: 'homologation',
        internal_process_number: '2025-0002',
        dispute_date: null,
        created_at: '2025-08-15T10:00:00Z',
        deleted_at: null,
        demand_products: [
          {
            product_id: 'prod-1',
            quantity: 15,
            unit_id: 'unit-cx',
            commitment_number: '2025NE002',
            execution_status: 'commitment_issued',
          },
        ],
      },
      {
        id: 'd3',
        status: 'completed',
        internal_process_number: '2024-0009',
        dispute_date: null,
        created_at: '2024-05-01T10:00:00Z',
        deleted_at: null,
        demand_products: [
          {
            product_id: 'prod-1',
            quantity: 99,
            unit_id: 'unit-cx',
            commitment_number: '2024NE009',
            execution_status: 'completed',
          },
        ],
      },
      {
        id: 'd4',
        status: 'cancelled',
        internal_process_number: '2025-0004',
        dispute_date: null,
        created_at: '2025-09-01T10:00:00Z',
        deleted_at: null,
        demand_products: [
          {
            product_id: 'prod-1',
            quantity: 50,
            unit_id: 'unit-cx',
            commitment_number: '2025NE004',
            execution_status: 'completed',
          },
        ],
      },
    ]

    const stats = calculateProductPurchasedStatsByYear(demands, 2025)
    expect(stats.get('prod-1')).toEqual({ quantity: 25, lastUnitId: 'unit-cx' })
    expect(stats.get('prod-2')).toBeUndefined()
    expect(stats.get('prod-failed-no-commitment')).toBeUndefined()
  })

  it('treats items with transferred_demand_id as read-only', () => {
    expect(isWarehouseSheetItemReadOnly({ transferred_demand_id: null })).toBe(false)
    expect(isWarehouseSheetItemReadOnly({ transferred_demand_id: 'dem-123' })).toBe(true)
  })

  it('allows transfer only for pre-dispute demand statuses (planning, quotation, bidding_notice)', () => {
    expect(isDemandEligibleForTransfer({ status: 'planning', deleted_at: null })).toBe(true)
    expect(isDemandEligibleForTransfer({ status: 'quotation', deleted_at: null })).toBe(true)
    expect(isDemandEligibleForTransfer({ status: 'bidding_notice', deleted_at: null })).toBe(true)
    expect(isDemandEligibleForTransfer({ status: 'dispute', deleted_at: null })).toBe(false)
    expect(isDemandEligibleForTransfer({ status: 'homologation', deleted_at: null })).toBe(false)
    expect(isDemandEligibleForTransfer({ status: 'completed', deleted_at: null })).toBe(false)
    expect(isDemandEligibleForTransfer({ status: 'cancelled', deleted_at: null })).toBe(false)
    expect(
      isDemandEligibleForTransfer({ status: 'planning', deleted_at: '2026-12-01T00:00:00Z' }),
    ).toBe(false)
    expect(isDemandEligibleForTransfer(null)).toBe(false)
  })

  it('parses warehouse quantity inputs accurately (empty, integers, decimals, invalid)', () => {
    expect(parseWarehouseQuantityInput('')).toEqual({ valid: true, value: null })
    expect(parseWarehouseQuantityInput('   ')).toEqual({ valid: true, value: null })
    expect(parseWarehouseQuantityInput(null)).toEqual({ valid: true, value: null })
    expect(parseWarehouseQuantityInput('150')).toEqual({ valid: true, value: 150 })
    expect(parseWarehouseQuantityInput('12,5')).toEqual({ valid: true, value: 12.5 })
    expect(parseWarehouseQuantityInput('0')).toEqual({ valid: true, value: 0 })
    expect(parseWarehouseQuantityInput('-5')).toEqual({ valid: false, value: null })
    expect(parseWarehouseQuantityInput('abc')).toEqual({ valid: false, value: null })
  })

  it('prunes orphaned expense nature only when no remaining item uses it', () => {
    expect(removeOrphanedExpenseNature(['339030', '449052'], '449052', ['339030'])).toEqual({
      nextNatureIds: ['339030'],
      wasRemoved: true,
    })

    expect(
      removeOrphanedExpenseNature(['339030', '449052'], '449052', ['339030', '449052']),
    ).toEqual({
      nextNatureIds: ['339030', '449052'],
      wasRemoved: false,
    })

    expect(removeOrphanedExpenseNature(['339030'], '999999', [])).toEqual({
      nextNatureIds: ['339030'],
      wasRemoved: false,
    })
  })

  it('adds missing expense nature only when not yet listed on the sheet', () => {
    expect(addMissingExpenseNature(['339030'], '449052')).toEqual({
      nextNatureIds: ['339030', '449052'],
      wasAdded: true,
    })

    expect(addMissingExpenseNature(['339030', '449052'], '449052')).toEqual({
      nextNatureIds: ['339030', '449052'],
      wasAdded: false,
    })

    expect(addMissingExpenseNature(['339030'], null)).toEqual({
      nextNatureIds: ['339030'],
      wasAdded: false,
    })
  })

  it('reconciles sheet expense natures against actual items on recalculate', () => {
    expect(reconcileSheetExpenseNatures(['339030', '449052'], ['339030', '339039'])).toEqual({
      nextNatureIds: ['339030', '339039'],
      changed: true,
    })

    expect(reconcileSheetExpenseNatures(['339030', '449052'], ['339030', '449052'])).toEqual({
      nextNatureIds: ['339030', '449052'],
      changed: false,
    })

    expect(reconcileSheetExpenseNatures(['339030'], [])).toEqual({
      nextNatureIds: ['339030'],
      changed: false,
    })
  })

  it('extracts unique sorted expense nature IDs from a demand', () => {
    expect(
      extractExpenseNaturesFromDemand({
        demand_products: [
          { product: { expense_nature_id: '449052' } },
          { product: { expense_nature_id: ' 339030 ' } },
          { product: { expense_nature_id: '339030' } },
          { product: { expense_nature_id: null } },
          { product: null },
        ],
      }),
    ).toEqual(['339030', '449052'])

    expect(extractExpenseNaturesFromDemand(null)).toEqual([])
  })

  it('builds selectable past demand summaries excluding deleted, cancelled, or empty demands', () => {
    const rawDemands: DemandExpenseNaturesSource[] = [
      {
        id: 'd-old',
        name: 'Expediente 2024',
        status: 'completed',
        internal_process_number: '2024-0005',
        dispute_date: null,
        created_at: '2024-04-10T10:00:00Z',
        deleted_at: null,
        demand_products: [{ product: { expense_nature_id: '339030' } }],
      },
      {
        id: 'd-recent',
        name: 'Limpeza e Copa 2025',
        status: 'homologation',
        internal_process_number: '2025-0010',
        dispute_date: null,
        created_at: '2025-06-15T10:00:00Z',
        deleted_at: null,
        demand_products: [
          { product: { expense_nature_id: '339030' } },
          { product: { expense_nature_id: '339039' } },
        ],
      },
      {
        id: 'd-cancelled',
        name: 'Cancelada',
        status: 'cancelled',
        internal_process_number: '2025-0011',
        dispute_date: null,
        created_at: '2025-07-01T10:00:00Z',
        deleted_at: null,
        demand_products: [{ product: { expense_nature_id: '449052' } }],
      },
      {
        id: 'd-deleted',
        name: 'Excluída',
        status: 'completed',
        internal_process_number: '2025-0012',
        dispute_date: null,
        created_at: '2025-07-02T10:00:00Z',
        deleted_at: '2025-08-01T00:00:00Z',
        demand_products: [{ product: { expense_nature_id: '449052' } }],
      },
      {
        id: 'd-empty',
        name: 'Sem Itens',
        status: 'planning',
        internal_process_number: '2025-0013',
        dispute_date: null,
        created_at: '2025-07-03T10:00:00Z',
        deleted_at: null,
        demand_products: [],
      },
    ]

    expect(buildPastDemandExpenseNatureSummaries(rawDemands)).toEqual([
      {
        id: 'd-recent',
        name: 'Limpeza e Copa 2025',
        status: 'homologation',
        internal_process_number: '2025-0010',
        year: 2025,
        expense_nature_ids: ['339030', '339039'],
      },
      {
        id: 'd-old',
        name: 'Expediente 2024',
        status: 'completed',
        internal_process_number: '2024-0005',
        year: 2024,
        expense_nature_ids: ['339030'],
      },
    ])
  })

  it('collects deduplicated union of expense natures across multiple selected demands', () => {
    const summaries = [
      { id: 'd1', expense_nature_ids: ['339030', '449052'] },
      { id: 'd2', expense_nature_ids: ['339030', '339039'] },
      { id: 'd3', expense_nature_ids: ['339036'] },
    ]

    expect(collectExpenseNatureIdsFromDemands(summaries, ['d1', 'd2'])).toEqual([
      '339030',
      '339039',
      '449052',
    ])
    expect(collectExpenseNatureIdsFromDemands(summaries, [])).toEqual([])
  })
})

describe('useWarehouseSheets actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks updating or removing already transferred items', async () => {
    const { updateSheetItem, removeSheetItem } = useWarehouseSheets()

    await expect(
      updateSheetItem(
        { id: 'item-1', transferred_demand_id: 'demand-1' },
        { requested_quantity: 20 },
      ),
    ).rejects.toThrow('somente leitura')

    await expect(
      removeSheetItem({ id: 'item-1', transferred_demand_id: 'demand-1' }),
    ).rejects.toThrow('não podem ser removidos')
  })

  it('transfers selected items to an existing demand and marks them read-only', async () => {
    const updateEqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: updateEqMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'demand-target', status: 'planning', deleted_at: null },
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'measurement_units') {
        return {
          select: vi.fn().mockReturnValue({
            ilike: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'unit-default' } }),
              }),
            }),
          }),
        }
      }
      if (table === 'warehouse_sheet_items') {
        return { update: updateMock }
      }
      return {}
    })

    const { transferItemsToExistingDemand } = useWarehouseSheets()
    const items: WarehouseSheetItemWithRelations[] = [
      {
        id: 'item-1',
        sheet_id: 'sheet-1',
        product_id: 'prod-1',
        unit_id: 'unit-cx',
        previous_year_quantity: 10,
        requested_quantity: 18,
        notes: null,
        sort_order: 1,
        transferred_demand_id: null,
        transferred_at: null,
        transferred_by: null,
        created_at: '2026-12-16T00:00:00Z',
        updated_at: '2026-12-16T00:00:00Z',
      },
      {
        id: 'item-already-transferred',
        sheet_id: 'sheet-1',
        product_id: 'prod-2',
        unit_id: 'unit-cx',
        previous_year_quantity: 5,
        requested_quantity: 8,
        notes: null,
        sort_order: 2,
        transferred_demand_id: 'demand-old',
        transferred_at: '2026-12-15T00:00:00Z',
        transferred_by: 'user-1',
        created_at: '2026-12-16T00:00:00Z',
        updated_at: '2026-12-16T00:00:00Z',
      },
    ]

    const transferred = await transferItemsToExistingDemand({
      sheetId: 'sheet-1',
      items,
      demandId: 'demand-target',
    })

    expect(transferred).toBe(1)
    expect(ensureProductDefaultAndFinalUnits).toHaveBeenCalledWith(
      expect.anything(),
      'prod-1',
      'unit-cx',
    )
    expect(upsertDemandProductItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        demandId: 'demand-target',
        productId: 'prod-1',
        unitId: 'unit-cx',
        quantity: 18,
      }),
    )
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        transferred_demand_id: 'demand-target',
        transferred_by: 'user-1',
      }),
    )
    expect(updateEqMock).toHaveBeenCalledWith('id', 'item-1')
    expect(logActionMock).toHaveBeenCalledWith(
      'TRANSFER_WAREHOUSE_SHEET_ITEMS',
      expect.stringContaining('1 item(ns)'),
      'user-1',
    )
  })

  it('creates a new demand and transfers selected items into it', async () => {
    createDemandMock.mockResolvedValue({ id: 'new-demand-id', name: 'Novo Processo 2027' })
    const updateEqMock = vi.fn().mockResolvedValue({ error: null })
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'new-demand-id', status: 'planning', deleted_at: null },
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'measurement_units') {
        return {
          select: vi.fn().mockReturnValue({
            ilike: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'unit-default' } }),
              }),
            }),
          }),
        }
      }
      if (table === 'warehouse_sheet_items') {
        return { update: vi.fn().mockReturnValue({ eq: updateEqMock }) }
      }
      return {}
    })

    const { transferItemsToNewDemand } = useWarehouseSheets()
    const res = await transferItemsToNewDemand({
      sheetId: 'sheet-1',
      items: [
        {
          id: 'item-1',
          sheet_id: 'sheet-1',
          product_id: 'prod-1',
          unit_id: 'unit-un',
          previous_year_quantity: 4,
          requested_quantity: 12,
          notes: null,
          sort_order: 1,
          transferred_demand_id: null,
          transferred_at: null,
          transferred_by: null,
          created_at: '2026-12-16T00:00:00Z',
          updated_at: '2026-12-16T00:00:00Z',
        },
      ],
      demand: {
        name: 'Aquisição Almoxarifado 2027',
        type: 'consumption',
        modality: 'dispensation',
      },
    })

    expect(createDemandMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Aquisição Almoxarifado 2027',
        type: 'consumption',
        modality: 'dispensation',
        status: 'planning',
      }),
    )
    expect(res).toEqual({ demandId: 'new-demand-id', transferredCount: 1 })
  })

  it('updates sheet metadata (title and description) and logs action', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })
    fromMock.mockImplementation((table: string) => {
      if (table === 'warehouse_sheets') {
        return { update: updateMock }
      }
      return {}
    })

    const { updateSheetMetadata } = useWarehouseSheets()
    await updateSheetMetadata('sheet-1', {
      title: '  Levantamento Revisado 2027  ',
      description: '  Ajustado pelo almoxarifado  ',
    })

    expect(updateMock).toHaveBeenCalledWith({
      title: 'Levantamento Revisado 2027',
      description: 'Ajustado pelo almoxarifado',
    })
    expect(eqMock).toHaveBeenCalledWith('id', 'sheet-1')
    expect(logActionMock).toHaveBeenCalledWith(
      'UPDATE_WAREHOUSE_SHEET',
      'Planilha de almoxarifado atualizada: sheet-1',
      'user-1',
    )
  })

  it('blocks transferring items to a demand already in dispute/homologation/completed', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'demand-homolog', status: 'homologation', deleted_at: null },
                error: null,
              }),
            }),
          }),
        }
      }
      return {}
    })

    const { transferItemsToExistingDemand } = useWarehouseSheets()
    await expect(
      transferItemsToExistingDemand({
        sheetId: 'sheet-1',
        demandId: 'demand-homolog',
        items: [
          {
            id: 'item-1',
            sheet_id: 'sheet-1',
            product_id: 'prod-1',
            unit_id: 'unit-cx',
            previous_year_quantity: 10,
            requested_quantity: 5,
            notes: null,
            sort_order: 1,
            transferred_demand_id: null,
            transferred_at: null,
            transferred_by: null,
            created_at: '2026-12-16T00:00:00Z',
            updated_at: '2026-12-16T00:00:00Z',
          },
        ],
      }),
    ).rejects.toThrow('já estão em disputa, homologação, concluídas ou canceladas')
  })

  it('removes orphaned expense nature from warehouse_sheets when deleting last item of that nature', async () => {
    const deleteEqMock = vi.fn().mockResolvedValue({ error: null })
    const sheetUpdateEqMock = vi.fn().mockResolvedValue({ error: null })
    const sheetUpdateMock = vi.fn().mockReturnValue({ eq: sheetUpdateEqMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'warehouse_sheet_items') {
        return {
          delete: vi.fn().mockReturnValue({ eq: deleteEqMock }),
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: [{ product: { expense_nature_id: '339030' } }],
              error: null,
            }),
          }),
        }
      }
      if (table === 'warehouse_sheets') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { expense_nature_ids: ['339030', '449052'] },
                error: null,
              }),
            }),
          }),
          update: sheetUpdateMock,
        }
      }
      return {}
    })

    const { removeSheetItem } = useWarehouseSheets()
    const res = await removeSheetItem({
      id: 'item-last-449052',
      sheet_id: 'sheet-1',
      transferred_demand_id: null,
      product: { expense_nature_id: '449052' },
    })

    expect(deleteEqMock).toHaveBeenCalledWith('id', 'item-last-449052')
    expect(sheetUpdateMock).toHaveBeenCalledWith({ expense_nature_ids: ['339030'] })
    expect(sheetUpdateEqMock).toHaveBeenCalledWith('id', 'sheet-1')
    expect(res).toEqual({ removedExpenseNatureId: '449052' })
  })

  it('keeps expense nature on warehouse_sheets when other items of the same nature remain', async () => {
    const deleteEqMock = vi.fn().mockResolvedValue({ error: null })
    const sheetUpdateMock = vi.fn()

    fromMock.mockImplementation((table: string) => {
      if (table === 'warehouse_sheet_items') {
        return {
          delete: vi.fn().mockReturnValue({ eq: deleteEqMock }),
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              data: [
                { product: { expense_nature_id: '339030' } },
                { product: { expense_nature_id: '449052' } },
              ],
              error: null,
            }),
          }),
        }
      }
      if (table === 'warehouse_sheets') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { expense_nature_ids: ['339030', '449052'] },
                error: null,
              }),
            }),
          }),
          update: sheetUpdateMock,
        }
      }
      return {}
    })

    const { removeSheetItem } = useWarehouseSheets()
    const res = await removeSheetItem({
      id: 'item-one-of-two-449052',
      sheet_id: 'sheet-1',
      transferred_demand_id: null,
      product: { expense_nature_id: '449052' },
    })

    expect(sheetUpdateMock).not.toHaveBeenCalled()
    expect(res).toEqual({ removedExpenseNatureId: null })
  })

  it('adds missing expense nature to warehouse_sheets when adding a product from a new nature', async () => {
    const sheetUpdateEqMock = vi.fn().mockResolvedValue({ error: null })
    const sheetUpdateMock = vi.fn().mockReturnValue({ eq: sheetUpdateEqMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              neq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          }),
        }
      }
      if (table === 'warehouse_sheet_items') {
        return {
          insert: vi.fn().mockResolvedValue({ error: null }),
        }
      }
      if (table === 'warehouse_sheets') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { expense_nature_ids: ['339030'] },
                error: null,
              }),
            }),
          }),
          update: sheetUpdateMock,
        }
      }
      return {}
    })

    const { addSheetItem } = useWarehouseSheets()
    const res = await addSheetItem({
      sheetId: 'sheet-1',
      productId: 'prod-new-nature',
      referenceYear: 2025,
      expenseNatureId: '449052',
      fallbackUnitId: 'unit-un',
    })

    expect(sheetUpdateMock).toHaveBeenCalledWith({ expense_nature_ids: ['339030', '449052'] })
    expect(sheetUpdateEqMock).toHaveBeenCalledWith('id', 'sheet-1')
    expect(res).toEqual({ addedExpenseNatureId: '449052' })
  })

  it('reconciles expense natures on warehouse_sheets when refreshing previous year quantities', async () => {
    const sheetUpdateEqMock = vi.fn().mockResolvedValue({ error: null })
    const sheetUpdateMock = vi.fn().mockReturnValue({ eq: sheetUpdateEqMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              neq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          }),
        }
      }
      if (table === 'warehouse_sheets') {
        return { update: sheetUpdateMock }
      }
      return {}
    })

    const mockSheet: WarehouseSheetDetail = {
      id: 'sheet-1',
      title: 'Planilha Teste',
      description: null,
      reference_year: 2025,
      target_year: 2026,
      expense_nature_ids: ['339030', '449052'],
      created_by: 'user-1',
      created_at: '2026-12-16T00:00:00Z',
      updated_at: '2026-12-16T00:00:00Z',
      items: [
        {
          id: 'item-1',
          sheet_id: 'sheet-1',
          product_id: 'prod-1',
          unit_id: 'unit-un',
          previous_year_quantity: 0,
          requested_quantity: null,
          notes: null,
          sort_order: 1,
          transferred_demand_id: null,
          transferred_at: null,
          transferred_by: null,
          created_at: '2026-12-16T00:00:00Z',
          updated_at: '2026-12-16T00:00:00Z',
          product: {
            id: 'prod-1',
            name: 'Item A',
            cat_mat: null,
            cat_bec: null,
            expense_nature_id: '339039',
          },
        },
      ],
    }

    const { refreshPreviousYearQuantities } = useWarehouseSheets()
    const res = await refreshPreviousYearQuantities(mockSheet)

    expect(sheetUpdateMock).toHaveBeenCalledWith({ expense_nature_ids: ['339039'] })
    expect(sheetUpdateEqMock).toHaveBeenCalledWith('id', 'sheet-1')
    expect(res).toEqual({ updatedItemsCount: 0, naturesSynced: true })
  })

  it('fetches past demands with their unique expense nature IDs', async () => {
    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'dem-1',
          name: 'Material de Escritório',
          status: 'completed',
          internal_process_number: '2025-0003',
          dispute_date: null,
          created_at: '2025-03-01T10:00:00Z',
          deleted_at: null,
          is_historical: false,
          demand_products: [
            { product: { expense_nature_id: '339030' } },
            { product: { expense_nature_id: '339030' } },
            { product: { expense_nature_id: '449052' } },
          ],
        },
        {
          id: 'dem-empty',
          name: 'Sem Produtos',
          status: 'planning',
          internal_process_number: '2025-0004',
          dispute_date: null,
          created_at: '2025-04-01T10:00:00Z',
          deleted_at: null,
          is_historical: false,
          demand_products: [],
        },
      ],
      error: null,
    })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            is: vi.fn().mockReturnValue({
              neq: vi.fn().mockReturnValue({
                order: orderMock,
              }),
            }),
          }),
        }
      }
      return {}
    })

    const { fetchPastDemandsWithExpenseNatures } = useWarehouseSheets()
    const summaries = await fetchPastDemandsWithExpenseNatures()

    expect(summaries).toEqual([
      {
        id: 'dem-1',
        name: 'Material de Escritório',
        status: 'completed',
        internal_process_number: '2025-0003',
        year: 2025,
        expense_nature_ids: ['339030', '449052'],
      },
    ])
  })

  it('logs source demands when creating a warehouse sheet from past demands', async () => {
    const createdSheet = {
      id: 'sheet-from-demands',
      title: 'Levantamento 2027',
      description: null,
      reference_year: 2026,
      target_year: 2027,
      expense_nature_ids: ['339030', '449052'],
      created_by: 'user-1',
      created_at: '2026-12-29T00:00:00Z',
      updated_at: '2026-12-29T00:00:00Z',
    }

    fromMock.mockImplementation((table: string) => {
      if (table === 'warehouse_sheets') {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: createdSheet, error: null }),
            }),
          }),
        }
      }
      return {}
    })

    const { createSheet } = useWarehouseSheets()
    await createSheet({
      title: 'Levantamento 2027',
      reference_year: 2026,
      expense_nature_ids: ['339030', '449052'],
      populateMode: 'empty',
      sourceDemandLabels: ['2025-0003', '2025-0008'],
    })

    expect(logActionMock).toHaveBeenCalledWith(
      'CREATE_WAREHOUSE_SHEET',
      expect.stringContaining('a partir de 2 demanda(s): 2025-0003, 2025-0008'),
      'user-1',
    )
  })
})
