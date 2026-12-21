import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useEtps } from '~/composables/useEtps'

const fromMock = vi.fn()
const logActionMock = vi.fn()

const supabaseMock = {
  from: fromMock,
}

mockNuxtImport('useSupabaseClient', () => () => supabaseMock)
mockNuxtImport('useSupabaseUser', () => () => ({ value: { id: 'user-1' } }))
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))

describe('useEtps', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetchEtps returns list of ETPs with demand summary', async () => {
    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'etp-1',
          etp_number: '00008/2026',
          demand_id: 'dem-1',
          issue_date: '2026-12-04',
          justification: null,
          observation: null,
          created_by: 'user-1',
          created_at: '2026-12-04T10:00:00Z',
          updated_at: '2026-12-04T10:00:00Z',
          demands: {
            id: 'dem-1',
            name: 'Demanda Teste',
            internal_process_number: '2026-0001',
            process_number: null,
            status: 'planning',
            type: 'consumption',
            modality: 'dispensation',
          },
        },
      ],
      error: null,
    })

    fromMock.mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: orderMock,
      }),
    })

    const { fetchEtps } = useEtps()
    const list = await fetchEtps()

    expect(list).toHaveLength(1)
    expect(list[0]!.etp_number).toBe('00008/2026')
  })

  it('createEtp throws when demand has no registered products', async () => {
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

    const { createEtp } = useEtps()
    await expect(
      createEtp({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        etp_number: '00008/2026',
        issue_date: '2026-12-04',
        justification: null,
        observation: null,
      }),
    ).rejects.toThrow('A demanda precisa ter ao menos um produto cadastrado')
  })

  it('createEtp inserts into demand_etps when demand has products and logs action', async () => {
    const createdEtp = {
      id: 'etp-new',
      etp_number: '00010/2026',
      demand_id: 'dem-1',
      issue_date: '2026-12-04',
    }
    const singleMock = vi.fn().mockResolvedValue({ data: createdEtp, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const insertEtpMock = vi.fn().mockReturnValue({ select: selectMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demand_products') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 2, error: null }),
          }),
        }
      }
      if (table === 'demand_etps') {
        return { insert: insertEtpMock }
      }
      return {}
    })

    const { createEtp } = useEtps()
    const res = await createEtp({
      demand_id: 'dem-1',
      etp_number: ' 00010/2026 ',
      issue_date: '2026-12-04',
      justification: 'Justificativa',
      observation: null,
    })

    expect(res).toEqual(createdEtp)
    expect(insertEtpMock).toHaveBeenCalledWith(
      expect.objectContaining({
        demand_id: 'dem-1',
        etp_number: '00010/2026',
      }),
    )
    expect(logActionMock).toHaveBeenCalledWith('CREATE_ETP', expect.stringContaining('00010/2026'))
  })

  it('updateEtp updates document and logs action', async () => {
    const updated = { id: 'etp-1', etp_number: '00011/2026' }
    const singleMock = vi.fn().mockResolvedValue({ data: updated, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const eqMock = vi.fn().mockReturnValue({ select: selectMock })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

    fromMock.mockReturnValue({ update: updateMock })

    const { updateEtp } = useEtps()
    const res = await updateEtp('etp-1', {
      etp_number: '00011/2026',
      issue_date: '2026-12-04',
      justification: 'Nova justificativa',
      observation: null,
    })

    expect(res).toEqual(updated)
    expect(logActionMock).toHaveBeenCalledWith('UPDATE_ETP', expect.stringContaining('00011/2026'))
  })

  it('saveEtpSections persists sections_data and status and logs action', async () => {
    const saved = { id: 'etp-1', etp_number: '00011/2026', status: 'completed' }
    const singleMock = vi.fn().mockResolvedValue({ data: saved, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const eqMock = vi.fn().mockReturnValue({ select: selectMock })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

    fromMock.mockReturnValue({ update: updateMock })

    const { saveEtpSections } = useEtps()
    const res = await saveEtpSections(
      'etp-1',
      {
        information_number: '012/2026',
        pca_publication_date: '15/01/2026',
        responsibles_text: 'João Silva',
        overrides: {},
      },
      'completed',
    )

    expect(res).toEqual(saved)
    expect(logActionMock).toHaveBeenCalledWith(
      'UPDATE_ETP_SECTIONS',
      expect.stringContaining('00011/2026'),
    )
  })

  it('deleteEtp deletes document and logs action', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock })
    fromMock.mockReturnValue({ delete: deleteMock })

    const { deleteEtp } = useEtps()
    await deleteEtp('etp-1', '00011/2026')

    expect(eqMock).toHaveBeenCalledWith('id', 'etp-1')
    expect(logActionMock).toHaveBeenCalledWith('DELETE_ETP', expect.stringContaining('00011/2026'))
  })
})
