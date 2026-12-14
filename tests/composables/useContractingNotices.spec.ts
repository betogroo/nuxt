import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useContractingNotices } from '~/composables/useContractingNotices'

const fromMock = vi.fn()
const logActionMock = vi.fn()

const supabaseMock = {
  from: fromMock,
}

mockNuxtImport('useSupabaseClient', () => () => supabaseMock)
mockNuxtImport('useSupabaseUser', () => () => ({ value: { id: 'user-1' } }))
mockNuxtImport('useLogger', () => () => ({ logAction: logActionMock }))

describe('useContractingNotices', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('createContractingNotice throws when demand modality is bidding (Pregão)', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'dem-pregao', modality: 'bidding' },
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'demand_products') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 3, error: null }),
          }),
        }
      }
      return {}
    })

    const { createContractingNotice } = useContractingNotices()
    await expect(
      createContractingNotice({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        notice_number: '90015/2026',
        issue_date: '2026-12-14',
        observation: null,
      }),
    ).rejects.toThrow('Pregão não possuem Aviso de Contratação Direta')
  })

  it('createContractingNotice throws when demand has no products', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'dem-disp', modality: 'dispensation' },
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'demand_products') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
          }),
        }
      }
      return {}
    })

    const { createContractingNotice } = useContractingNotices()
    await expect(
      createContractingNotice({
        demand_id: '550e8400-e29b-41d4-a716-446655440001',
        notice_number: '90015/2026',
        issue_date: '2026-12-14',
        observation: null,
      }),
    ).rejects.toThrow('A demanda precisa ter ao menos um produto cadastrado')
  })

  it('createContractingNotice inserts when demand is dispensation with products and logs action', async () => {
    const createdNotice = {
      id: 'notice-1',
      notice_number: '90015/2026',
      demand_id: 'dem-1',
      issue_date: '2026-12-14',
    }
    const singleMock = vi.fn().mockResolvedValue({ data: createdNotice, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const insertMock = vi.fn().mockReturnValue({ select: selectMock })

    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'dem-1', modality: 'dispensation' },
                error: null,
              }),
            }),
          }),
        }
      }
      if (table === 'demand_products') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 2, error: null }),
          }),
        }
      }
      if (table === 'demand_contracting_notices') {
        return { insert: insertMock }
      }
      return {}
    })

    const { createContractingNotice } = useContractingNotices()
    const res = await createContractingNotice({
      demand_id: 'dem-1',
      notice_number: ' 90015/2026 ',
      issue_date: '2026-12-14',
      observation: null,
    })

    expect(res).toEqual(createdNotice)
    expect(logActionMock).toHaveBeenCalledWith(
      'CREATE_CONTRACTING_NOTICE',
      expect.stringContaining('90015/2026'),
    )
  })

  it('fetchEligibleDemandsForNotice excludes bidding demands, demands without products, and demands with notices', async () => {
    const demandsResult = [
      {
        id: 'd1',
        name: 'Dispensa Elegível',
        internal_process_number: '2026-0001',
        process_number: null,
        bidding_notice_number: '90001/2026',
        status: 'planning',
        type: 'consumption',
        modality: 'dispensation',
        demand_products: [{ id: 'p1' }, { id: 'p2' }],
      },
      {
        id: 'd2',
        name: 'Dispensa Sem Produtos',
        internal_process_number: '2026-0002',
        process_number: null,
        bidding_notice_number: null,
        status: 'planning',
        type: 'consumption',
        modality: 'dispensation',
        demand_products: [],
      },
      {
        id: 'd3',
        name: 'Dispensa Já Com Aviso',
        internal_process_number: '2026-0003',
        process_number: null,
        bidding_notice_number: null,
        status: 'planning',
        type: 'consumption',
        modality: 'dispensation',
        demand_products: [{ id: 'p3' }],
      },
      {
        id: 'd4',
        name: 'Pregão Indevido',
        internal_process_number: '2026-0004',
        process_number: null,
        bidding_notice_number: null,
        status: 'planning',
        type: 'consumption',
        modality: 'bidding',
        demand_products: [{ id: 'p4' }],
      },
    ]

    fromMock.mockImplementation((table: string) => {
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: demandsResult, error: null }),
              }),
            }),
          }),
        }
      }
      if (table === 'demand_contracting_notices') {
        return {
          select: vi.fn().mockResolvedValue({ data: [{ demand_id: 'd3' }], error: null }),
        }
      }
      return {}
    })

    const { fetchEligibleDemandsForNotice } = useContractingNotices()
    const eligible = await fetchEligibleDemandsForNotice()

    expect(eligible).toHaveLength(1)
    expect(eligible[0]?.id).toBe('d1')
    expect(eligible[0]?.products_count).toBe(2)
  })

  it('saveContractingNoticeSections persists sections_data and logs action', async () => {
    const saved = { id: 'notice-1', notice_number: '90015/2026', status: 'completed' }
    const singleMock = vi.fn().mockResolvedValue({ data: saved, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const eqMock = vi.fn().mockReturnValue({ select: selectMock })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

    fromMock.mockReturnValue({ update: updateMock })

    const { saveContractingNoticeSections } = useContractingNotices()
    const res = await saveContractingNoticeSections(
      'notice-1',
      {
        session_date: '20/05/2026',
        bidding_start_time: '08h00',
        bidding_end_time: '14h00',
        me_epp_preference: 'SIM – Exclusivo ME/EPP (Art. 48, I, da LC nº 123/2006)',
        open_competition_items: '',
        min_bid_interval: 'R$ 0,01',
        include_sample_clause: false,
        qualification_deadline_hours: '2',
        commitment_withdrawal_days: '5',
        late_fine_percent: '0,5%',
        late_fine_max_days: '30',
        compensatory_fine_percent: '10%',
        contracting_email: 'compras@policiacivil.sp.gov.br',
        competent_authority_name: 'Delegado',
        overrides: {},
      },
      'completed',
    )

    expect(res).toEqual(saved)
    expect(logActionMock).toHaveBeenCalledWith(
      'UPDATE_CONTRACTING_NOTICE_SECTIONS',
      expect.stringContaining('90015/2026'),
    )
  })
})
