import { DEFAULT_ETP_SECTION_TEMPLATES } from '~/constants/etp-default-template'
import { ETP_SECTIONS, type EtpSectionSourceType } from '~/constants/etp-sections'
import { resolveDemandBudgetCodes } from '~/constants/demand-budget'
import { etpSectionsDataSchema, type EtpSectionsData } from '~/schemas/forms/etp'
import type { DemandClassBalanceRow } from '~/utils/demandClassBalanceTable'
import { numberToPtBrCurrencyWords } from '~/utils/currencyWords'
import { formatCurrency } from '~/utils/formatters'
import { escapeHtml } from '~/utils/reportHtml'

export interface EtpDocumentDemandInfo {
  id: string
  name: string
  type: 'consumption' | 'permanent' | string
  modality?: 'dispensation' | 'bidding' | string | null
  internal_process_number: string | null
  process_number: string | null
  id_pca: string | null
  dispute_number?: string | null
  bidding_notice_number?: string | null
  reserve_note_number?: string | null
  work_program?: string | null
  ptres?: string | null
  dfd_number?: string | null
}

export interface EtpDocumentProductItem {
  id: string
  quantity: number
  reference_price: number | null
  product_name_snapshot?: string | null
  product?: {
    id: string
    name: string
    cat_mat?: number | null
    expense_nature_id?: string | null
    expense_natures?: { id: string; name: string } | null
    product_class_id?: string | null
    product_classes?: { id: string; name: string } | null
  } | null
  measurement_units?: { id: string; name: string } | null
  measurement_unit_aliases?: { id: string; name: string } | null
}

export interface EtpTableData {
  caption?: string
  headers: string[]
  rows: string[][]
}

export interface ResolvedEtpSection {
  number: number
  key: string
  title: string
  sourceType: EtpSectionSourceType
  isComplete: boolean
  paragraphs: string[]
  table?: EtpTableData
  afterTableTitle?: string
  afterTableParagraphs?: string[]
  secondTable?: EtpTableData
}

export interface BuildEtpDocumentParams {
  etpNumber: string
  sectionsData?: unknown
  customTemplates?: Record<string, string> | null
  demand: EtpDocumentDemandInfo | null | undefined
  products: EtpDocumentProductItem[]
  classBalanceRows?: DemandClassBalanceRow[]
}

export function parseEtpSectionsData(raw: unknown): EtpSectionsData {
  const parsed = etpSectionsDataSchema.safeParse(raw && typeof raw === 'object' ? raw : {})
  if (parsed.success) return parsed.data
  return {
    information_number: '',
    pca_publication_date: '',
    responsibles_text: '',
    overrides: {},
  }
}

export function formatEtpCurrencyValue(amount: number): string {
  return formatCurrency(amount).replace(/^R\$\s*/, '')
}

export function interpolateEtpTemplate(
  template: string,
  variables: Record<string, string>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (fullMatch, key: string) => {
    return key in variables ? variables[key]! : fullMatch
  })
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
}

