import { DEFAULT_TR_SECTION_TEMPLATES } from '~/constants/tr-default-template'
import {
  TR_INSTITUTIONAL_DEFAULTS,
  TR_SECTIONS,
  type TrSectionSourceType,
} from '~/constants/tr-sections'
import { resolveDemandBudgetCodes } from '~/constants/demand-budget'
import { trSectionsDataSchema, type TrSectionsData } from '~/schemas/forms/tr'
import { numberToPtBrCurrencyWords } from '~/utils/currencyWords'
import {
  formatItemCodesPlainText,
  formatProductClass,
  formatSupplyUnit,
  generateTermsOfReferenceTableHtml,
  generateTermsOfReferenceTableText,
  type DemandTermsCharacteristic,
  type DemandTermsItem,
} from '~/utils/demandTermsOfReferenceTable'
import type { EtpDocumentDemandInfo, EtpTableData } from '~/utils/etpDocument'
import { formatCurrency, formatUnitPrice } from '~/utils/formatters'
import { escapeHtml } from '~/utils/reportHtml'

export interface TrDocumentProductItem extends DemandTermsItem {
  product?: {
    id?: string
    name?: string | null
    cat_mat?: number | null
    cat_bec?: number | null
    expense_nature_id?: string | null
    expense_natures?: { id: string; name: string } | null
    product_class_id?: string | null
    product_classes?: { id: string; name: string } | null
    product_characteristics?: DemandTermsCharacteristic[] | null
  } | null
}

export interface TrTableData extends EtpTableData {
  footerLabel?: string
  footerValue?: string
  rawHtml?: string
  rawPlainText?: string
}

export interface ResolvedTrSection {
  number: number
  key: string
  title: string
  sourceType: TrSectionSourceType
  isComplete: boolean
  paragraphs: string[]
  table?: TrTableData
  afterTableParagraphs?: string[]
}

export interface BuildTrDocumentParams {
  trNumber: string
  issueDate?: string | null
  sectionsData?: unknown
  customTemplates?: Record<string, string> | null
  demand: EtpDocumentDemandInfo | null | undefined
  products: TrDocumentProductItem[]
}

const PT_MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

export function formatIsoDateLongPtBr(isoDate: string | null | undefined): string {
  if (!isoDate) return '[dia] de [mês] de [ano]'
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return isoDate
  const year = match[1]!
  const monthIdx = Number(match[2]) - 1
  const day = Number(match[3])
  const monthName = PT_MONTHS[monthIdx] || match[2]!
  return `${day} de ${monthName} de ${year}`
}

export function parseTrSectionsData(raw: unknown): TrSectionsData {
  const parsed = trSectionsDataSchema.safeParse(raw && typeof raw === 'object' ? raw : {})
  if (parsed.success) return parsed.data
  return {
    validity_end_date: '',
    pca_publication_date: '',
    pca_item_id: '',
    pca_class_group: '',
    future_contract_identifier: '',
    funding_source: TR_INSTITUTIONAL_DEFAULTS.defaultFundingSource,
    internal_plan: '',
    responsible_server_name: '',
    responsible_server_role: '',
    competent_authority_name: '',
    overrides: {},
  }
}

