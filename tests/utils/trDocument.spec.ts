import { describe, it, expect } from 'vitest'
import {
  buildResolvedTrSections,
  calculateTrCompletion,
  formatIsoDateLongPtBr,
  generateTrDocumentHtml,
  generateTrPlainText,
} from '~/utils/trDocument'

describe('trDocument', () => {
  const baseDemand = {
    id: 'dem-1',
    name: 'Aquisição de Materiais de Expediente',
    type: 'consumption',
    modality: 'dispensation',
    internal_process_number: '2026-0001',
    process_number: '058.00001234/2026-01',
    id_pca: '180297-10/2026',
    dispute_number: '90001/2026',
    reserve_note_number: '2026NR00045',
    work_program: '06181180149890000',
    ptres: '180205',
  }

  const baseProducts = [
    {
      id: 'dp-1',
      quantity: 10,
      reference_price: 25.5,
      product_name_snapshot: 'Caneta Esferográfica Azul',
      product: {
        id: 'p-1',
        name: 'Caneta Esferográfica Azul',
        cat_mat: 123456,
        cat_bec: 654321,
        expense_nature_id: '33903013',
        expense_natures: { id: '33903013', name: 'Material de Expediente' },
        product_class_id: 'cls-1',
        product_classes: { id: 'cls-1', name: 'Artigos de Escritório' },
        product_characteristics: [
          { value: '1.0mm', key: { name: 'Ponta' } },
          { value: 'Azul', key: { name: 'Cor' } },
        ],
      },
      measurement_units: { id: 'u-1', name: 'Caixa' },
      measurement_unit_aliases: null,
    },
  ]

  it('formats ISO dates to long Portuguese format', () => {
    expect(formatIsoDateLongPtBr('2026-12-08')).toBe('8 de dezembro de 2026')
  })

  it('builds all 11 blocks interpolating demand data, products table, budget, and signatures', () => {
    const sections = buildResolvedTrSections({
      trNumber: '00015/2026',
      issueDate: '2026-12-08',
      sectionsData: {
        validity_end_date: '31/12/2026',
        pca_publication_date: '15/01/2026',
        pca_item_id: '42',
        pca_class_group: 'Artigos de Escritório',
        future_contract_identifier: '180297-15/2026',
        funding_source: '150010001',
        internal_plan: '',
        responsible_server_name: 'Maria Souza',
        responsible_server_role: 'Agente Administrativo',
        competent_authority_name: 'Dr. Carlos Mendes',
        overrides: {},
      },
      demand: baseDemand,
      products: baseProducts,
    })

    expect(sections).toHaveLength(11)
    expect(sections[0]!.table?.headers).toHaveLength(8)
    expect(sections[0]!.table?.rows[0]).toEqual([
      '1',
      'cls-1 - Artigos de Escritório',
      'CATMAT: 123456 / BEC: 654321',
      'Caneta Esferográfica Azul\n• Ponta: 1.0mm\n• Cor: Azul',
      'Caixa',
      '10',
      expect.stringContaining('25,50'),
      expect.stringContaining('255,00'),
    ])
    expect(sections[0]!.table?.footerLabel).toBe('Valor Total Estimado da Contratação:')
    expect(sections[0]!.table?.footerValue).toContain('255,00')
    expect(sections[0]!.table?.rawHtml).toContain('Ponta:')
    expect(sections[0]!.table?.rawHtml).toContain('1.0mm')
    expect(sections[0]!.table?.rawHtml).toContain('Valor Total Estimado da Contratação:')
    expect(sections[1]!.paragraphs.join('\n')).toContain('180297-10/2026')
    expect(sections[1]!.paragraphs.join('\n')).toContain('15/01/2026')
    expect(sections[8]!.paragraphs[0]).toContain('duzentos e cinquenta e cinco reais')
    expect(sections[9]!.paragraphs.join('\n')).toContain('2026NR00045')
    expect(sections[10]!.paragraphs.join('\n')).toContain('8 de dezembro de 2026')
    expect(sections[10]!.paragraphs.join('\n')).toContain('Maria Souza')
    expect(sections[10]!.paragraphs.join('\n')).toContain('Dr. Carlos Mendes')

    const completion = calculateTrCompletion(sections)
    expect(completion.completedCount).toBe(11)
    expect(completion.isReadyToFinalize).toBe(true)
  })

  it('applies customTemplates and escapes HTML safely', () => {
    const sections = buildResolvedTrSections({
      trNumber: '00015/2026',
      issueDate: '2026-12-08',
      customTemplates: {
        solution_description: 'Solução customizada para {{processo_sei}}',
      },
      sectionsData: {
        pca_publication_date: '15/01/2026',
        responsible_server_name: '<script>alert(1)</script>',
        competent_authority_name: 'Autoridade',
        overrides: {},
      },
      demand: baseDemand,
      products: baseProducts,
    })

    expect(sections[2]!.paragraphs[0]).toBe('Solução customizada para 058.00001234/2026-01')

    const html = generateTrDocumentHtml('00015/2026', baseDemand, sections)
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')

    const plain = generateTrPlainText('00015/2026', baseDemand, sections)
    expect(plain).toContain('TERMO DE REFERÊNCIA Nº 00015/2026')
    expect(plain).toContain('Caneta Esferográfica Azul')
  })
})
