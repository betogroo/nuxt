import {
  DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES,
  SAMPLE_CLAUSE_TEXT,
} from '~/constants/contracting-notice-default-template'
import {
  CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS,
  CONTRACTING_NOTICE_SECTIONS,
  ME_EPP_PREFERENCE_OPTIONS,
  type ContractingNoticeSectionSourceType,
} from '~/constants/contracting-notice-sections'
import {
  contractingNoticeSectionsDataSchema,
  type ContractingNoticeSectionsData,
} from '~/schemas/forms/contracting-notice'
import { numberToPtBrCurrencyWords } from '~/utils/currencyWords'
import {
  areAllBidIntervalsConfigured,
  formatBidIntervalValue,
  formatReferencePriceValue,
  generateBidIntervalsTableHtml,
  generateBidIntervalsTableText,
  type DemandBidIntervalItem,
} from '~/utils/demandBidIntervalsTable'
import { formatCurrency } from '~/utils/formatters'
import { escapeHtml } from '~/utils/reportHtml'

export interface ContractingNoticeDemandInfo {
  id: string
  name: string
  type: 'consumption' | 'permanent' | string
  modality?: 'dispensation' | 'bidding' | string | null
  internal_process_number: string | null
  process_number: string | null
  dispute_number?: string | null
  bidding_notice_number?: string | null
  dispute_date?: string | null
}

export interface ContractingNoticeProductItem extends DemandBidIntervalItem {
  quantity: number
}

export interface ContractingNoticeTableData {
  headers: string[]
  rows: string[][]
  rawHtml?: string
  rawPlainText?: string
}

export interface ResolvedContractingNoticeSection {
  number: number
  key: string
  title: string
  sourceType: ContractingNoticeSectionSourceType
  isComplete: boolean
  paragraphs: string[]
  table?: ContractingNoticeTableData
  afterTableParagraphs?: string[]
}