export function interpolateTrTemplate(template: string, variables: Record<string, string>): string {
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

function formatProductDescriptionWithSpecs(item: TrDocumentProductItem): string {
  const name = item.product_name_snapshot || item.product?.name || 'Produto não identificado'
  const chars = (item.product?.product_characteristics || []).filter((c) => c && c.value)
  if (chars.length === 0) return name

  const specLines = chars.map((c) => {
    const keyPart = c.key?.name ? `${c.key.name}: ` : ''
    return `• ${keyPart}${c.value}`
  })
  return `${name}\n${specLines.join('\n')}`
}

export function buildResolvedTrSections(params: BuildTrDocumentParams): ResolvedTrSection[] {
  const { trNumber, issueDate, demand, products, customTemplates } = params
  const data = parseTrSectionsData(params.sectionsData)

  const yearMatch = trNumber.match(/\/(\d{4})$/) || issueDate?.match(/^(\d{4})/)
  const refYear = yearMatch?.[1] || String(new Date().getFullYear())

  const seiProcess = demand?.process_number || '[inserir nº do processo]'
  const dispensaNumber =
    demand?.dispute_number || demand?.internal_process_number || trNumber || '[inserir nº/ano]'
  const isPermanent = demand?.type === 'permanent'
  const materialTypeLabel = isPermanent ? 'materiais permanentes' : 'materiais de consumo'
  const materialTitleLabel = isPermanent ? 'Material Permanente' : 'Material de Consumo'
  const expenseElement = isPermanent ? '44.90.52' : '33.90.30'

  const budgetCodes = resolveDemandBudgetCodes({
    type: demand?.type,
    work_program: demand?.work_program,
    ptres: demand?.ptres,
  })

  const expenseNatureSet = new Set<string>()
  const productClassSet = new Set<string>()
  let totalEstimated = 0

  const itemsTableRows = products.map((item, idx) => {
    const qty = Number(item.quantity || 0)
    const unitPrice = Number(item.reference_price || 0)
    const rowTotal = qty * unitPrice
    totalEstimated += rowTotal

    const nature = item.product?.expense_natures
    if (nature) {
      expenseNatureSet.add(`${nature.id} (${nature.name})`)
    } else if (item.product?.expense_nature_id) {
      expenseNatureSet.add(item.product.expense_nature_id)
    }

    const cls = item.product?.product_classes
    if (cls?.name) {
      productClassSet.add(cls.id ? `${cls.id} - ${cls.name}` : cls.name)
    }

    return [
      String(idx + 1),
      formatProductClass(item),
      formatItemCodesPlainText(item, 'both'),
      formatProductDescriptionWithSpecs(item),
      formatSupplyUnit(item),
      String(qty),
      formatUnitPrice(unitPrice),
      formatCurrency(rowTotal),
    ]
  })

  const tableOptions = {
    includeCharacteristics: true,
    includePrices: true,
    codeDisplay: 'both' as const,
  }
  const itemsTableHtml = generateTermsOfReferenceTableHtml(products, tableOptions)
  const itemsTablePlainText = generateTermsOfReferenceTableText(products, tableOptions)

  const totalFormatted = formatCurrency(totalEstimated).replace(/^R\$\s*/, '')
  const totalInWords = numberToPtBrCurrencyWords(totalEstimated)
  const naturezasLabel =
    expenseNatureSet.size > 0
      ? Array.from(expenseNatureSet).join(', ')
      : '[inserir naturezas da despesa]'
  const classesLabel =
    productClassSet.size > 0 ? Array.from(productClassSet).join(', ') : '[inserir classes]'

  const validityEndDate = data.validity_end_date || `31/12/${refYear}`

  const variables: Record<string, string> = {
    processo_sei: seiProcess,
    dispensa_numero: dispensaNumber,
    tipo_material: materialTypeLabel,
    tipo_material_titulo: materialTitleLabel,
    vigencia_fim: validityEndDate,
    ano_pca: refYear,
    id_pca: demand?.id_pca || '[inserir ID PCA no PNCP]',
    data_pca: data.pca_publication_date || '[inserir data]',
    id_item_pca: data.pca_item_id || '[inserir ID do item]',
    classe_grupo_pca: data.pca_class_group || classesLabel,
    identificador_futura_contratacao: data.future_contract_identifier || '[inserir identificador]',
    valor_total: totalFormatted,
    valor_extenso: totalInWords,
    fonte_recursos: data.funding_source || TR_INSTITUTIONAL_DEFAULTS.defaultFundingSource,
    programa_trabalho: budgetCodes.work_program,
    ptres: budgetCodes.ptres,
    elemento_despesa: expenseElement,
    plano_interno: data.internal_plan || 'Não aplicável',
    naturezas_despesa: naturezasLabel,
    classes_catmat: classesLabel,
    nota_reserva: demand?.reserve_note_number || '[inserir nº da NR]',
    data_extenso: formatIsoDateLongPtBr(issueDate),
    servidor_responsavel_nome:
      data.responsible_server_name || '[Nome do Servidor Responsável pela Elaboração]',
    servidor_responsavel_cargo: data.responsible_server_role || '[Cargo / Função]',
    autoridade_competente_nome: data.competent_authority_name || '[Nome da Autoridade Competente]',
  }

  const resolveTemplateParagraphs = (key: string): string[] => {
    const trOverride = data.overrides?.[key]
    if (trOverride && trOverride.trim().length > 0) {
      return splitParagraphs(interpolateTrTemplate(trOverride, variables))
    }

    const globalCustom = customTemplates?.[key]
    if (globalCustom && globalCustom.trim().length > 0) {
      return splitParagraphs(interpolateTrTemplate(globalCustom, variables))
    }

    const fallback = DEFAULT_TR_SECTION_TEMPLATES[key] || ''
    return splitParagraphs(interpolateTrTemplate(fallback, variables))
  }

  return TR_SECTIONS.map((def): ResolvedTrSection => {
    switch (def.key) {
      case 'general_conditions':
        return {
          ...def,
          isComplete: products.length > 0,
          paragraphs: resolveTemplateParagraphs(def.key),
          table: {
            headers: [
              'Item',
              'Classe',
              'Código',
              'Descrição do Objeto / Especificação Técnica',
              'Unidade',
              'Qtd.',
              'Valor Unit. (R$)',
              'Valor Total (R$)',
            ],
            rows: itemsTableRows,
            footerLabel: 'Valor Total Estimado da Contratação:',
            footerValue: formatCurrency(totalEstimated),
            rawHtml: itemsTableHtml,
            rawPlainText: itemsTablePlainText,
          },
          afterTableParagraphs: resolveTemplateParagraphs('general_conditions__after_table'),
        }

      case 'necessity_foundation':
        return {
          ...def,
          isComplete: Boolean(data.pca_publication_date.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'value_estimation':
        return {
          ...def,
          isComplete: products.length > 0,
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'budget_adequacy':
        return {
          ...def,
          isComplete: Boolean(demand?.reserve_note_number),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'signatures':
        return {
          ...def,
          isComplete: Boolean(
            data.responsible_server_name.trim() && data.competent_authority_name.trim(),
          ),
          paragraphs: resolveTemplateParagraphs(def.key),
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

export function calculateTrCompletion(sections: ResolvedTrSection[]) {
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

export function generateTrDocumentHtml(
  trNumber: string,
  demand: EtpDocumentDemandInfo | null | undefined,
  sections: ResolvedTrSection[],
): string {
  const seiProcess = demand?.process_number || '-'
  const dispensaNumber = demand?.dispute_number || demand?.internal_process_number || trNumber

  const sectionsHtml = sections
    .map((sec) => {
      const pHtml = sec.paragraphs
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
        .join('')
      let tableHtml = ''
      if (sec.table) {
        if (sec.table.rawHtml) {
          tableHtml = `<div style="margin: 10px 0 14px 0;">${sec.table.rawHtml}</div>`
        } else {
          const headers = sec.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')
          const rows =
            sec.table.rows.length > 0
              ? sec.table.rows
                  .map(
                    (r) =>
                      `<tr>${r.map((c) => `<td>${escapeHtml(c).replace(/\n/g, '<br />')}</td>`).join('')}</tr>`,
                  )
                  .join('')
              : `<tr><td colspan="${sec.table.headers.length}" style="text-align:center;">Sem itens</td></tr>`
          tableHtml = `<table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`
        }
      }
      const afterHtml = (sec.afterTableParagraphs || [])
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
        .join('')

      return `
        <section class="tr-section">
          <h2>${escapeHtml(sec.title)}</h2>
          ${pHtml}
          ${tableHtml}
          ${afterHtml}
        </section>
      `
    })
    .join('')

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Termo de Referência ${escapeHtml(trNumber)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 10.5pt; line-height: 1.5; margin: 0; padding: 0; }
    .doc-header { border-bottom: 2px solid #1e293b; padding-bottom: 12px; margin-bottom: 18px; }
    .doc-header h1 { font-size: 14pt; margin: 0 0 6px 0; text-align: center; text-transform: uppercase; }
    .meta-list { font-size: 9.5pt; color: #334155; margin: 6px 0 0 0; padding-left: 18px; }
    .tr-section { margin-bottom: 16px; }
    h2 { font-size: 11.5pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 14px 0 8px 0; color: #1e293b; page-break-after: avoid; }
    p { margin: 0 0 8px 0; text-align: justify; }
  </style>
</head>
<body>
  <div class="doc-header">
    <h1>Termo de Referência Nº ${escapeHtml(trNumber)}</h1>
    <ul class="meta-list">
      <li><strong>Órgão/Unidade:</strong> ${escapeHtml(TR_INSTITUTIONAL_DEFAULTS.organUnit)}</li>
      <li><strong>Unidade Gestora Executora (UGE):</strong> ${escapeHtml(TR_INSTITUTIONAL_DEFAULTS.ugeCode)}</li>
      <li><strong>Processo Administrativo (SEI-SP):</strong> ${escapeHtml(seiProcess)}</li>
      <li><strong>Dispensa Eletrônica nº:</strong> ${escapeHtml(dispensaNumber)}</li>
    </ul>
  </div>
  ${sectionsHtml}
</body>
</html>`
}

export function generateTrPlainText(
  trNumber: string,
  demand: EtpDocumentDemandInfo | null | undefined,
  sections: ResolvedTrSection[],
): string {
  const seiProcess = demand?.process_number || '-'
  const dispensaNumber = demand?.dispute_number || demand?.internal_process_number || trNumber

  const lines: string[] = [
    `TERMO DE REFERÊNCIA Nº ${trNumber}`,
    `Órgão/Unidade: ${TR_INSTITUTIONAL_DEFAULTS.organUnit}`,
    `UGE: ${TR_INSTITUTIONAL_DEFAULTS.ugeCode}`,
    `Processo Administrativo (SEI-SP): ${seiProcess}`,
    `Dispensa Eletrônica nº: ${dispensaNumber}`,
    '',
  ]

  for (const sec of sections) {
    lines.push(sec.title)
    lines.push(...sec.paragraphs)
    if (sec.table) {
      if (sec.table.rawPlainText) {
        lines.push(sec.table.rawPlainText)
      } else {
        lines.push(sec.table.headers.join(' | '))
        for (const row of sec.table.rows) {
          lines.push(row.join(' | '))
        }
      }
    }
    if (sec.afterTableParagraphs) {
      lines.push(...sec.afterTableParagraphs)
    }
    lines.push('')
  }

  return lines.join('\n')
}
