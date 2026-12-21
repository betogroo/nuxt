import { describe, it, expect } from 'vitest'
import {
  buildResolvedEtpSections,
  calculateEtpCompletion,
  generateEtpDocumentHtml,
  generateEtpPlainText,
} from '~/utils/etpDocument'

describe('etpDocument', () => {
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
    work_program: null,
    ptres: '180101',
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
        expense_nature_id: '339030',
        expense_natures: { id: '339030', name: 'Material de Consumo' },
        product_class_id: 'cls-1',
        product_classes: { id: 'cls-1', name: 'Material de Expediente' },
      },
      measurement_units: { id: 'u-1', name: 'Caixa' },
      measurement_unit_aliases: null,
    },
  ]

  const baseBalanceRows = [
    {
      classId: 'cls-1',
      className: 'Material de Expediente',
      itemsCount: 1,
      ceilingAmount: 50000,
      committedInOtherDemands: 1000,
      currentDemandAmount: 255,
      remainingBalance: 48745,
      isExceeded: false,
    },
  ]

  it('builds all 16 sections interpolating demand data, user inputs, and tables', () => {
    const sections = buildResolvedEtpSections({
      etpNumber: '00008/2026',
      sectionsData: {
        information_number: '045/2026',
        pca_publication_date: '10/01/2026',
        responsibles_text: 'Maria Souza – Agente Administrativo',
        overrides: {},
      },
      demand: baseDemand,
      products: baseProducts,
      classBalanceRows: baseBalanceRows,
    })

    expect(sections).toHaveLength(16)
    expect(sections[0]!.paragraphs[0]).toContain('90001/2026')
    expect(sections[1]!.paragraphs[0]).toContain('Informação nº 045/2026')
    expect(sections[1]!.paragraphs[0]).toContain('058.00001234/2026-01')
    expect(sections[6]!.table?.rows).toEqual([
      ['1', '123456', 'Caneta Esferográfica Azul', 'Caixa', '10'],
    ])
    expect(sections[7]!.paragraphs[0]).toContain('duzentos e cinquenta e cinco reais')
    expect(sections[7]!.secondTable?.rows[0]?.[0]).toBe('Material de Expediente')
    expect(sections[10]!.paragraphs.join('\n')).toContain('180297-10/2026')
    expect(sections[10]!.paragraphs.join('\n')).toContain('10/01/2026')
    expect(sections[14]!.paragraphs.join('\n')).toContain('2026NR00045')
    expect(sections[15]!.paragraphs[0]).toBe('Maria Souza – Agente Administrativo')

    const completion = calculateEtpCompletion(sections)
    expect(completion.completedCount).toBe(16)
    expect(completion.isReadyToFinalize).toBe(true)
  })

  it('marks user input sections incomplete when required fields are empty', () => {
    const sections = buildResolvedEtpSections({
      etpNumber: '00008/2026',
      sectionsData: {},
      demand: baseDemand,
      products: baseProducts,
    })

    const completion = calculateEtpCompletion(sections)
    expect(completion.isReadyToFinalize).toBe(false)
    expect(sections[1]!.isComplete).toBe(false)
    expect(sections[10]!.isComplete).toBe(false)
    expect(sections[15]!.isComplete).toBe(false)
  })

  it('escapes HTML in generated document and builds plain text', () => {
    const sections = buildResolvedEtpSections({
      etpNumber: '00008/2026',
      sectionsData: {
        information_number: '<script>alert(1)</script>',
        pca_publication_date: '10/01/2026',
        responsibles_text: 'Equipe',
        overrides: {},
      },
      demand: baseDemand,
      products: baseProducts,
    })

    const html = generateEtpDocumentHtml('00008/2026', 'Demanda <Teste>', sections)
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')

    const plain = generateEtpPlainText('00008/2026', sections)
    expect(plain).toContain('ESTUDO TÉCNICO PRELIMINAR (ETP) Nº 00008/2026')
    expect(plain).toContain('Caneta Esferográfica Azul')
  })

  it('applies global customTemplates with placeholder interpolation and respects ETP override precedence', () => {
    const sections = buildResolvedEtpSections({
      etpNumber: '00008/2026',
      customTemplates: {
        requesting_area: 'Setor Customizado - SEI {{processo_sei}}',
        related_contracts: 'Minuta global customizada',
      },
      sectionsData: {
        information_number: '045/2026',
        pca_publication_date: '10/01/2026',
        responsibles_text: 'Equipe',
        overrides: {
          related_contracts: 'Override específico deste ETP',
        },
      },
      demand: baseDemand,
      products: baseProducts,
    })

    expect(sections[2]!.paragraphs[0]).toBe('Setor Customizado - SEI 058.00001234/2026-01')
    expect(sections[9]!.paragraphs[0]).toBe('Override específico deste ETP')
  })

  it('cites the exact legal incisos of Lei 14.133/2021 (art. 18, § 1º) and Decreto 68.017/2023 (art. 5º)', () => {
    const sections = buildResolvedEtpSections({
      etpNumber: '00008/2026',
      sectionsData: {
        information_number: '045/2026',
        pca_publication_date: '10/01/2026',
        responsibles_text: 'Equipe',
        overrides: {},
      },
      demand: baseDemand,
      products: baseProducts,
    })

    const byNumber = (n: number) => sections[n - 1]!.paragraphs.join(' ')

    expect(byNumber(2)).toContain('art. 18, § 1º, inciso I')
    expect(byNumber(2)).toContain('art. 5º, inciso I')
    expect(byNumber(4)).toContain('art. 18, § 1º, inciso III')
    expect(byNumber(4)).toContain('art. 5º, inciso II')
    expect(byNumber(5)).toContain('art. 18, § 1º, inciso V')
    expect(byNumber(5)).toContain('art. 5º, inciso III')
    expect(byNumber(6)).toContain('art. 18, § 1º, inciso VII')
    expect(byNumber(6)).toContain('art. 5º, inciso IV')
    expect(byNumber(7)).toContain('art. 18, § 1º, inciso IV')
    expect(byNumber(7)).toContain('art. 5º, inciso V')
    expect(byNumber(8)).toContain('art. 18, § 1º, inciso VI')
    expect(byNumber(8)).toContain('art. 5º, inciso VI')
    expect(byNumber(9)).toContain('art. 18, § 1º, inciso VIII')
    expect(byNumber(9)).toContain('art. 5º, inciso VII')
    expect(byNumber(10)).toContain('art. 18, § 1º, inciso XI')
    expect(byNumber(10)).toContain('art. 5º, inciso VIII')
    expect(byNumber(11)).toContain('art. 18, § 1º, inciso II')
    expect(byNumber(11)).toContain('art. 5º, inciso IX')
    expect(byNumber(12)).toContain('art. 18, § 1º, inciso IX')
    expect(byNumber(12)).toContain('art. 5º, inciso X')
    expect(byNumber(13)).toContain('art. 18, § 1º, inciso X')
    expect(byNumber(13)).toContain('art. 5º, inciso XI')
    expect(byNumber(14)).toContain('art. 18, § 1º, inciso XII')
    expect(byNumber(14)).toContain('art. 5º, inciso XII')
    expect(byNumber(15)).toContain('art. 18, § 1º, inciso XIII')
    expect(byNumber(15)).toContain('art. 5º, inciso XIII')
  })
})
