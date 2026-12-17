import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useProductDemandTransfer } from '~/composables/useProductDemandTransfer'

import {
  ensureProductDefaultAndFinalUnits,
  upsertDemandProductItem,
} from '~/utils/demandItemDependencies'

const fromMock = vi.fn()
const logActionMock = vi.fn().mockResolvedValue(undefined)
const fetchDemandsMock = vi.fn()
const createDemandMock = vi.fn()
const canEditDemandMock = vi.fn()

vi.mock('~/utils/demandItemDependencies', () => ({
  ensureProductDefaultAndFinalUnits: vi.fn().mockResolvedValue(undefined),
  upsertDemandProductItem: vi.fn().mockResolvedValue(undefined),
}))

mockNuxtImport('useSupabaseClient', () => () => ({ from: fromMock }))
mockNuxtImport('useCurrentUserId', () => () => ({ userId: ref('user-1') }))
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))
mockNuxtImport('usePermissions', () => () => ({ canEditDemand: canEditDemandMock }))
mockNuxtImport('useDemands', () => () => ({
  fetchDemands: fetchDemandsMock,
  createDemand: createDemandMock,
}))

describe('useProductDemandTransfer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    canEditDemandMock.mockReturnValue(true)
  })

  it('filters eligible demands to pre-dispute statuses and editable permissions only', async () => {
    fetchDemandsMock.mockResolvedValue({
      data: [
        { id: 'd-plan', status: 'planning', deleted_at: null },
        { id: 'd-quot', status: 'quotation', deleted_at: null },
        { id: 'd-notice', status: 'bidding_notice', deleted_at: null },
        { id: 'd-dispute', status: 'dispute', deleted_at: null },
        { id: 'd-homolog', status: 'homologation', deleted_at: null },
        { id: 'd-done', status: 'completed', deleted_at: null },
        { id: 'd-cancel', status: 'cancelled', deleted_at: null },
        { id: 'd-no-perm', status: 'planning', deleted_at: null },
      ],
    })
    canEditDemandMock.mockImplementation((d: { id: string }) => d.id !== 'd-no-perm')

    const { fetchEligibleDemandsForTransfer } = useProductDemandTransfer()
    const eligible = await fetchEligibleDemandsForTransfer()

    expect(eligible.map((d) => d.id)).toEqual(['d-plan', 'd-quot', 'd-notice'])
  })

  it('rejects invalid quantity or missing unit before calling database', async () => {
    const { transferProductToExistingDemand } = useProductDemandTransfer()

    await expect(
      transferProductToExistingDemand({
        productId: 'p1',
        productName: 'Papel A4',
        unitId: 'u1',
        quantity: 0,
        demandId: 'd1',
      }),
    ).rejects.toThrow('maior que zero')

    await expect(
      transferProductToExistingDemand({
        productId: 'p1',
        productName: 'Papel A4',
        unitId: '',
        quantity: 5,
        demandId: 'd1',
      }),
    ).rejects.toThrow('unidade de medida')
  })

  it('blocks transferring product to a demand already in dispute/homologation/completed', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'd-dispute', status: 'dispute', deleted_at: null },
                error: null,
              }),
            }),
          }),
        }
      }
      return {}
    })

    const { transferProductToExistingDemand } = useProductDemandTransfer()

    await expect(
      transferProductToExistingDemand({
        productId: 'p1',
        productName: 'Papel A4',
        unitId: 'u1',
        quantity: 10,
        demandId: 'd-dispute',
      }),
    ).rejects.toThrow('já estão em disputa, homologação, concluídas ou canceladas')
  })

  it('transfers product to an eligible existing demand and logs action', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'd-plan', status: 'planning', deleted_at: null },
                error: null,
              }),
            }),
          }),
        }
      }
      return {}
    })

    const { transferProductToExistingDemand } = useProductDemandTransfer()
    await transferProductToExistingDemand({
      productId: 'p1',
      productName: 'Papel A4',
      unitId: 'u-resma',
      quantity: 25,
      demandId: 'd-plan',
    })

    expect(ensureProductDefaultAndFinalUnits).toHaveBeenCalledWith(
      expect.anything(),
      'p1',
      'u-resma',
    )
    expect(upsertDemandProductItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        demandId: 'd-plan',
        productId: 'p1',
        unitId: 'u-resma',
        quantity: 25,
      }),
    )
    expect(logActionMock).toHaveBeenCalledWith(
      'TRANSFER_PRODUCT_TO_DEMAND',
      expect.stringContaining('Papel A4'),
      'user-1',
    )
  })

  it('creates a new planning demand and transfers product into it', async () => {
    createDemandMock.mockResolvedValue({ id: 'd-new', name: 'Aquisição Papel' })
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'd-new', status: 'planning', deleted_at: null },
                error: null,
              }),
            }),
          }),
        }
      }
      return {}
    })

    const { transferProductToNewDemand } = useProductDemandTransfer()
    const result = await transferProductToNewDemand({
      productId: 'p1',
      productName: 'Papel A4',
      unitId: 'u-resma',
      quantity: 12,
      demand: {
        name: 'Aquisição Papel',
        type: 'consumption',
        modality: 'dispensation',
      },
    })

    expect(createDemandMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Aquisição Papel',
        type: 'consumption',
        modality: 'dispensation',
        status: 'planning',
      }),
    )
    expect(result).toEqual({ demandId: 'd-new' })
  })
})