export interface BuildContractingNoticeDocumentParams {
  noticeNumber: string
  issueDate?: string | null
  sectionsData?: unknown
  customTemplates?: Record<string, string> | null
  demand: ContractingNoticeDemandInfo | null | undefined
  products: ContractingNoticeProductItem[]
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

export function formatNoticeDateLongPtBr(isoDate: string | null | undefined): string {
  if (!isoDate) return '[dia] de [mês] de [ano]'
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return isoDate
  const year = match[1]!
  const monthIdx = Number(match[2]) - 1
  const day = Number(match[3])
  const monthName = PT_MONTHS[monthIdx] || match[2]!
  return `${day} de ${monthName} de ${year}`
}

export function formatIsoDateToBr(isoDate: string | null | undefined): string {
  if (!isoDate) return ''
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return isoDate
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function parseContractingNoticeSectionsData(raw: unknown): ContractingNoticeSectionsData {
  const parsed = contractingNoticeSectionsDataSchema.safeParse(
    raw && typeof raw === 'object' ? raw : {},
  )
  if (parsed.success) return parsed.data
  return {
    session_date: '',
    bidding_start_time: '08h00',
    bidding_end_time: '14h00',
    me_epp_preference: ME_EPP_PREFERENCE_OPTIONS[0].value,
    open_competition_items: '',
    include_sample_clause: false,
    qualification_deadline_hours: '2',
    commitment_withdrawal_days: '5',
    late_fine_percent: '0,5%',
    late_fine_max_days: '30',
    compensatory_fine_percent: '10%',
    contracting_email: '',
    competent_authority_name: '',
    overrides: {},
  }
}

export function interpolateContractingNoticeTemplate(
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

export function buildResolvedContractingNoticeSections(
  params: BuildContractingNoticeDocumentParams,
): ResolvedContractingNoticeSection[] {
  const { noticeNumber, issueDate, demand, products, customTemplates } = params
  const data = parseContractingNoticeSectionsData(params.sectionsData)

  const seiProcess = demand?.process_number || '[inserir nº do processo]'
  const isPermanent = demand?.type === 'permanent'
  const materialTypeLabel = isPermanent ? 'materiais permanentes' : 'materiais de consumo'

  const totalEstimated = products.reduce((acc, item) => {
    const qty = Number(item.quantity || 0)
    const unitPrice = Number(item.reference_price || 0)
    return acc + qty * unitPrice
  }, 0)

  const totalFormatted = formatCurrency(totalEstimated).replace(/^R\$\s*/, '')
  const totalInWords = numberToPtBrCurrencyWords(totalEstimated)

  const sessionDateDisplay = data.session_date.trim() || '[DD/MM/AAAA]'
  const startTimeDisplay = data.bidding_start_time.trim() || '[XXhXX]'
  const endTimeDisplay = data.bidding_end_time.trim() || '[XXhXX]'
  const meEppDisplay = data.me_epp_preference.trim() || ME_EPP_PREFERENCE_OPTIONS[0].value

  const openCompetitionClause = data.open_competition_items.trim()
    ? `\n• Para os itens ${data.open_competition_items.trim()}, a disputa será em cota de ampla concorrência.`
    : ''

  const sampleClause = data.include_sample_clause ? SAMPLE_CLAUSE_TEXT : ''

  const variables: Record<string, string> = {
    aviso_numero: noticeNumber || '[00000/202X]',
    processo_sei: seiProcess,
    tipo_material: materialTypeLabel,
    valor_total: totalFormatted,
    valor_extenso: totalInWords,
    data_sessao_publica: sessionDateDisplay,
    horario_inicio_lances: startTimeDisplay,
    horario_fim_lances: endTimeDisplay,
    preferencia_me_epp: meEppDisplay,
    clausula_ampla_concorrencia: openCompetitionClause,
    clausula_amostras: sampleClause,
    prazo_habilitacao_horas: data.qualification_deadline_hours.trim() || '2',
    prazo_retirada_empenho_dias: data.commitment_withdrawal_days.trim() || '5',
    multa_moratoria_percentual: data.late_fine_percent.trim() || '0,5%',
    multa_moratoria_limite_dias: data.late_fine_max_days.trim() || '30',
    multa_compensatoria_percentual: data.compensatory_fine_percent.trim() || '10%',
    email_setor_contratacoes:
      data.contracting_email.trim() || '[inserir e-mail do setor de contratações da Seccional]',
    data_extenso: formatNoticeDateLongPtBr(issueDate),
    autoridade_competente_nome:
      data.competent_authority_name.trim() ||
      '[Nome da Autoridade Competente / Delegado Seccional]',
  }

  const resolveTemplateParagraphs = (key: string): string[] => {
    const noticeOverride = data.overrides?.[key]
    if (noticeOverride && noticeOverride.trim().length > 0) {
      return splitParagraphs(interpolateContractingNoticeTemplate(noticeOverride, variables))
    }

    const globalCustom = customTemplates?.[key]
    if (globalCustom && globalCustom.trim().length > 0) {
      return splitParagraphs(interpolateContractingNoticeTemplate(globalCustom, variables))
    }

    const fallback = DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[key] || ''
    return splitParagraphs(interpolateContractingNoticeTemplate(fallback, variables))
  }

  const summaryTableRows: string[][] = [
    [
      'Objeto resumido',
      `Aquisição de ${materialTypeLabel} diversos, conforme condições, quantidades e exigências estabelecidas neste Aviso e em seus Anexos`,
    ],
    ['Valor Total Estimado', `R$ ${totalFormatted} (${totalInWords})`],
    ['Data da Sessão Pública', `Dia ${sessionDateDisplay}`],
    [
      'Horário da Fase de Lances',
      `Das ${startTimeDisplay} até ${endTimeDisplay} (horário oficial de Brasília/DF)`,
    ],
    ['Endereço Eletrônico', CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.portalDisplay],
    ['Preferência ME/EPP', meEppDisplay],
    ['Instrumento Contratual', CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.contractualInstrument],
  ]

  const bidIntervalsTableRows: string[][] = products.map((item, idx) => [
    String(idx + 1),
    item.product_name_snapshot || item.product?.name || 'Produto não identificado',
    formatReferencePriceValue(item.reference_price),
    formatBidIntervalValue(item),
  ])
  const bidIntervalsTableHtml = generateBidIntervalsTableHtml(products)
  const bidIntervalsTablePlainText = generateBidIntervalsTableText(products)

  return CONTRACTING_NOTICE_SECTIONS.map((def): ResolvedContractingNoticeSection => {
    switch (def.key) {
      case 'general_info':
        return {
          ...def,
          isComplete: Boolean(
            products.length > 0 &&
            data.session_date.trim() &&
            data.bidding_start_time.trim() &&
            data.bidding_end_time.trim(),
          ),
          paragraphs: resolveTemplateParagraphs(def.key),
          table: {
            headers: ['Campo', 'Especificação'],
            rows: summaryTableRows,
          },
          afterTableParagraphs: resolveTemplateParagraphs('general_info__after_table'),
        }

      case 'object_description':
        return {
          ...def,
          isComplete: products.length > 0,
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'bidding_phase':
        return {
          ...def,
          isComplete: areAllBidIntervalsConfigured(products),
          paragraphs: resolveTemplateParagraphs(def.key),
          table: {
            headers: ['Item', 'Nome', 'Valor de Referência', 'Intervalo entre lances'],
            rows: bidIntervalsTableRows,
            rawHtml: bidIntervalsTableHtml,
            rawPlainText: bidIntervalsTablePlainText,
          },
          afterTableParagraphs: resolveTemplateParagraphs('bidding_phase__after_table'),
        }

      case 'qualification':
        return {
          ...def,
          isComplete: Boolean(data.qualification_deadline_hours.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'contracting':
        return {
          ...def,
          isComplete: Boolean(data.commitment_withdrawal_days.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'infractions_and_sanctions':
        return {
          ...def,
          isComplete: Boolean(
            data.late_fine_percent.trim() &&
            data.late_fine_max_days.trim() &&
            data.compensatory_fine_percent.trim(),
          ),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'general_provisions':
        return {
          ...def,
          isComplete: Boolean(data.contracting_email.trim()),
          paragraphs: resolveTemplateParagraphs(def.key),
        }

      case 'signatures':
        return {
          ...def,
          isComplete: Boolean(data.competent_authority_name.trim()),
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

export function calculateContractingNoticeCompletion(sections: ResolvedContractingNoticeSection[]) {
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

export function generateContractingNoticeDocumentHtml(
  noticeNumber: string,
  demand: ContractingNoticeDemandInfo | null | undefined,
  sections: ResolvedContractingNoticeSection[],
): string {
  const seiProcess = demand?.process_number || '-'
  const isPermanent = demand?.type === 'permanent'
  const objectLabel = isPermanent
    ? 'Aquisição de materiais permanentes diversos'
    : 'Aquisição de materiais de consumo diversos'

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
          const rows = sec.table.rows
            .map(
              (r) =>
                `<tr>${r.map((c, idx) => `<td${idx === 0 ? ' class="field-col"' : ''}>${escapeHtml(c).replace(/\n/g, '<br />')}</td>`).join('')}</tr>`,
            )
            .join('')
          tableHtml = `<table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`
        }
      }
      const afterHtml = (sec.afterTableParagraphs || [])
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
        .join('')

      return `
        <section class="notice-section">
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
  <title>Aviso de Contratação Direta ${escapeHtml(noticeNumber)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 10.5pt; line-height: 1.5; margin: 0; padding: 0; }
    .doc-header { border-bottom: 2px solid #1e293b; padding-bottom: 12px; margin-bottom: 18px; }
    .doc-header h1 { font-size: 14pt; margin: 0 0 8px 0; text-align: center; text-transform: uppercase; }
    .meta-list { font-size: 9.5pt; color: #334155; margin: 6px 0 0 0; padding-left: 18px; }
    .notice-section { margin-bottom: 16px; }
    h2 { font-size: 11.5pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 14px 0 8px 0; color: #1e293b; page-break-after: avoid; }
    p { margin: 0 0 8px 0; text-align: justify; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 14px 0; font-size: 9.5pt; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #1e3a5f; color: #ffffff; font-weight: bold; }
    td.field-col { font-weight: bold; width: 32%; background: #f8fafc; }
  </style>
</head>
<body>
  <div class="doc-header">
    <h1>Aviso de Contratação Direta Nº ${escapeHtml(noticeNumber)}</h1>
    <ul class="meta-list">
      <li><strong>Processo Administrativo SEI-SP nº:</strong> ${escapeHtml(seiProcess)}</li>
      <li><strong>Contratante (UASG / UGE):</strong> ${escapeHtml(CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnitFull)}</li>
      <li><strong>Objeto:</strong> ${escapeHtml(objectLabel)}</li>
      <li><strong>Critério de Julgamento:</strong> ${escapeHtml(CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.judgmentCriterion)}</li>
      <li><strong>Regime de Execução:</strong> ${escapeHtml(CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.executionRegime)}</li>
      <li><strong>Forma de Realização:</strong> ${escapeHtml(CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.realizationForm)}</li>
      <li><strong>Legislação Aplicável:</strong> ${escapeHtml(CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.applicableLegislation)}</li>
    </ul>
  </div>
  ${sectionsHtml}
</body>
</html>`
}

export function generateContractingNoticePlainText(
  noticeNumber: string,
  demand: ContractingNoticeDemandInfo | null | undefined,
  sections: ResolvedContractingNoticeSection[],
): string {
  const seiProcess = demand?.process_number || '-'
  const isPermanent = demand?.type === 'permanent'
  const objectLabel = isPermanent
    ? 'Aquisição de materiais permanentes diversos'
    : 'Aquisição de materiais de consumo diversos'

  const lines: string[] = [
    `AVISO DE CONTRATAÇÃO DIRETA Nº ${noticeNumber}`,
    `Processo Administrativo SEI-SP nº: ${seiProcess}`,
    `Contratante (UASG / UGE): ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnitFull}`,
    `Objeto: ${objectLabel}`,
    `Critério de Julgamento: ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.judgmentCriterion}`,
    `Regime de Execução: ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.executionRegime}`,
    `Forma de Realização: ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.realizationForm}`,
    `Legislação Aplicável: ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.applicableLegislation}`,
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
