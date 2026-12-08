import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useTrs } from '~/composables/useTrs'

const fromMock = vi.fn()
const logActionMock = vi.fn()

const supabaseMock = {
  from: fromMock,
}

mockNuxtImport('useSupabaseClient', () => () => supabaseMock)
mockNuxtImport('useSupabaseUser', () => () => ({ value: { id: 'user-1' } }))
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))

describe('useTrs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('createTr throws when demand has no products', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'demand_products') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
          }),
        }
      }
      return {}
    })

    const { createTr } = useTrs()
    await expect(
      createTr({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        tr_number: '00015/2026',
        issue_date: '2026-12-08',
        observation: null,
      }),
    ).rejects.toThrow('A demanda precisa ter ao menos um produto cadastrado')
  })

  it('createTr inserts into demand_trs when demand has products and logs action', async () => {
    const createdTr = {
      id: 'tr-new',
      tr_number: '00015/2026',
      demand_id: 'dem-1',
      issue_date: '2026-12-08',
    }
    const singleMock = vi.fn().mockResolvedValue({ data: createdTr, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const insertTrMock = vi.fn().mockReturnValue({ select: selectMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demand_products') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 2, error: null }),
          }),
        }
      }
      if (table === 'demand_trs') {
        return { insert: insertTrMock }
      }
      return {}
    })

    const { createTr } = useTrs()
    const res = await createTr({
      demand_id: 'dem-1',
      tr_number: ' 00015/2026 ',
      issue_date: '2026-12-08',
      observation: null,
    })

    expect(res).toEqual(createdTr)
    expect(logActionMock).toHaveBeenCalledWith('CREATE_TR', expect.stringContaining('00015/2026'))
  })

  it('saveTrSections persists sections_data and status and logs action', async () => {
    const saved = { id: 'tr-1', tr_number: '00015/2026', status: 'completed' }
    const singleMock = vi.fn().mockResolvedValue({ data: saved, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const eqMock = vi.fn().mockReturnValue({ select: selectMock })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

    fromMock.mockReturnValue({ update: updateMock })

    const { saveTrSections } = useTrs()
    const res = await saveTrSections(
      'tr-1',
      {
        validity_end_date: '31/12/2026',
        pca_publication_date: '15/01/2026',
        pca_item_id: '1',
        pca_class_group: '',
        future_contract_identifier: '',
        funding_source: '150010001',
        internal_plan: '',
        responsible_server_name: 'Maria',
        responsible_server_role: 'Agente',
        competent_authority_name: 'Delegado',
        overrides: {},
      },
      'completed',
    )

    expect(res).toEqual(saved)
    expect(logActionMock).toHaveBeenCalledWith(
      'UPDATE_TR_SECTIONS',
      expect.stringContaining('00015/2026'),
    )
  })
})
