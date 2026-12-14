import { describe, it, expect } from 'vitest'
import {
  buildResolvedContractingNoticeSections,
  calculateContractingNoticeCompletion,
  formatIsoDateToBr,
  formatNoticeDateLongPtBr,
  generateContractingNoticeDocumentHtml,
  generateContractingNoticePlainText,
  interpolateContractingNoticeTemplate,
} from '~/utils/contractingNoticeDocument'

describe('contractingNoticeDocument', () => {
  const sampleDemand = {
    id: 'dem-1',
    name: 'Aquisição de Materiais de Expediente',
    type: 'consumption' as const,
    modality: 'dispensation' as const,
    internal_process_number: '2026-0010',
    process_number: '058.00012345/2026-99',
    dispute_number: '90015/2026',
    bidding_notice_number: '90015/2026',
    dispute_date: '2026-05-20',
  }

  const sampleProducts = [
    {
      id: 'p1',
      sort_order: 1,
      quantity: 10,
      reference_price: 25.5,
      product_name_snapshot: 'Caneta Esferográfica Azul',
      bid_interval: 0.5,
      bid_interval_type: 'monetary',
    },
    {
      id: 'p2',
      sort_order: 2,
      quantity: 4,
      reference_price: 100,
      product_name_snapshot: 'Resma de Papel A4',
      bid_interval: 1.5,
      bid_interval_type: 'percentage',
    },
  ]

  it('formats dates cleanly to PT-BR long and DD/MM/YYYY', () => {
    expect(formatNoticeDateLongPtBr('2026-12-14')).toBe('14 de dezembro de 2026')
    expect(formatNoticeDateLongPtBr(null)).toBe('[dia] de [mês] de [ano]')
    expect(formatIsoDateToBr('2026-05-20')).toBe('20/05/2026')
    expect(formatIsoDateToBr(null)).toBe('')
  })

  it('interpolates template variables and preserves unknown tokens', () => {
    const out = interpolateContractingNoticeTemplate('Aviso {{aviso_numero}} - {{desconhecido}}', {
      aviso_numero: '90015/2026',
    })
    expect(out).toBe('Aviso 90015/2026 - {{desconhecido}}')
  })

  it('builds all 15 sections with Quadro Informativo Geral, calculated total and optional clauses', () => {
    const sections = buildResolvedContractingNoticeSections({
      noticeNumber: '90015/2026',
      issueDate: '2026-12-14',
      demand: sampleDemand,
      products: sampleProducts,
      sectionsData: {
        session_date: '20/05/2026',
        bidding_start_time: '08h00',
        bidding_end_time: '14h00',
        open_competition_items: '01 e 02',
        include_sample_clause: true,
        qualification_deadline_hours: '2',
        commitment_withdrawal_days: '5',
        late_fine_percent: '0,5%',
        late_fine_max_days: '30',
        compensatory_fine_percent: '10%',
        contracting_email: 'compras@policiacivil.sp.gov.br',
        competent_authority_name: 'Dr. João da Silva',
        overrides: {},
      },
    })

    expect(sections).toHaveLength(15)
    const completion = calculateContractingNoticeCompletion(sections)
    expect(completion.isReadyToFinalize).toBe(true)
    expect(completion.percentage).toBe(100)

    const generalInfo = sections.find((s) => s.key === 'general_info')
    expect(generalInfo?.table?.rows).toEqual(
      expect.arrayContaining([
        ['Valor Total Estimado', expect.stringContaining('R$ 655,00')],
        ['Data da Sessão Pública', 'Dia 20/05/2026'],
      ]),
    )
    expect(generalInfo?.afterTableParagraphs?.[0]).toContain('DISPENSA ELETRÔNICA COM DISPUTA')

    const participation = sections.find((s) => s.key === 'participation')
    expect(participation?.paragraphs.join('\n')).toContain('Para os itens 01 e 02')

    const biddingPhase = sections.find((s) => s.key === 'bidding_phase')
    expect(biddingPhase?.isComplete).toBe(true)
    expect(biddingPhase?.table?.headers).toEqual([
      'Item',
      'Nome',
      'Valor de Referência',
      'Intervalo entre lances',
    ])
    expect(biddingPhase?.table?.rows).toHaveLength(2)
    expect(biddingPhase?.table?.rows[0]?.[1]).toBe('Caneta Esferográfica Azul')
    expect(biddingPhase?.table?.rows[0]?.[3]).toContain('0,50')
    expect(biddingPhase?.table?.rows[1]?.[1]).toBe('Resma de Papel A4')
    expect(biddingPhase?.table?.rows[1]?.[3]).toBe('1,5%')
    expect(biddingPhase?.table?.rawHtml).toContain('Caneta Esferográfica Azul')
    expect(biddingPhase?.table?.rawPlainText).toContain('Resma de Papel A4')
    expect(biddingPhase?.afterTableParagraphs?.join('\n')).toContain('5.6.')
    expect(biddingPhase?.afterTableParagraphs?.join('\n')).toContain('5.7.')

    const judgment = sections.find((s) => s.key === 'proposal_judgment')
    expect(judgment?.paragraphs.join('\n')).toContain('6.10. Caso haja previsão expressa')

    const annexIv = sections.find((s) => s.key === 'annex_iv_declaration')
    expect(annexIv?.paragraphs.join('\n')).toContain('Dispensa Eletrônica nº 90015/2026')
    expect(annexIv?.paragraphs.join('\n')).toContain('058.00012345/2026-99')
  })

  it('omits optional sample clause and marks incomplete when required fields are missing', () => {
    const sections = buildResolvedContractingNoticeSections({
      noticeNumber: '90015/2026',
      issueDate: '2026-12-14',
      demand: sampleDemand,
      products: sampleProducts,
      sectionsData: {
        session_date: '',
        include_sample_clause: false,
        contracting_email: '',
        competent_authority_name: '',
      },
    })

    const completion = calculateContractingNoticeCompletion(sections)
    expect(completion.isReadyToFinalize).toBe(false)

    const judgment = sections.find((s) => s.key === 'proposal_judgment')
    expect(judgment?.paragraphs.join('\n')).not.toContain('6.10.')
  })

  it('marks section 5 incomplete when any item is missing bid interval configuration', () => {
    const sections = buildResolvedContractingNoticeSections({
      noticeNumber: '90015/2026',
      issueDate: '2026-12-14',
      demand: sampleDemand,
      products: [
        {
          id: 'p1',
          sort_order: 1,
          quantity: 10,
          reference_price: 25.5,
          product_name_snapshot: 'Item Sem Intervalo',
          bid_interval: null,
          bid_interval_type: null,
        },
      ],
      sectionsData: {
        session_date: '20/05/2026',
        contracting_email: 'compras@policiacivil.sp.gov.br',
        competent_authority_name: 'Dr. João da Silva',
      },
    })

    const biddingPhase = sections.find((s) => s.key === 'bidding_phase')
    expect(biddingPhase?.isComplete).toBe(false)
    expect(calculateContractingNoticeCompletion(sections).isReadyToFinalize).toBe(false)
  })

  it('generates HTML and plain text containing header metadata and sections', () => {
    const sections = buildResolvedContractingNoticeSections({
      noticeNumber: '90015/2026',
      issueDate: '2026-12-14',
      demand: sampleDemand,
      products: sampleProducts,
      sectionsData: {
        session_date: '20/05/2026',
        contracting_email: 'compras@policiacivil.sp.gov.br',
        competent_authority_name: 'Dr. João da Silva',
      },
    })

    const html = generateContractingNoticeDocumentHtml('90015/2026', sampleDemand, sections)
    expect(html).toContain('Aviso de Contratação Direta Nº 90015/2026')
    expect(html).toContain('058.00012345/2026-99')
    expect(html).toContain('Quadro Informativo Geral')
    expect(html).toContain('Intervalo entre lances')
    expect(html).toContain('Caneta Esferográfica Azul')

    const text = generateContractingNoticePlainText('90015/2026', sampleDemand, sections)
    expect(text).toContain('AVISO DE CONTRATAÇÃO DIRETA Nº 90015/2026')
    expect(text).toContain('1. Objeto da Contratação Direta')
    expect(text).toContain('Intervalo entre lances')
    expect(text).toContain('1,5%')
    expect(text).toContain('Anexo IV – Modelos de Declaração Complementar')
  })
})