export function buildResolvedEtpSections(params: BuildEtpDocumentParams): ResolvedEtpSection[] {
  const { etpNumber, demand, products, classBalanceRows = [], customTemplates } = params
  const data = parseEtpSectionsData(params.sectionsData)

  const infoNum = data.information_number || '[Informação nº não informada]'
  const pcaDate = data.pca_publication_date || '[Data de publicação no PNCP não informada]'
  const seiProcess = demand?.process_number || '[Processo SEI não informado]'
  const contractNumber =
    demand?.dispute_number || demand?.internal_process_number || etpNumber || '[Não informado]'
  const idPca = demand?.id_pca || '[ID do PCA não informado]'
  const reserveNote = demand?.reserve_note_number || '[Nota de Reserva não informada]'
  const isPermanent = demand?.type === 'permanent'
  const materialTypeLabel = isPermanent ? 'materiais permanentes' : 'materiais de consumo'
  const materialTitleLabel = isPermanent ? 'Material Permanente' : 'Material de Consumo'

  const budgetCodes = resolveDemandBudgetCodes({
    type: demand?.type,
    work_program: demand?.work_program,
    ptres: demand?.ptres,
  })

  const expenseNatureSet = new Set<string>()
  let totalEstimated = 0
  for (const item of products) {
    const qty = Number(item.quantity || 0)
    const price = Number(item.reference_price || 0)
    totalEstimated += qty * price
    const nature = item.product?.expense_natures
    if (nature) {
      expenseNatureSet.add(`${nature.id} (${nature.name})`)
    } else if (item.product?.expense_nature_id) {
      expenseNatureSet.add(item.product.expense_nature_id)
    }
  }
  const expenseNatureLabel =
    expenseNatureSet.size > 0
      ? Array.from(expenseNatureSet).join(', ')
      : '[Natureza da Despesa não informada]'

  const totalFormatted = formatEtpCurrencyValue(totalEstimated)
  const totalInWords = numberToPtBrCurrencyWords(totalEstimated)

  const variables: Record<string, string> = {
    numero_contratacao: contractNumber,
    informacao_numero: infoNum,
    processo_sei: seiProcess,
    tipo_material: materialTypeLabel,
    tipo_material_titulo: materialTitleLabel,
    valor_total: totalFormatted,
    valor_extenso: totalInWords,
    id_pca: idPca,
    data_pca: pcaDate,
    ptres: budgetCodes.ptres,
    natureza_despesa: expenseNatureLabel,
    nota_reserva: reserveNote,
    responsaveis: data.responsibles_text.trim() || '[Responsáveis não informados]',
  }

  const resolveTemplateParagraphs = (key: string): string[] => {
    const etpOverride = data.overrides?.[key]
    if (etpOverride && etpOverride.trim().length > 0) {
      return splitParagraphs(interpolateEtpTemplate(etpOverride, variables))
    }

    const globalCustom = customTemplates?.[key]
    if (globalCustom && globalCustom.trim().length > 0) {
      return splitParagraphs(interpolateEtpTemplate(globalCustom, variables))
    }

    const fallback = DEFAULT_ETP_SECTION_TEMPLATES[key] || ''
    return splitParagraphs(interpolateEtpTemplate(fallback, variables))
  }

  const table1Rows = products.map((item, idx) => {
    const unit = item.measurement_unit_aliases?.name || item.measurement_units?.name || 'UN'
    const catmat = item.product?.cat_mat ? String(item.product.cat_mat) : '-'
    const name = item.product?.name || item.product_name_snapshot || 'Item sem descrição'
    return [String(idx + 1), catmat, name, unit, String(item.quantity ?? 0)]
  })

  const table2Rows = classBalanceRows.map((row) => [
    row.className,
    formatCurrency(row.committedInOtherDemands),
    formatCurrency(row.currentDemandAmount),
  ])

  return ETP_SECTIONS.map((def): ResolvedEtpSection => {
    switch (def.key) {
      case 'basic_info':
        return {
          ...def,
          isComplete: Boolean(contractNumber),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'necessity_description':
        return {
          ...def,
          isComplete: Boolean(data.information_number.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'solution_description':
        return {
          ...def,
          isComplete: Boolean(demand?.type),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'quantities_estimation':
        return {
          ...def,
          isComplete: products.length > 0 && Boolean(data.information_number.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
          table: {
            caption: 'Tabela 1 – Especificações Técnicas e Quantitativos',
            headers: [
              'Item',
              'CATMAT',
              `Descrição do ${materialTitleLabel} (resumida)`,
              'Unidade de Fornecimento',
              'Quantidade',
            ],
            rows: table1Rows,
          },
          afterTableTitle: 'Memória de Cálculo e Dimensionamento da Demanda:',
          afterTableParagraphs: resolveTemplateParagraphs('quantities_estimation__after_table'),
        }

      case 'value_estimation':
        return {
          ...def,
          isComplete: products.length > 0,
          paragraphs: resolveTemplateParagraphs(def.key),
          afterTableTitle: 'Controle de Fracionamento de Despesa:',
          afterTableParagraphs: resolveTemplateParagraphs('value_estimation__after_table'),
          secondTable: {
            caption: 'Tabela 2 – Demonstrativo de Controle de Limite de Dispensa (Art. 75, II)',
            headers: ['Classe de materiais', 'Já empenhado', 'Valor a empenhar'],
            rows:
              table2Rows.length > 0
                ? table2Rows
                : [
                    [
                      'Nenhuma classe vinculada aos itens',
                      'R$ 0,00',
                      formatCurrency(totalEstimated),
                    ],
                  ],
          },
        }

      case 'planning_alignment':
        return {
          ...def,
          isComplete: Boolean(data.pca_publication_date.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'viability_declaration':
        return {
          ...def,
          isComplete: Boolean(demand?.reserve_note_number),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'responsibles': {
        const respText = data.responsibles_text.trim()
        const etpOverride = data.overrides?.[def.key]
        const globalCustom = customTemplates?.[def.key]
        if (etpOverride?.trim() || globalCustom?.trim()) {
          return {
            ...def,
            isComplete: Boolean(respText),
            paragraphs: resolveTemplateParagraphs(def.key),
          }
        }
        return {
          ...def,
          isComplete: Boolean(respText),
          paragraphs: respText
            ? respText
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean)
            : ['[Responsáveis não informados]'],
        }
      }

      default:
        return {
          ...def,
          isComplete: true,
          paragraphs: resolveTemplateParagraphs(def.key),
        }
    }
  })
}

export function calculateEtpCompletion(sections: ResolvedEtpSection[]) {
  const total = sections.length
  const completed = sections.filter((s) => s.isComplete).length
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0
  return {
    completedCount: completed,
    totalCount: total,
    percentage,
    isReadyToFinalize: completed === total,
  }
}

function renderHtmlTable(table: EtpTableData): string {
  const captionHtml = table.caption
    ? `<div class="table-caption">${escapeHtml(table.caption)}</div>`
    : ''
  const headersHtml = table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')
  const rowsHtml =
    table.rows.length > 0
      ? table.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
          .join('')
      : `<tr><td colspan="${table.headers.length}" style="text-align:center;color:#64748b;">Sem registros</td></tr>`

  return `${captionHtml}<table><thead><tr>${headersHtml}</tr></thead><tbody>${rowsHtml}</tbody></table>`
}

export function generateEtpDocumentHtml(
  etpNumber: string,
  demandName: string,
  sections: ResolvedEtpSection[],
): string {
  const sectionsHtml = sections
    .map((sec) => {
      const pHtml = sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')
      const t1Html = sec.table ? renderHtmlTable(sec.table) : ''
      const afterTitleHtml = sec.afterTableTitle
        ? `<h4>${escapeHtml(sec.afterTableTitle)}</h4>`
        : ''
      const afterPHtml = (sec.afterTableParagraphs || [])
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join('')
      const t2Html = sec.secondTable ? renderHtmlTable(sec.secondTable) : ''

      return `
        <section class="etp-section">
          <h2>${escapeHtml(sec.title)}</h2>
          ${pHtml}
          ${t1Html}
          ${afterTitleHtml}
          ${afterPHtml}
          ${t2Html}
        </section>
      `
    })
    .join('')

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>ETP ${escapeHtml(etpNumber)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.5; margin: 0; padding: 0; }
    .doc-header { text-align: center; border-bottom: 2px solid #1e293b; padding-bottom: 12px; margin-bottom: 20px; }
    .doc-header h1 { font-size: 14pt; margin: 0 0 4px 0; text-transform: uppercase; }
    .doc-header .subtitle { font-size: 10pt; color: #475569; margin: 0; }
    .etp-section { margin-bottom: 18px; page-break-inside: auto; }
    h2 { font-size: 11.5pt; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 16px 0 8px 0; color: #1e293b; page-break-after: avoid; }
    h4 { font-size: 10.5pt; margin: 12px 0 6px 0; color: #334155; page-break-after: avoid; }
    p { margin: 0 0 8px 0; text-align: justify; }
    .table-caption { font-weight: bold; font-size: 10pt; margin: 10px 0 4px 0; color: #1e293b; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 9.5pt; }
    th, td { border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: bold; }
  </style>
</head>
<body>
  <div class="doc-header">
    <h1>Estudo Técnico Preliminar (ETP) Nº ${escapeHtml(etpNumber)}</h1>
    <p class="subtitle">Delegacia Seccional de Polícia de São Joaquim da Barra / SP — ${escapeHtml(demandName)}</p>
  </div>
  ${sectionsHtml}
</body>
</html>`
}

export function generateEtpPlainText(etpNumber: string, sections: ResolvedEtpSection[]): string {
  const lines: string[] = [`ESTUDO TÉCNICO PRELIMINAR (ETP) Nº ${etpNumber}`, '']

  for (const sec of sections) {
    lines.push(sec.title)
    lines.push(...sec.paragraphs)
    if (sec.table) {
      if (sec.table.caption) lines.push(sec.table.caption)
      lines.push(sec.table.headers.join(' | '))
      for (const row of sec.table.rows) {
        lines.push(row.join(' | '))
      }
    }
    if (sec.afterTableTitle) lines.push(sec.afterTableTitle)
    if (sec.afterTableParagraphs) lines.push(...sec.afterTableParagraphs)
    if (sec.secondTable) {
      if (sec.secondTable.caption) lines.push(sec.secondTable.caption)
      lines.push(sec.secondTable.headers.join(' | '))
      for (const row of sec.secondTable.rows) {
        lines.push(row.join(' | '))
      }
    }
    lines.push('')
  }

  return lines.join('\n')
}
