import type { Database } from '~/types/database.types'
import type { DemandRow } from '~/composables/useDemands'
import type { DemandProductRow } from '~/composables/useDemandProducts'
import type { CommitmentRow } from '~/composables/useCommitments'
import type { DemandItemExecutionStatus } from '~/constants/demand-item-status'
import { DEMAND_ITEM_EXECUTION_STATUS_LABELS } from '~/constants/demand-item-status'
import type { jsPDF } from 'jspdf'
import { getItemDisputeResult, getItemSubtotal } from '~/utils/bids'
import { normalizeSiafemNumber } from '~/schemas/forms/commitment'
import { downloadBlob } from '~/utils/download'
import { escapeCsvField } from '~/utils/reportCsv'
import { escapeHtml, printHtmlViaIframe } from '~/utils/reportHtml'
import { toSafeFilename } from '~/utils/reportFilename'
import {
  PDF_MARGIN_X_MM,
  PDF_PAGE_WIDTH_MM,
  appendPageFooters,
  createA4Doc,
} from '~/utils/reportPdf'
import {
  formatCnpj,
  formatDate,
  formatDateTime,
  formatCurrency,
  formatUnitPrice,
  formatDemandType,
  formatDemandModality,
} from '~/utils/formatters'
import { formatDemandStatus } from '~/utils/demandStatus'
import { resolveDemandBudgetCodes } from '~/constants/demand-budget'
import { resolveDemandYear } from '~/utils/demandYear'

export interface DisputeReportDemandInfo {
  id: string
  name: string
  type: string
  typeLabel: string
  modality?: string
  modalityLabel?: string
  status: string
  statusLabel: string
  processNumber: string
  internalProcessNumber: string
  biddingNoticeNumber: string
  disputeNumber: string
  disputeDate: string
  offerOpeningDate: string
  idPca: string
  siafemNumber: string
  workProgram: string
  ptres: string
}

export interface DisputeReportWinnerSupplier {
  id: string
  companyName: string
  cnpj: string
  cnpjFormatted: string
  email: string | null
  cellPhone: string | null
  landline: string | null
  address: string | null
  responsibleName: string | null
  isSimplesOptant: boolean
  hasBbAccount: string | null
}

export interface DisputeReportItem {
  id: string
  natureza: string
  itemBec: string
  especificacao: string
  unidadeBec: string
  qtd: number
  valorOfertado: number | null
  valorFinal: number | null
  outcome: 'winner' | 'failed' | 'deserted'
  outcomeLabel: string
}

export interface DisputeReportWinnerGroup {
  supplier: DisputeReportWinnerSupplier
  items: DisputeReportItem[]
  subtotalValorFinal: number
  totalItemsCount: number
}

export interface DisputeReportData {
  demandId: string
  demandName: string
  demand: DisputeReportDemandInfo
  winnerGroups: DisputeReportWinnerGroup[]
  nonWinnerItems: DisputeReportItem[]
  grandTotalValorFinal: number
  totalItemsCount: number
  winnersCount: number
  failedCount: number
  desertedCount: number
}

export interface DemandCommitmentReportItem {
  id: string
  itemBec: string
  description: string
  unit: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

export interface DemandCommitmentReportLiquidation {
  id: string
  liquidationNumber: string
  // CRITICAL / MANDATORY: Nenhuma data de emissão de NL é incluída
  isIrRetention: boolean
  irRetentionAmount: number | null
  isCancellation: boolean
  observation: string | null
}

export interface DemandCommitmentReportGroup {
  id: string
  commitmentNumber: string
  issueDate: string | null
  supplierName: string
  supplierCnpj: string
  supplierCnpjFormatted: string
  expenseNatureName: string | null
  status: string
  statusLabel: string
  totalAmount: number
  disbursementProgramNumber: string | null
  disbursementProgramPaidAt: string | null
  bankOrderNumber: string | null
  bankOrderPaidAt: string | null
  liquidations: DemandCommitmentReportLiquidation[]
  items: DemandCommitmentReportItem[]
}

export interface DemandCommitmentsReportData {
  demandId: string
  demandName: string
  processNumber: string
  internalProcessNumber: string
  biddingNoticeNumber: string
  status: string
  statusLabel: string
  commitments: DemandCommitmentReportGroup[]
  totalCommitmentsCount: number
  totalItemsCount: number
  totalCommittedAmount: number
  totalPaidAmount: number
  generatedAt: string
}

/**
 * Formats a numeric value into a Brazilian decimal string (e.g., "1234,56") for CSV.
 */
export function formatDecimalBr(value: number | null | undefined, decimals = 2): string {
  if (value == null || Number.isNaN(Number(value))) return '-'
  return Number(value).toFixed(decimals).replace('.', ',')
}

/**
 * Generates structured data for the dispute homologation report.
 * Items are ordered and grouped by WINNING SUPPLIER.
 */
export function generateDisputeReportData(
  demand: DemandRow | null | undefined,
  items: DemandProductRow[] | null | undefined,
): DisputeReportData {
  const demandId = demand?.id || ''
  const demandName = demand?.name || 'Demanda'
  const budget = resolveDemandBudgetCodes(demand)

  const demandInfo: DisputeReportDemandInfo = {
    id: demandId,
    name: demandName,
    type: demand?.type || '-',
    typeLabel: formatDemandType(demand?.type || ''),
    modality: demand?.modality || 'dispensation',
    modalityLabel: formatDemandModality(demand?.modality),
    status: demand?.status || '-',
    statusLabel: demand?.status ? formatDemandStatus(demand.status) : '-',
    processNumber: demand?.process_number || '-',
    internalProcessNumber: demand?.internal_process_number || '-',
    biddingNoticeNumber: demand?.bidding_notice_number || '-',
    disputeNumber: demand?.dispute_number || '-',
    disputeDate: formatDate(demand?.dispute_date),
    offerOpeningDate: formatDateTime(demand?.offer_opening_date),
    idPca: demand?.id_pca || '-',
    siafemNumber: demand?.siafem_number || '-',
    workProgram: budget.workProgram,
    ptres: budget.ptres,
  }

  if (!items || items.length === 0) {
    return {
      demandId,
      demandName,
      demand: demandInfo,
      winnerGroups: [],
      nonWinnerItems: [],
      grandTotalValorFinal: 0,
      totalItemsCount: 0,
      winnersCount: 0,
      failedCount: 0,
      desertedCount: 0,
    }
  }

  let winnersCount = 0
  let failedCount = 0
  let desertedCount = 0

  const winnerGroupsMap = new Map<
    string,
    { supplier: DisputeReportWinnerSupplier; items: DisputeReportItem[] }
  >()
  const nonWinnerItems: DisputeReportItem[] = []

  for (const item of items) {
    // 1. NATUREZA: expense nature code only
    const rawNatureza = item.product?.expense_natures?.id || item.product?.expense_nature_id || '-'
    const natureza = String(rawNatureza).trim() || '-'

    // 2. ITEM BEC: cat_bec numeric string or '-'
    const rawCatBec = item.product?.cat_bec
    const itemBec = rawCatBec != null ? String(rawCatBec) : '-'

    // 3. ESPECIFICAÇÃO: snapshot or product name
    const rawName = item.product_name_snapshot || item.product?.name || '-'
    const especificacao = String(rawName).trim() || '-'

    // 4. Unidade BEC: {code} - {name} from alias snapshot/record, fallback to unit snapshot/name
    const rawAliasCode = item.alias_code_snapshot ?? item.measurement_unit_aliases?.code ?? null
    const rawAliasName =
      item.alias_name_snapshot ||
      item.measurement_unit_aliases?.name ||
      item.unit_name_snapshot ||
      item.measurement_units?.name ||
      '-'
    const aliasName = String(rawAliasName).trim() || '-'
    const unidadeBec =
      rawAliasCode != null && aliasName !== '-' ? `${rawAliasCode} - ${aliasName}` : aliasName

    // 5. QTD: quantity
    const qtd = Number(item.quantity) || 1

    // 6 & 7. Dispute calculation
    const disputeRes = getItemDisputeResult(item)

    if (disputeRes.outcome === 'winner') {
      winnersCount++
      const valorOfertado = disputeRes.winningAmount ?? null
      const valorFinal =
        disputeRes.totalFinal ?? (valorOfertado != null ? valorOfertado * qtd : null)

      const repItem: DisputeReportItem = {
        id: item.id,
        natureza,
        itemBec,
        especificacao,
        unidadeBec,
        qtd,
        valorOfertado,
        valorFinal,
        outcome: 'winner',
        outcomeLabel: disputeRes.label,
      }

      // Winning supplier details (prioritize bid snapshot so historical demands preserve the name from the dispute date)
      const rawSupp = disputeRes.winningBid?.suppliers
      const supplierId = rawSupp?.id || 'unknown'
      const companyName =
        disputeRes.winningBid?.supplier_name_snapshot?.trim() ||
        rawSupp?.company_name ||
        disputeRes.winnerSupplierName ||
        'Fornecedor'
      const cnpj = rawSupp?.cnpj || ''
      const cnpjFormatted = formatCnpj(cnpj)

      if (!winnerGroupsMap.has(supplierId)) {
        winnerGroupsMap.set(supplierId, {
          supplier: {
            id: supplierId,
            companyName,
            cnpj,
            cnpjFormatted,
            email: rawSupp?.email || null,
            cellPhone: rawSupp?.cell_phone || null,
            landline: rawSupp?.landline || null,
            address: rawSupp?.address || null,
            responsibleName: rawSupp?.responsible_name || null,
            isSimplesOptant: Boolean(rawSupp?.is_simples_optant),
            hasBbAccount: rawSupp?.has_bb_account || null,
          },
          items: [],
        })
      }

      winnerGroupsMap.get(supplierId)!.items.push(repItem)
    } else {
      if (disputeRes.outcome === 'failed') {
        failedCount++
      } else {
        desertedCount++
      }

      nonWinnerItems.push({
        id: item.id,
        natureza,
        itemBec,
        especificacao,
        unidadeBec,
        qtd,
        valorOfertado: null,
        valorFinal: null,
        outcome: disputeRes.outcome,
        outcomeLabel: disputeRes.label,
      })
    }
  }

  // Build sorted winner groups
  const winnerGroups: DisputeReportWinnerGroup[] = []
  let grandTotalValorFinal = 0

  const sortedGroups = Array.from(winnerGroupsMap.values()).sort((a, b) => {
    return a.supplier.companyName.localeCompare(b.supplier.companyName, undefined, {
      sensitivity: 'base',
    })
  })

  for (const group of sortedGroups) {
    // Sort items inside supplier group: by itemBec ascending, then specification
    group.items.sort((a, b) => {
      if (a.itemBec !== b.itemBec) {
        return a.itemBec.localeCompare(b.itemBec, undefined, { numeric: true })
      }
      return a.especificacao.localeCompare(b.especificacao)
    })

    const subtotal = group.items.reduce((acc, curr) => acc + (curr.valorFinal || 0), 0)
    grandTotalValorFinal += subtotal

    winnerGroups.push({
      supplier: group.supplier,
      items: group.items,
      subtotalValorFinal: Number(subtotal.toFixed(2)),
      totalItemsCount: group.items.length,
    })
  }

  return {
    demandId,
    demandName,
    demand: demandInfo,
    winnerGroups,
    nonWinnerItems,
    grandTotalValorFinal: Number(grandTotalValorFinal.toFixed(2)),
    totalItemsCount: items.length,
    winnersCount,
    failedCount,
    desertedCount,
  }
}

/**
 * Generates the CSV string with UTF-8 BOM, semicolon delimiter, formatted decimals,
 * demand header metadata, winner supplier data, and subtotals.
 */
export function buildDisputeReportCsv(reportData: DisputeReportData): string {
  const lines: string[] = []

  // 1. Demand Header Metadata
  lines.push(
    [
      escapeCsvField('RELATÓRIO DE HOMOLOGAÇÃO DA DISPUTA'),
      escapeCsvField(reportData.demand.name),
    ].join(';'),
  )
  lines.push(
    [escapeCsvField('Nº Processo:'), escapeCsvField(reportData.demand.processNumber)].join(';'),
  )
  lines.push(
    [
      escapeCsvField('Nº Processo Interno:'),
      escapeCsvField(reportData.demand.internalProcessNumber),
    ].join(';'),
  )
  lines.push(
    [
      escapeCsvField('Nº Aviso de Contratação:'),
      escapeCsvField(reportData.demand.biddingNoticeNumber),
    ].join(';'),
  )
  lines.push(
    [escapeCsvField('Nº Disputa:'), escapeCsvField(reportData.demand.disputeNumber)].join(';'),
  )
  lines.push(
    [escapeCsvField('Data da Disputa:'), escapeCsvField(reportData.demand.disputeDate)].join(';'),
  )
  lines.push(
    [
      escapeCsvField('Abertura de Ofertas:'),
      escapeCsvField(reportData.demand.offerOpeningDate),
    ].join(';'),
  )
  lines.push([escapeCsvField('PCA:'), escapeCsvField(reportData.demand.idPca)].join(';'))
  lines.push(
    [escapeCsvField('Nº SIAFEM:'), escapeCsvField(reportData.demand.siafemNumber)].join(';'),
  )
  lines.push([escapeCsvField('Tipo:'), escapeCsvField(reportData.demand.typeLabel)].join(';'))
  lines.push(
    [
      escapeCsvField('Modalidade:'),
      escapeCsvField(reportData.demand.modalityLabel || 'Dispensa'),
    ].join(';'),
  )
  lines.push(
    [escapeCsvField('Programa de Trabalho:'), escapeCsvField(reportData.demand.workProgram)].join(
      ';',
    ),
  )
  lines.push([escapeCsvField('PTRES:'), escapeCsvField(reportData.demand.ptres)].join(';'))
  lines.push([escapeCsvField('Status:'), escapeCsvField(reportData.demand.statusLabel)].join(';'))
  lines.push('') // Blank line

  // Summary row
  lines.push(
    [
      escapeCsvField(`Total de Itens: ${reportData.totalItemsCount}`),
      escapeCsvField(`Vencedores: ${reportData.winnersCount}`),
      escapeCsvField(`Fracassados: ${reportData.failedCount}`),
      escapeCsvField(`Desertos: ${reportData.desertedCount}`),
      escapeCsvField(`Total Homologado: R$ ${formatDecimalBr(reportData.grandTotalValorFinal)}`),
    ].join(';'),
  )
  lines.push('') // Blank line

  const tableHeaders = [
    'NATUREZA',
    'ITEM BEC',
    'ESPECIFICAÇÃO',
    'Unidade BEC',
    'QTD',
    'Valor Ofertado',
    'Valor Final',
  ]

  // 2. Winner groups
  for (const group of reportData.winnerGroups) {
    const supp = group.supplier

    // Supplier Info Header
    lines.push([escapeCsvField(`FORNECEDOR VENCEDOR: ${supp.companyName}`)].join(';'))
    lines.push(
      [
        escapeCsvField(`CNPJ: ${supp.cnpjFormatted || '-'}`),
        escapeCsvField(`Responsável: ${supp.responsibleName || '-'}`),
        escapeCsvField(`Optante Simples: ${supp.isSimplesOptant ? 'Sim' : 'Não'}`),
        escapeCsvField(`Conta BB: ${supp.hasBbAccount || '-'}`),
      ].join(';'),
    )
    lines.push(
      [
        escapeCsvField(`E-mail: ${supp.email || '-'}`),
        escapeCsvField(`Celular: ${supp.cellPhone || '-'}`),
        escapeCsvField(`Fixo: ${supp.landline || '-'}`),
        escapeCsvField(`Endereço: ${supp.address || '-'}`),
      ].join(';'),
    )

    // Table header
    lines.push(tableHeaders.map(escapeCsvField).join(';'))

    // Items
    for (const item of group.items) {
      const valorOfertadoStr =
        item.valorOfertado != null ? formatDecimalBr(item.valorOfertado, 4) : item.outcomeLabel
      const valorFinalStr =
        item.valorFinal != null ? formatDecimalBr(item.valorFinal) : item.outcomeLabel

      const row = [
        escapeCsvField(item.natureza),
        escapeCsvField(item.itemBec),
        escapeCsvField(item.especificacao),
        escapeCsvField(item.unidadeBec),
        escapeCsvField(item.qtd),
        escapeCsvField(valorOfertadoStr),
        escapeCsvField(valorFinalStr),
      ]
      lines.push(row.join(';'))
    }

    // Subtotal row per supplier
    const subtotalRow = [
      escapeCsvField(`SUBTOTAL (${supp.companyName})`),
      escapeCsvField(''),
      escapeCsvField(''),
      escapeCsvField(''),
      escapeCsvField(''),
      escapeCsvField(''),
      escapeCsvField(formatDecimalBr(group.subtotalValorFinal)),
    ]
    lines.push(subtotalRow.join(';'))
    lines.push('') // Blank line between suppliers
  }

  // 3. Grand Total row
  const grandTotalRow = [
    escapeCsvField('TOTAL GERAL HOMOLOGADO DA DEMANDA'),
    escapeCsvField(''),
    escapeCsvField(''),
    escapeCsvField(''),
    escapeCsvField(''),
    escapeCsvField(''),
    escapeCsvField(formatDecimalBr(reportData.grandTotalValorFinal)),
  ]
  lines.push(grandTotalRow.join(';'))

  return '\uFEFF' + lines.join('\r\n')
}

/**
 * Builds a standalone, clean HTML document tailored for multi-page A4 PDF printing.
 */
export function buildDisputeReportHtml(reportData: DisputeReportData): string {
  const demand = reportData.demand
  const now = new Date().toLocaleString('pt-BR')

  const winnerGroupsHtml =
    reportData.winnerGroups.length === 0
      ? `<div style="padding: 24px; text-align: center; color: #64748b; font-style: italic;">Nenhum item vencedor homologado nesta demanda.</div>`
      : reportData.winnerGroups
          .map((group) => {
            const supp = group.supplier
            const contactDetails =
              [supp.cellPhone, supp.landline].filter(Boolean).join(' / ') || '-'
            const badgesHtml = [
              supp.isSimplesOptant
                ? `<span class="badge badge-success">Simples Nacional</span>`
                : '',
              supp.hasBbAccount
                ? `<span class="badge badge-info">Conta BB: ${escapeHtml(supp.hasBbAccount)}</span>`
                : '',
            ]
              .filter(Boolean)
              .join(' ')

            const rowsHtml = group.items
              .map(
                (item) => `
          <tr>
            <td>${escapeHtml(item.natureza)}</td>
            <td style="font-weight: 600;">${escapeHtml(item.itemBec)}</td>
            <td>${escapeHtml(item.especificacao)}</td>
            <td>${escapeHtml(item.unidadeBec)}</td>
            <td class="text-right" style="font-weight: 600;">${item.qtd}</td>
            <td class="text-right">${item.valorOfertado != null ? formatUnitPrice(item.valorOfertado) : '-'}</td>
            <td class="text-right" style="font-weight: 600;">${item.valorFinal != null ? formatCurrency(item.valorFinal) : '-'}</td>
          </tr>
        `,
              )
              .join('')

            return `
          <div class="supplier-block">
            <div class="supplier-header">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                <div style="font-size: 13px; font-weight: 700; color: #1e3a8a;">
                  ${escapeHtml(supp.companyName)}
                </div>
                <div>${badgesHtml}</div>
              </div>
              <div class="supplier-info-grid">
                <div><span class="label">CNPJ:</span> ${escapeHtml(supp.cnpjFormatted || '-')}</div>
                <div><span class="label">Responsável:</span> ${escapeHtml(supp.responsibleName || '-')}</div>
                <div><span class="label">E-mail:</span> ${escapeHtml(supp.email || '-')}</div>
                <div><span class="label">Telefone:</span> ${escapeHtml(contactDetails)}</div>
                ${supp.address ? `<div style="grid-column: span 4;"><span class="label">Endereço:</span> ${escapeHtml(supp.address)}</div>` : ''}
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 90px;">Natureza</th>
                  <th style="width: 80px;">Item BEC</th>
                  <th>Especificação</th>
                  <th style="width: 110px;">Unidade BEC</th>
                  <th class="text-right" style="width: 60px;">Qtd</th>
                  <th class="text-right" style="width: 100px;">Valor Ofertado</th>
                  <th class="text-right" style="width: 110px;">Valor Final</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
              <tfoot>
                <tr class="subtotal-row">
                  <td colspan="6" class="text-right">SUBTOTAL (${escapeHtml(supp.companyName)}):</td>
                  <td class="text-right text-primary">${formatCurrency(group.subtotalValorFinal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
          })
          .join('')

  const nonWinnersHtml =
    reportData.nonWinnerItems.length > 0
      ? `
    <div style="margin-top: 14px; page-break-inside: avoid;">
      <div style="font-size: 10.5px; font-weight: 700; color: #475569; margin-bottom: 6px;">
        Itens Não Homologados (Desertos / Fracassados) - ${reportData.nonWinnerItems.length} item(ns)
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 80px;">Item BEC</th>
            <th>Especificação</th>
            <th style="width: 90px;">Natureza</th>
            <th class="text-right" style="width: 60px;">Qtd</th>
            <th class="text-center" style="width: 100px;">Situação</th>
          </tr>
        </thead>
        <tbody>
          ${reportData.nonWinnerItems
            .map(
              (item) => `
            <tr>
              <td>${escapeHtml(item.itemBec)}</td>
              <td>${escapeHtml(item.especificacao)}</td>
              <td>${escapeHtml(item.natureza)}</td>
              <td class="text-right">${item.qtd}</td>
              <td class="text-center" style="font-weight: 600; color: ${item.outcome === 'failed' ? '#dc2626' : '#d97706'};">
                ${escapeHtml(item.outcomeLabel)}
              </td>
            </tr>
          `,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `
      : ''

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <title>Relatório de Homologação da Disputa - ${escapeHtml(demand.name)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 10mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 10px;
      line-height: 1.35;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #fff;
    }
    .header-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 12px;
      background: #f8fafc;
    }
    .demand-title {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 4px 0;
    }
    .demand-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px 12px;
      margin-top: 8px;
    }
    .label {
      font-size: 9px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
    }
    .value {
      font-size: 10.5px;
      font-weight: 500;
      color: #0f172a;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }
    .summary-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px 8px;
      text-align: center;
      background: #f8fafc;
    }
    .summary-label {
      font-size: 9px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
    }
    .summary-value {
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
    }
    .supplier-block {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      margin-bottom: 14px;
      page-break-inside: avoid;
      break-inside: avoid;
      overflow: hidden;
    }
    .supplier-header {
      background: #f1f5f9;
      padding: 8px 10px;
      border-bottom: 1px solid #cbd5e1;
    }
    .supplier-info-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px 8px;
      font-size: 9.5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
    }
    thead {
      display: table-header-group;
    }
    th {
      background: #f8fafc;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 8.5px;
      color: #475569;
      padding: 5px 8px;
      border-bottom: 1px solid #cbd5e1;
      text-align: left;
    }
    td {
      padding: 5px 8px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
    tr {
      page-break-inside: avoid;
    }
    .subtotal-row td {
      background: #f8fafc;
      font-weight: 700;
      border-top: 1px solid #cbd5e1;
      font-size: 10px;
    }
    .text-primary {
      color: #1e3a8a;
    }
    .text-success {
      color: #15803d;
    }
    .text-right {
      text-align: right;
    }
    .text-center {
      text-align: center;
    }
    .badge {
      display: inline-block;
      font-size: 8px;
      font-weight: 600;
      padding: 1px 5px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .badge-success {
      background: #dcfce7;
      color: #166534;
      border: 1px solid #bbf7d0;
    }
    .badge-info {
      background: #e0f2fe;
      color: #075985;
      border: 1px solid #bae6fd;
    }
    .grand-total-card {
      border: 2px solid #1e3a8a;
      background: #eff6ff;
      border-radius: 6px;
      padding: 8px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 700;
      color: #1e3a8a;
      margin-top: 10px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .footer {
      margin-top: 16px;
      font-size: 8.5px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #e2e8f0;
      padding-top: 6px;
    }
  </style>
</head>
<body>
  <div class="header-card">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <div>
        <div class="label">Relatório de Homologação da Disputa</div>
        <h1 class="demand-title">${escapeHtml(demand.name)}</h1>
      </div>
      <div>
        <span class="badge badge-info">${escapeHtml(demand.typeLabel)}</span>
        <span class="badge badge-info">${escapeHtml(demand.modalityLabel || 'Dispensa')}</span>
        <span class="badge badge-success">${escapeHtml(demand.statusLabel)}</span>
      </div>
    </div>
    <div class="demand-grid">
      <div><div class="label">Nº Processo</div><div class="value">${escapeHtml(demand.processNumber)}</div></div>
      <div><div class="label">Processo Interno</div><div class="value">${escapeHtml(demand.internalProcessNumber)}</div></div>
      <div><div class="label">Aviso Contratação</div><div class="value">${escapeHtml(demand.biddingNoticeNumber)}</div></div>
      <div><div class="label">Nº Disputa</div><div class="value">${escapeHtml(demand.disputeNumber)}</div></div>
      <div><div class="label">Data Disputa</div><div class="value">${escapeHtml(demand.disputeDate)}</div></div>
      <div><div class="label">Abertura Ofertas</div><div class="value">${escapeHtml(demand.offerOpeningDate)}</div></div>
      <div><div class="label">PCA</div><div class="value">${escapeHtml(demand.idPca)}</div></div>
      <div><div class="label">Nº SIAFEM</div><div class="value">${escapeHtml(demand.siafemNumber)}</div></div>
      <div><div class="label">Prog. Trabalho</div><div class="value">${escapeHtml(demand.workProgram)}</div></div>
      <div><div class="label">PTRES</div><div class="value">${escapeHtml(demand.ptres)}</div></div>
      <div><div class="label">Total Homologado</div><div class="value text-success" style="font-weight: 700;">${formatCurrency(reportData.grandTotalValorFinal)}</div></div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-card">
      <div class="summary-label">Total de Itens</div>
      <div class="summary-value">${reportData.totalItemsCount}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label" style="color: #15803d;">Vencedores</div>
      <div class="summary-value" style="color: #15803d;">${reportData.winnersCount}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label" style="color: #dc2626;">Fracassados</div>
      <div class="summary-value" style="color: #dc2626;">${reportData.failedCount}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label" style="color: #d97706;">Desertos</div>
      <div class="summary-value" style="color: #d97706;">${reportData.desertedCount}</div>
    </div>
  </div>

  ${winnerGroupsHtml}

  <div class="grand-total-card">
    <span>TOTAL GERAL HOMOLOGADO DA DISPUTA:</span>
    <span style="font-size: 15px;">${formatCurrency(reportData.grandTotalValorFinal)}</span>
  </div>

  ${nonWinnersHtml}

  <div class="footer">
    <span>Sistema de Gestão de Contratações - Relatório Oficial de Homologação</span>
    <span>Emissão: ${now}</span>
  </div>
</body>
</html>`
}

export const useDemandReports = () => {
  const { logAction } = useLogger()

  const fetchDemandsForClassSpending = async (): Promise<DemandWithClassProductsRow[]> => {
    const supabase = useSupabaseClient<Database>()
    const { data, error } = await supabase
      .from('demands')
      .select(
        'id, name, status, process_number, internal_process_number, dispute_date, created_at, deleted_at, demand_products(id, demand_id, product_id, quantity, commitment_number, execution_status, product_name_snapshot, product:products(id, name, cat_bec, cat_mat, product_class_id, product_classes(id, name), expense_nature_id, expense_natures(id, name)), demand_product_bids(id, supplier_id, supplier_name_snapshot, amount, status, created_at, suppliers(id, company_name, cnpj)))',
      )
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })

    if (error) {
      throw error
    }

    return (data || []) as unknown as DemandWithClassProductsRow[]
  }

  const exportDisputeReportToCsv = async (
    reportData: DisputeReportData,
    customFilename?: string,
  ): Promise<void> => {
    const csvContent = buildDisputeReportCsv(reportData)
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })

    const safeName = toSafeFilename(reportData.demandName, 'demanda')
    const filename = customFilename || `relatorio_disputa_${safeName}.csv`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_DEMAND_DISPUTE_REPORT_CSV',
      `Relatório de disputa da demanda "${reportData.demandName}" exportado para CSV.`,
    )
  }

  const printDisputeReport = async (reportData: DisputeReportData): Promise<void> => {
    const html = buildDisputeReportHtml(reportData)
    await printHtmlViaIframe(html)
    await logAction(
      'EXPORT_DEMAND_DISPUTE_REPORT_PDF',
      `Relatório de disputa da demanda "${reportData.demandName}" impresso/exportado para PDF.`,
    )
  }

  const exportDisputeReportToPdf = async (
    reportData: DisputeReportData,
    customFilename?: string,
  ): Promise<void> => {
    const doc = await buildDisputeReportPdfDoc(reportData)
    const blob = doc.output('blob')
    const safeName = toSafeFilename(reportData.demandName, 'demanda')
    const filename = customFilename || `relatorio_disputa_${safeName}.pdf`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_DEMAND_DISPUTE_REPORT_PDF',
      `Relatório de disputa da demanda "${reportData.demandName}" exportado para PDF vetorial pesquisável.`,
    )
  }

  const logPdfExport = async (demandName: string): Promise<void> => {
    await logAction(
      'EXPORT_DEMAND_DISPUTE_REPORT_PDF',
      `Relatório de disputa da demanda "${demandName}" impresso/exportado para PDF.`,
    )
  }

  const printClassSpendingReport = async (
    data: ClassSpendingReportData,
    includeItemsDetail = true,
  ): Promise<void> => {
    const html = buildClassSpendingReportHtml(data, includeItemsDetail)
    await printHtmlViaIframe(html)
    await logAction(
      'EXPORT_CLASS_SPENDING_REPORT_PDF',
      `Relatório de gastos por classe de produtos (exercício ${data.year}) impresso/exportado para PDF.`,
    )
  }

  const exportClassSpendingToPdf = async (
    data: ClassSpendingReportData,
    customFilename?: string,
  ): Promise<void> => {
    const doc = await buildClassSpendingReportPdfDoc(data)
    const blob = doc.output('blob')
    const filename = customFilename || `gastos_por_classe_${data.year}.pdf`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_CLASS_SPENDING_REPORT_PDF',
      `Relatório de gastos por classe de produtos (exercício ${data.year}) exportado para PDF vetorial.`,
    )
  }

  const exportClassSpendingToCsv = async (
    data: ClassSpendingReportData,
    customFilename?: string,
  ): Promise<void> => {
    const csvContent = buildClassSpendingReportCsv(data)
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const filename = customFilename || `gastos_por_classe_${data.year}.csv`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_CLASS_SPENDING_REPORT_CSV',
      `Relatório de gastos por classe de produtos (exercício ${data.year}) exportado para CSV.`,
    )
  }

  const printExpenseNatureSpendingReport = async (
    data: ExpenseNatureSpendingReportData,
    includeItemsDetail = true,
  ): Promise<void> => {
    const html = buildExpenseNatureSpendingReportHtml(data, includeItemsDetail)
    await printHtmlViaIframe(html)
    await logAction(
      'EXPORT_EXPENSE_NATURE_SPENDING_REPORT_PDF',
      `Relatório de gastos por natureza de despesa (exercício ${data.year}) impresso/exportado para PDF.`,
    )
  }

  const exportExpenseNatureSpendingToPdf = async (
    data: ExpenseNatureSpendingReportData,
    customFilename?: string,
  ): Promise<void> => {
    const doc = await buildExpenseNatureSpendingReportPdfDoc(data)
    const blob = doc.output('blob')
    const filename = customFilename || `gastos_por_natureza_despesa_${data.year}.pdf`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_EXPENSE_NATURE_SPENDING_REPORT_PDF',
      `Relatório de gastos por natureza de despesa (exercício ${data.year}) exportado para PDF vetorial.`,
    )
  }

  const exportExpenseNatureSpendingToCsv = async (
    data: ExpenseNatureSpendingReportData,
    customFilename?: string,
  ): Promise<void> => {
    const csvContent = buildExpenseNatureSpendingReportCsv(data)
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const filename = customFilename || `gastos_por_natureza_despesa_${data.year}.csv`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_EXPENSE_NATURE_SPENDING_REPORT_CSV',
      `Relatório de gastos por natureza de despesa (exercício ${data.year}) exportado para CSV.`,
    )
  }

  const printDemandCommitmentsReport = async (
    reportData: DemandCommitmentsReportData,
  ): Promise<void> => {
    const html = buildDemandCommitmentsReportHtml(reportData)
    await printHtmlViaIframe(html)
    await logAction(
      'EXPORT_DEMAND_COMMITMENTS_REPORT_PDF',
      `Relatório de empenhos da demanda "${reportData.demandName}" impresso/exportado para PDF.`,
    )
  }

  const exportDemandCommitmentsReportToCsv = async (
    reportData: DemandCommitmentsReportData,
    customFilename?: string,
  ): Promise<void> => {
    const csvContent = buildDemandCommitmentsReportCsv(reportData)
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const safeName = toSafeFilename(reportData.demandName, 'demanda')
    const filename = customFilename || `relatorio_empenhos_${safeName}.csv`

    downloadBlob(blob, filename)

    await logAction(
      'EXPORT_DEMAND_COMMITMENTS_REPORT_CSV',
      `Relatório de empenhos da demanda "${reportData.demandName}" exportado para CSV.`,
    )
  }

  return {
    fetchDemandsForClassSpending,
    generateDisputeReportData,
    buildDisputeReportCsv,
    buildDisputeReportHtml,
    buildDisputeReportPdfDoc,
    exportDisputeReportToCsv,
    exportDisputeReportToPdf,
    printDisputeReport,
    logPdfExport,
    resolveDemandYear,
    hasItemCommitmentIssued,
    calculateClassSpendingByYear,
    buildClassSpendingReportHtml,
    buildClassSpendingReportCsv,
    buildClassSpendingReportPdfDoc,
    printClassSpendingReport,
    exportClassSpendingToPdf,
    exportClassSpendingToCsv,
    calculateExpenseNatureSpendingByYear,
    buildExpenseNatureSpendingReportHtml,
    buildExpenseNatureSpendingReportCsv,
    buildExpenseNatureSpendingReportPdfDoc,
    printExpenseNatureSpendingReport,
    exportExpenseNatureSpendingToPdf,
    exportExpenseNatureSpendingToCsv,
    generateDemandCommitmentsReportData,
    buildDemandCommitmentsReportHtml,
    buildDemandCommitmentsReportCsv,
    printDemandCommitmentsReport,
    exportDemandCommitmentsReportToCsv,
  }
}

/**
 * Generates a vector PDF document using jsPDF & jspdf-autotable.
 * Every piece of text is rendered as selectable/searchable native PDF text vectors.
 */
export async function buildDisputeReportPdfDoc(reportData: DisputeReportData): Promise<jsPDF> {
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = await createA4Doc()

  const pageWidth = PDF_PAGE_WIDTH_MM
  const marginX = PDF_MARGIN_X_MM
  const usableWidth = pageWidth - marginX * 2

  // 1. Accent header bar
  doc.setFillColor(30, 58, 138)
  doc.rect(marginX, 12, usableWidth, 2.5, 'F')

  // 2. Title & demand name
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(30, 58, 138)
  doc.text('RELATÓRIO DE HOMOLOGAÇÃO DA DISPUTA', marginX, 20)

  doc.setFontSize(10)
  doc.setTextColor(31, 41, 55)
  doc.text(reportData.demand.name || 'Demanda', marginX, 25.5)

  // Status & Type labels on right
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  const metaText = `Tipo: ${reportData.demand.typeLabel}   |   Modalidade: ${reportData.demand.modalityLabel || 'Dispensa'}   |   Situação: ${reportData.demand.statusLabel}`
  doc.text(metaText, pageWidth - marginX, 20, { align: 'right' })

  // 3. Metadata Table
  autoTable(doc, {
    startY: 28,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: [31, 41, 55],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 26, fillColor: [248, 250, 252] },
      1: { cellWidth: 65 },
      2: { fontStyle: 'bold', cellWidth: 26, fillColor: [248, 250, 252] },
      3: { cellWidth: 65 },
    },
    body: [
      [
        'Nº Processo:',
        reportData.demand.processNumber || '-',
        'Processo Interno:',
        reportData.demand.internalProcessNumber || '-',
      ],
      [
        'Aviso Licitação:',
        reportData.demand.biddingNoticeNumber || '-',
        'Nº da Disputa:',
        reportData.demand.disputeNumber || '-',
      ],
      [
        'Data da Disputa:',
        reportData.demand.disputeDate || '-',
        'Abertura Propostas:',
        reportData.demand.offerOpeningDate || '-',
      ],
      [
        'ID PCA:',
        reportData.demand.idPca || '-',
        'Nº SIAFEM:',
        reportData.demand.siafemNumber || '-',
      ],
      [
        'Prog. Trabalho:',
        reportData.demand.workProgram || '-',
        'PTRES:',
        reportData.demand.ptres || '-',
      ],
    ],
  })

  // 4. Summary metrics strip
  const summaryY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2.5
  autoTable(doc, {
    startY: summaryY,
    margin: { left: marginX, right: marginX },
    theme: 'plain',
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: 'center', fillColor: [241, 245, 249], textColor: [15, 23, 42] },
      1: {
        halign: 'center',
        fillColor: [236, 253, 245],
        textColor: [4, 120, 87],
        fontStyle: 'bold',
      },
      2: { halign: 'center', fillColor: [254, 242, 242], textColor: [185, 28, 28] },
      3: { halign: 'center', fillColor: [254, 242, 242], textColor: [185, 28, 28] },
      4: {
        halign: 'right',
        fillColor: [240, 253, 244],
        textColor: [21, 128, 61],
        fontStyle: 'bold',
      },
    },
    body: [
      [
        `Total de Itens: ${reportData.totalItemsCount}`,
        `Homologados: ${reportData.winnersCount}`,
        `Fracassados: ${reportData.failedCount}`,
        `Desertos: ${reportData.desertedCount}`,
        `Total Homologado: ${formatCurrency(reportData.grandTotalValorFinal)}`,
      ],
    ],
  })

  let currentY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3.5

  // 5. Winner Groups
  if (reportData.winnerGroups.length > 0) {
    for (let i = 0; i < reportData.winnerGroups.length; i++) {
      const group = reportData.winnerGroups[i]
      const supp = group.supplier
      const telStr =
        [
          supp.cellPhone ? `Cel: ${supp.cellPhone}` : '',
          supp.landline ? `Fixo: ${supp.landline}` : '',
        ]
          .filter(Boolean)
          .join(' / ') || '-'

      if (currentY > 235) {
        doc.addPage()
        currentY = 16
      }

      // Supplier Info Card
      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        theme: 'grid',
        styles: {
          fontSize: 7.5,
          cellPadding: 1.8,
          textColor: [31, 41, 55],
          lineColor: [191, 219, 254],
          lineWidth: 0.2,
        },
        head: [
          [
            {
              content: `FORNECEDOR VENCEDOR #${i + 1}: ${supp.companyName.toUpperCase()} — CNPJ: ${supp.cnpjFormatted}`,
              colSpan: 4,
              styles: {
                fillColor: [30, 58, 138],
                textColor: [255, 255, 255],
                fontStyle: 'bold',
                fontSize: 8,
                cellPadding: 2,
              },
            },
          ],
        ],
        body: [
          [
            {
              content: 'Responsável:',
              styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 24 },
            },
            { content: supp.responsibleName || '-', styles: { cellWidth: 67 } },
            {
              content: 'E-mail:',
              styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 20 },
            },
            { content: supp.email || '-', styles: { cellWidth: 71 } },
          ],
          [
            {
              content: 'Telefones:',
              styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 24 },
            },
            { content: telStr, styles: { cellWidth: 67 } },
            {
              content: 'Endereço:',
              styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 20 },
            },
            { content: supp.address || '-', styles: { cellWidth: 71 } },
          ],
          [
            {
              content: 'Optante Simples:',
              styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 24 },
            },
            { content: supp.isSimplesOptant ? 'Sim' : 'Não', styles: { cellWidth: 67 } },
            {
              content: 'Conta BB:',
              styles: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 20 },
            },
            { content: supp.hasBbAccount || '-', styles: { cellWidth: 71 } },
          ],
        ],
      })

      currentY =
        (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 1.2

      // Items Won Table
      const itemsBody = group.items.map((item) => [
        item.itemBec || '-',
        item.natureza || '-',
        item.especificacao || '-',
        item.unidadeBec || '-',
        String(item.qtd),
        formatUnitPrice(item.valorOfertado),
        formatCurrency(item.valorFinal),
      ])

      autoTable(doc, {
        startY: currentY,
        margin: { left: marginX, right: marginX },
        theme: 'striped',
        styles: {
          fontSize: 7.5,
          cellPadding: 1.8,
          textColor: [31, 41, 55],
          lineColor: [226, 232, 240],
          lineWidth: 0.15,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [51, 65, 85],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.5,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 16, fontStyle: 'bold' },
          1: { cellWidth: 18 },
          2: { cellWidth: 72 },
          3: { cellWidth: 26 },
          4: { cellWidth: 12, halign: 'right' },
          5: { cellWidth: 19, halign: 'right' },
          6: { cellWidth: 19, halign: 'right', fontStyle: 'bold' },
        },
        head: [
          [
            'Item BEC',
            'Natureza',
            'Especificação do Item',
            'Unidade',
            'Qtd',
            'Unitário',
            'Valor Total',
          ],
        ],
        body: itemsBody,
        foot: [
          [
            {
              content: `SUBTOTAL (${supp.companyName}):`,
              colSpan: 6,
              styles: {
                halign: 'right',
                fontStyle: 'bold',
                fillColor: [241, 245, 249],
                textColor: [15, 23, 42],
              },
            },
            {
              content: formatCurrency(group.subtotalValorFinal),
              styles: {
                halign: 'right',
                fontStyle: 'bold',
                fillColor: [241, 245, 249],
                textColor: [15, 23, 42],
              },
            },
          ],
        ],
      })

      currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
    }

    // Grand Total Box
    if (currentY > 260) {
      doc.addPage()
      currentY = 16
    }

    autoTable(doc, {
      startY: currentY,
      margin: { left: marginX, right: marginX },
      theme: 'plain',
      styles: {
        cellPadding: 2.5,
      },
      body: [
        [
          {
            content: 'TOTAL GERAL HOMOLOGADO DA DISPUTA:',
            styles: {
              fillColor: [240, 253, 244],
              textColor: [21, 128, 61],
              fontStyle: 'bold',
              fontSize: 9,
              halign: 'right',
              cellWidth: 140,
            },
          },
          {
            content: formatCurrency(reportData.grandTotalValorFinal),
            styles: {
              fillColor: [240, 253, 244],
              textColor: [21, 128, 61],
              fontStyle: 'bold',
              fontSize: 10,
              halign: 'right',
              cellWidth: 42,
            },
          },
        ],
      ],
    })

    currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
  }

  // 6. Non-Winner Items
  if (reportData.nonWinnerItems.length > 0) {
    if (currentY > 240) {
      doc.addPage()
      currentY = 16
    }

    autoTable(doc, {
      startY: currentY,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 1.8,
        textColor: [71, 85, 105],
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [100, 116, 139],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      columnStyles: {
        0: { cellWidth: 18, fontStyle: 'bold' },
        1: { cellWidth: 20 },
        2: { cellWidth: 84 },
        3: { cellWidth: 30 },
        4: { cellWidth: 12, halign: 'right' },
        5: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      },
      head: [['Item BEC', 'Natureza', 'Especificação', 'Unidade', 'Qtd', 'Situação']],
      body: reportData.nonWinnerItems.map((item) => [
        item.itemBec || '-',
        item.natureza || '-',
        item.especificacao || '-',
        item.unidadeBec || '-',
        String(item.qtd),
        item.outcomeLabel,
      ]),
    })
  }

  // 7. Footers on every page
  appendPageFooters(
    doc,
    'Sistema de Gestão de Contratações - Relatório Oficial de Homologação',
    `Emissão: ${formatDateTime(new Date())}`,
  )

  return doc
}

// ============================================================================
// ANNUAL PRODUCT CLASS SPENDING CALCULATION & REPORTS
// ============================================================================

export interface ClassSpendingCommittedItem {
  demandId: string
  demandName: string
  processNumber: string
  internalProcessNumber: string
  disputeDate: string
  itemId: string
  productName: string
  catBec: string
  quantity: number
  winningUnitPrice: number
  totalFinal: number
  winnerSupplierName: string
  commitmentNumber: string
  executionStatus: string
  executionStatusLabel: string
}

export interface ClassSpendingSummaryItem {
  classId: string
  className: string
  itemsCount: number
  demandsCount: number
  accumulatedSpent: number
  ceilingAmount: number
  remainingBalance: number
  usagePercentage: number
  isExceeded: boolean
  committedItems: ClassSpendingCommittedItem[]
}

export interface ClassSpendingReportData {
  year: number
  ceilingAmount: number
  isCeilingConfigured: boolean
  generatedAt: string
  classes: ClassSpendingSummaryItem[]
  totalClassesWithCommitment: number
  totalCommittedItems: number
  grandTotalSpent: number
}

export interface ExpenseNatureSpendingSummaryItem {
  natureId: string
  natureName: string
  itemsCount: number
  demandsCount: number
  accumulatedSpent: number
  sharePercentage: number
  committedItems: ClassSpendingCommittedItem[]
}

export interface ExpenseNatureSpendingReportData {
  year: number
  generatedAt: string
  natures: ExpenseNatureSpendingSummaryItem[]
  totalNaturesWithCommitment: number
  totalCommittedItems: number
  grandTotalSpent: number
}

export type DemandWithClassProductsRow = Pick<
  DemandRow,
  | 'id'
  | 'name'
  | 'status'
  | 'process_number'
  | 'internal_process_number'
  | 'dispute_date'
  | 'created_at'
  | 'deleted_at'
> & {
  demand_products?: DemandProductRow[] | null
}

export const COMMITTED_EXECUTION_STATUSES: DemandItemExecutionStatus[] = [
  'commitment_issued',
  'commitment_sent',
  'commitment_confirmed',
  'shipped',
  'delivered',
  'bank_order_issued',
  'commitment_published',
  'completed',
]

/**
 * Checks whether a demand item has an issued commitment ("empenho emitido").
 * True when `commitment_number` is non-empty OR `execution_status` is at or past `commitment_issued`.
 */
export function hasItemCommitmentIssued(
  item: Pick<DemandProductRow, 'commitment_number' | 'execution_status'>,
): boolean {
  if (item.execution_status === 'cancelled') {
    return false
  }
  if (item.commitment_number && String(item.commitment_number).trim().length > 0) {
    return true
  }
  if (
    item.execution_status &&
    COMMITTED_EXECUTION_STATUSES.includes(item.execution_status as DemandItemExecutionStatus)
  ) {
    return true
  }
  return false
}

/**
 * Calculates the total spent per product class in a given year, considering:
 * - Only active (non-deleted, non-cancelled) demands belonging to `year`
 * - Only items with an issued commitment (`hasItemCommitmentIssued`)
 * - The dispute result value (`getItemDisputeResult(item).totalFinal`)
 * - Shows ONLY product classes that have at least one committed item with a winning dispute result
 */
export function calculateClassSpendingByYear(params: {
  demands: DemandWithClassProductsRow[] | null | undefined
  year: number
  ceilingAmount: number
  isCeilingConfigured?: boolean
}): ClassSpendingReportData {
  const { demands, year, ceilingAmount, isCeilingConfigured = true } = params

  const normalizedCeiling = Number(Number(ceilingAmount || 0).toFixed(2))
  const generatedAt = formatDateTime(new Date())

  if (!demands || demands.length === 0) {
    return {
      year,
      ceilingAmount: normalizedCeiling,
      isCeilingConfigured,
      generatedAt,
      classes: [],
      totalClassesWithCommitment: 0,
      totalCommittedItems: 0,
      grandTotalSpent: 0,
    }
  }

  const classMap = new Map<
    string,
    {
      classId: string
      className: string
      demandIds: Set<string>
      accumulatedSpent: number
      committedItems: ClassSpendingCommittedItem[]
    }
  >()

  let totalCommittedItems = 0
  let grandTotalSpent = 0

  for (const demand of demands) {
    if (demand.deleted_at || demand.status === 'cancelled') continue
    if (resolveDemandYear(demand) !== year) continue

    const items = demand.demand_products || []
    for (const item of items) {
      if (!hasItemCommitmentIssued(item)) continue

      const disputeRes = getItemDisputeResult(item)
      if (
        disputeRes.outcome !== 'winner' ||
        disputeRes.totalFinal == null ||
        disputeRes.totalFinal <= 0
      ) {
        continue
      }

      const rawClassId =
        item.product?.product_classes?.id || item.product?.product_class_id || 'SEM_CLASSE'
      const classId = String(rawClassId).trim() || 'SEM_CLASSE'
      const rawClassName = item.product?.product_classes?.name || 'Sem Classe Vinculada'
      const className = String(rawClassName).trim() || 'Sem Classe Vinculada'

      const quantity = Number(item.quantity) || 1
      const winningUnitPrice = Number(disputeRes.winningAmount || 0)
      const totalFinal = Number(disputeRes.totalFinal.toFixed(2))

      const rawStatus = (item.execution_status || 'commitment_issued') as DemandItemExecutionStatus
      const executionStatusLabel =
        DEMAND_ITEM_EXECUTION_STATUS_LABELS[rawStatus] || 'Empenho Emitido'

      const committedItem: ClassSpendingCommittedItem = {
        demandId: demand.id,
        demandName: demand.name || 'Demanda',
        processNumber: demand.process_number || '-',
        internalProcessNumber: demand.internal_process_number || '-',
        disputeDate: formatDate(demand.dispute_date),
        itemId: item.id,
        productName: item.product_name_snapshot || item.product?.name || '-',
        catBec: item.product?.cat_bec != null ? String(item.product.cat_bec) : '-',
        quantity,
        winningUnitPrice,
        totalFinal,
        winnerSupplierName:
          disputeRes.winningBid?.supplier_name_snapshot?.trim() ||
          disputeRes.winningBid?.suppliers?.company_name ||
          disputeRes.winnerSupplierName ||
          'Fornecedor Homologado',
        commitmentNumber: item.commitment_number?.trim() || 'Emitido (S/N)',
        executionStatus: rawStatus,
        executionStatusLabel,
      }

      if (!classMap.has(classId)) {
        classMap.set(classId, {
          classId,
          className,
          demandIds: new Set<string>(),
          accumulatedSpent: 0,
          committedItems: [],
        })
      }

      const entry = classMap.get(classId)!
      entry.demandIds.add(demand.id)
      entry.accumulatedSpent += totalFinal
      entry.committedItems.push(committedItem)

      totalCommittedItems++
      grandTotalSpent += totalFinal
    }
  }

  const classes: ClassSpendingSummaryItem[] = Array.from(classMap.values())
    .filter((entry) => entry.committedItems.length > 0)
    .map((entry) => {
      const accumulatedSpent = Number(entry.accumulatedSpent.toFixed(2))
      const remainingBalance = Number((normalizedCeiling - accumulatedSpent).toFixed(2))
      const usagePercentage =
        normalizedCeiling > 0
          ? Number(((accumulatedSpent / normalizedCeiling) * 100).toFixed(2))
          : 0

      return {
        classId: entry.classId,
        className: entry.className,
        itemsCount: entry.committedItems.length,
        demandsCount: entry.demandIds.size,
        accumulatedSpent,
        ceilingAmount: normalizedCeiling,
        remainingBalance,
        usagePercentage,
        isExceeded: remainingBalance < 0,
        committedItems: entry.committedItems,
      }
    })
    .sort((a, b) => {
      if (b.accumulatedSpent !== a.accumulatedSpent) {
        return b.accumulatedSpent - a.accumulatedSpent
      }
      return a.classId.localeCompare(b.classId, undefined, { numeric: true })
    })

  return {
    year,
    ceilingAmount: normalizedCeiling,
    isCeilingConfigured,
    generatedAt,
    classes,
    totalClassesWithCommitment: classes.length,
    totalCommittedItems,
    grandTotalSpent: Number(grandTotalSpent.toFixed(2)),
  }
}

/**
 * Generates CSV string for the Annual Product Class Spending report.
 */
export function buildClassSpendingReportCsv(data: ClassSpendingReportData): string {
  const lines: string[] = []

  lines.push(
    [
      escapeCsvField('RELATÓRIO ANUAL DE GASTOS POR CLASSE DE PRODUTOS (EMPENHOS EMITIDOS)'),
      escapeCsvField(`Exercício ${data.year}`),
    ].join(';'),
  )
  lines.push(
    [
      escapeCsvField('Teto Anual por Classe:'),
      escapeCsvField(`R$ ${formatDecimalBr(data.ceilingAmount)}`),
      escapeCsvField('Data de Apuração:'),
      escapeCsvField(data.generatedAt),
    ].join(';'),
  )
  lines.push(
    [
      escapeCsvField(`Classes com Empenho Emitido: ${data.totalClassesWithCommitment}`),
      escapeCsvField(`Itens Empenhados: ${data.totalCommittedItems}`),
      escapeCsvField(`Acumulado Geral no Ano: R$ ${formatDecimalBr(data.grandTotalSpent)}`),
    ].join(';'),
  )
  lines.push('')

  const headers = [
    'Código da Classe',
    'Nome da Classe',
    'Qtd Demandas',
    'Itens Empenhados',
    'Teto Anual da Classe (R$)',
    'Acumulado Gasto no Ano (R$)',
    'Saldo até a Data (R$)',
    '% Utilizado',
  ]
  lines.push(headers.map(escapeCsvField).join(';'))

  for (const cls of data.classes) {
    lines.push(
      [
        escapeCsvField(cls.classId),
        escapeCsvField(cls.className),
        escapeCsvField(cls.demandsCount),
        escapeCsvField(cls.itemsCount),
        escapeCsvField(formatDecimalBr(cls.ceilingAmount)),
        escapeCsvField(formatDecimalBr(cls.accumulatedSpent)),
        escapeCsvField(formatDecimalBr(cls.remainingBalance)),
        escapeCsvField(`${formatDecimalBr(cls.usagePercentage)}%`),
      ].join(';'),
    )
  }

  lines.push('')
  lines.push(
    [
      escapeCsvField('TOTAL ACUMULADO GASTO NO ANO'),
      escapeCsvField(''),
      escapeCsvField(''),
      escapeCsvField(data.totalCommittedItems),
      escapeCsvField(''),
      escapeCsvField(formatDecimalBr(data.grandTotalSpent)),
      escapeCsvField(''),
      escapeCsvField(''),
    ].join(';'),
  )

  return '\uFEFF' + lines.join('\r\n')
}

/**
 * Generates standalone A4 HTML for printing the Annual Product Class Spending report.
 */
export function buildClassSpendingReportHtml(
  data: ClassSpendingReportData,
  includeItemsDetail = true,
): string {
  const summaryRowsHtml =
    data.classes.length === 0
      ? `<tr><td colspan="7" class="text-center" style="padding: 18px; color: #64748b;">Nenhuma classe com empenho emitido encontrada para o exercício de ${data.year}.</td></tr>`
      : data.classes
          .map((cls) => {
            const balanceColor = cls.isExceeded
              ? '#dc2626'
              : cls.usagePercentage >= 80
                ? '#d97706'
                : '#15803d'
            return `
          <tr>
            <td style="font-weight: 700; color: #1e3a8a;">${escapeHtml(cls.classId)}</td>
            <td style="font-weight: 600;">${escapeHtml(cls.className)}</td>
            <td class="text-center">${cls.itemsCount} (${cls.demandsCount} proc.)</td>
            <td class="text-right">${formatCurrency(cls.ceilingAmount)}</td>
            <td class="text-right" style="font-weight: 700;">${formatCurrency(cls.accumulatedSpent)}</td>
            <td class="text-right" style="font-weight: 700; color: ${balanceColor};">${formatCurrency(cls.remainingBalance)}</td>
            <td class="text-right" style="font-weight: 600; color: ${balanceColor};">${formatDecimalBr(cls.usagePercentage)}%</td>
          </tr>
        `
          })
          .join('')

  const detailsHtml =
    includeItemsDetail && data.classes.length > 0
      ? `
      <div style="margin-top: 18px;">
        <div style="font-size: 12px; font-weight: 700; color: #1e3a8a; margin-bottom: 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">
          Detalhamento dos Empenhos Emitidos por Classe (Resultado da Disputa)
        </div>
        ${data.classes
          .map(
            (cls) => `
          <div class="class-block">
            <div class="class-block-header">
              <div>
                <strong>Classe ${escapeHtml(cls.classId)}</strong> — ${escapeHtml(cls.className)}
              </div>
              <div>
                Acumulado: <strong>${formatCurrency(cls.accumulatedSpent)}</strong> |
                Saldo até a data: <strong style="color: ${cls.isExceeded ? '#dc2626' : '#15803d'};">${formatCurrency(cls.remainingBalance)}</strong>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 110px;">Processo / Demanda</th>
                  <th style="width: 90px;">Nº Empenho</th>
                  <th>Produto / Item BEC</th>
                  <th style="width: 130px;">Fornecedor Vencedor</th>
                  <th class="text-right" style="width: 45px;">Qtd</th>
                  <th class="text-right" style="width: 80px;">Vl. Disputa</th>
                  <th class="text-right" style="width: 90px;">Total Item</th>
                </tr>
              </thead>
              <tbody>
                ${cls.committedItems
                  .map(
                    (it) => `
                  <tr>
                    <td>
                      <div style="font-weight: 600;">${escapeHtml(it.processNumber !== '-' ? it.processNumber : it.internalProcessNumber)}</div>
                      <div style="font-size: 8.5px; color: #64748b;">${escapeHtml(it.demandName)}</div>
                    </td>
                    <td>
                      <div style="font-weight: 600;">${escapeHtml(it.commitmentNumber)}</div>
                      <div style="font-size: 8px; color: #475569;">${escapeHtml(it.executionStatusLabel)}</div>
                    </td>
                    <td>
                      <div style="font-weight: 500;">${escapeHtml(it.productName)}</div>
                      <div style="font-size: 8px; color: #64748b;">CATBEC: ${escapeHtml(it.catBec)}</div>
                    </td>
                    <td>${escapeHtml(it.winnerSupplierName)}</td>
                    <td class="text-right">${it.quantity}</td>
                    <td class="text-right">${formatUnitPrice(it.winningUnitPrice)}</td>
                    <td class="text-right" style="font-weight: 600;">${formatCurrency(it.totalFinal)}</td>
                  </tr>
                `,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `,
          )
          .join('')}
      </div>
    `
      : ''

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <title>Relatório de Gastos por Classe de Produtos - Exercício ${data.year}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 10mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 10px;
      line-height: 1.35;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #fff;
    }
    .header-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 12px;
      background: #f8fafc;
    }
    .report-title {
      font-size: 14px;
      font-weight: 700;
      color: #1e3a8a;
      margin: 0 0 4px 0;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }
    .summary-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px 8px;
      text-align: center;
      background: #f8fafc;
    }
    .summary-label {
      font-size: 8.5px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
    }
    .summary-value {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
    }
    thead {
      display: table-header-group;
    }
    th {
      background: #f1f5f9;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 8.5px;
      color: #334155;
      padding: 6px 8px;
      border-bottom: 1px solid #cbd5e1;
      text-align: left;
    }
    td {
      padding: 5px 8px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    tr {
      page-break-inside: avoid;
    }
    .text-right {
      text-align: right;
    }
    .text-center {
      text-align: center;
    }
    .class-block {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      margin-bottom: 12px;
      page-break-inside: avoid;
      break-inside: avoid;
      overflow: hidden;
    }
    .class-block-header {
      background: #f8fafc;
      padding: 6px 10px;
      border-bottom: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
    }
    .footer {
      margin-top: 16px;
      font-size: 8.5px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #e2e8f0;
      padding-top: 6px;
    }
  </style>
</head>
<body>
  <div class="header-card">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <div>
        <div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase;">
          Controle Orçamentário de Licitações e Dispensas
        </div>
        <h1 class="report-title">Relatório de Gastos por Classe de Produtos — Exercício ${data.year}</h1>
        <div style="font-size: 9.5px; color: #475569;">
          Critério: Classes com Empenho Emitido | Base de Cálculo: Resultado Homologado da Disputa
        </div>
      </div>
      <div style="text-align: right;">
        <div style="font-size: 9px; color: #64748b; text-transform: uppercase; font-weight: 600;">Apurado até a data</div>
        <div style="font-size: 11px; font-weight: 700; color: #0f172a;">${escapeHtml(data.generatedAt)}</div>
      </div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-card">
      <div class="summary-label">Exercício</div>
      <div class="summary-value">${data.year}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Teto Anual por Classe</div>
      <div class="summary-value" style="color: #1e3a8a;">${formatCurrency(data.ceilingAmount)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Classes com Empenho</div>
      <div class="summary-value">${data.totalClassesWithCommitment} (${data.totalCommittedItems} itens)</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Acumulado Geral no Ano</div>
      <div class="summary-value" style="color: #15803d;">${formatCurrency(data.grandTotalSpent)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 75px;">Código</th>
        <th>Classe de Produtos</th>
        <th class="text-center" style="width: 100px;">Itens Empenhados</th>
        <th class="text-right" style="width: 105px;">Teto no Ano</th>
        <th class="text-right" style="width: 115px;">Acumulado Gasto</th>
        <th class="text-right" style="width: 115px;">Saldo até a Data</th>
        <th class="text-right" style="width: 75px;">% Uso</th>
      </tr>
    </thead>
    <tbody>
      ${summaryRowsHtml}
    </tbody>
    <tfoot>
      <tr style="background: #f8fafc; font-weight: 700;">
        <td colspan="4" class="text-right">TOTAL ACUMULADO GASTO NO ANO (${data.year}):</td>
        <td class="text-right" style="color: #1e3a8a;">${formatCurrency(data.grandTotalSpent)}</td>
        <td colspan="2"></td>
      </tr>
    </tfoot>
  </table>

  ${detailsHtml}

  <div class="footer">
    <span>Sistema de Gestão de Contratações — Controle de Teto Anual por Classe</span>
    <span>Emissão: ${escapeHtml(data.generatedAt)}</span>
  </div>
</body>
</html>`
}

/**
 * Generates vector A4 PDF for the Annual Product Class Spending report.
 */
export async function buildClassSpendingReportPdfDoc(
  data: ClassSpendingReportData,
): Promise<jsPDF> {
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = await createA4Doc()
  const pageWidth = PDF_PAGE_WIDTH_MM
  const marginX = PDF_MARGIN_X_MM
  const usableWidth = pageWidth - marginX * 2

  doc.setFillColor(30, 58, 138)
  doc.rect(marginX, 12, usableWidth, 2.5, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12.5)
  doc.setTextColor(30, 58, 138)
  doc.text(`RELATÓRIO DE GASTOS POR CLASSE DE PRODUTOS — ${data.year}`, marginX, 20)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(71, 85, 105)
  doc.text('Classes com Empenho Emitido | Valor Apurado pelo Resultado da Disputa', marginX, 25)

  doc.setFontSize(8)
  doc.text(`Saldo apurado em: ${data.generatedAt}`, pageWidth - marginX, 20, { align: 'right' })

  autoTable(doc, {
    startY: 28,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: [31, 41, 55],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 42 },
      1: { cellWidth: 49, fontStyle: 'bold', textColor: [30, 58, 138] },
      2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 45 },
      3: { cellWidth: 46, fontStyle: 'bold', textColor: [21, 128, 61] },
    },
    body: [
      [
        'Exercício Financeiro:',
        String(data.year),
        'Teto Anual por Classe:',
        formatCurrency(data.ceilingAmount),
      ],
      [
        'Classes com Empenho:',
        `${data.totalClassesWithCommitment} (${data.totalCommittedItems} itens)`,
        'Acumulado Geral no Ano:',
        formatCurrency(data.grandTotalSpent),
      ],
    ],
  })

  const tableStartY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: [31, 41, 55],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 20, fontStyle: 'bold' },
      1: { cellWidth: 58 },
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 12, halign: 'right' },
    },
    head: [
      [
        'Código',
        'Classe de Produtos',
        'Itens',
        'Teto no Ano',
        'Acumulado Gasto',
        'Saldo até a Data',
        '% Uso',
      ],
    ],
    body: data.classes.map((cls) => [
      cls.classId,
      cls.className,
      String(cls.itemsCount),
      formatCurrency(cls.ceilingAmount),
      formatCurrency(cls.accumulatedSpent),
      formatCurrency(cls.remainingBalance),
      `${formatDecimalBr(cls.usagePercentage)}%`,
    ]),
    foot: [
      [
        {
          content: `TOTAL GERAL ACUMULADO NO ANO (${data.year}):`,
          colSpan: 4,
          styles: {
            halign: 'right',
            fontStyle: 'bold',
            fillColor: [241, 245, 249],
            textColor: [15, 23, 42],
          },
        },
        {
          content: formatCurrency(data.grandTotalSpent),
          styles: {
            halign: 'right',
            fontStyle: 'bold',
            fillColor: [241, 245, 249],
            textColor: [30, 58, 138],
          },
        },
        {
          content: '',
          colSpan: 2,
          styles: {
            fillColor: [241, 245, 249],
          },
        },
      ],
    ],
  })

  appendPageFooters(
    doc,
    'Sistema de Gestão de Contratações - Relatório Anual de Gastos por Classe',
    `Emissão: ${data.generatedAt}`,
  )

  return doc
}

/**
 * Generates structured data for the completed demand commitments report.
 * Groups items and SIAFEM financial documents (NLs without issue dates, PD, OB) by commitment (NE).
 */
export function generateDemandCommitmentsReportData(
  demand: DemandRow | null | undefined,
  commitments: CommitmentRow[] | null | undefined,
  items: DemandProductRow[] | null | undefined,
): DemandCommitmentsReportData {
  const demandId = demand?.id || ''
  const demandName = demand?.name || 'Demanda'
  const processNumber = demand?.process_number || '-'
  const internalProcessNumber = demand?.internal_process_number || '-'
  const biddingNoticeNumber = demand?.bidding_notice_number || '-'
  const status = demand?.status || ''
  const statusLabel = formatDemandStatus(status)

  // 1. Group items by normalized commitment number
  const itemsByCommitment = new Map<string, DemandCommitmentReportItem[]>()
  for (const item of items || []) {
    if (!item.commitment_number) continue
    const norm = normalizeSiafemNumber(item.commitment_number)
    if (!norm) continue

    const dispute = getItemDisputeResult(item)
    const unitPrice = dispute.winningAmount ?? 0
    const totalPrice = dispute.totalFinal ?? getItemSubtotal(unitPrice, item.quantity)
    const itemBec = item.product?.cat_bec
      ? String(item.product.cat_bec)
      : item.item_number != null
        ? String(item.item_number)
        : '-'
    const description = item.product_name_snapshot || item.product?.name || 'Item sem descrição'
    const unit = item.product?.measurement_unit || '-'

    const reportItem: DemandCommitmentReportItem = {
      id: item.id,
      itemBec,
      description,
      unit,
      quantity: item.quantity,
      unitPrice,
      totalPrice,
    }

    if (!itemsByCommitment.has(norm)) {
      itemsByCommitment.set(norm, [])
    }
    itemsByCommitment.get(norm)!.push(reportItem)
  }

  // 2. Build commitment groups
  let totalCommittedAmount = 0
  let totalPaidAmount = 0
  let totalItemsCount = 0

  const groups: DemandCommitmentReportGroup[] = []

  for (const c of commitments || []) {
    const rawNumber = c.commitment_number || ''
    const normNE = normalizeSiafemNumber(rawNumber) || rawNumber
    const linkedItems = itemsByCommitment.get(normNE) || []

    let commitmentTotal = 0
    for (const it of linkedItems) {
      commitmentTotal += it.totalPrice
    }
    if (
      commitmentTotal === 0 &&
      'total_amount' in c &&
      typeof (c as unknown as { total_amount: number }).total_amount === 'number'
    ) {
      commitmentTotal = (c as unknown as { total_amount: number }).total_amount
    }

    totalCommittedAmount += commitmentTotal
    totalItemsCount += linkedItems.length

    const isPaid = Boolean(c.bank_order_number || c.bank_order_paid_at)
    if (isPaid) {
      totalPaidAmount += commitmentTotal
    }

    // Liquidations sorted by number (CRITICAL: NEVER include issue_date)
    const rawLiquidations = [...(c.demand_commitment_liquidations || [])].sort((a, b) =>
      (a.liquidation_number || '').localeCompare(b.liquidation_number || ''),
    )
    const liquidations: DemandCommitmentReportLiquidation[] = rawLiquidations.map((nl) => ({
      id: nl.id,
      liquidationNumber: nl.liquidation_number,
      isIrRetention: Boolean(nl.is_ir_retention),
      irRetentionAmount: nl.ir_retention_amount != null ? Number(nl.ir_retention_amount) : null,
      isCancellation: Boolean(nl.is_cancellation),
      observation: nl.observation || null,
    }))

    const supplierName =
      c.supplier_name_snapshot?.trim() || c.suppliers?.company_name || 'Fornecedor não identificado'
    const supplierCnpj = c.suppliers?.cnpj || ''
    const supplierCnpjFormatted = supplierCnpj ? formatCnpj(supplierCnpj) : '-'
    const statusLabel =
      DEMAND_ITEM_EXECUTION_STATUS_LABELS[c.status as DemandItemExecutionStatus] || c.status

    groups.push({
      id: c.id,
      commitmentNumber: normNE,
      issueDate: c.issue_date || null,
      supplierName,
      supplierCnpj,
      supplierCnpjFormatted,
      expenseNatureName: c.expense_natures?.name || null,
      status: c.status,
      statusLabel,
      totalAmount: commitmentTotal,
      disbursementProgramNumber: c.disbursement_program_number || null,
      disbursementProgramPaidAt: c.disbursement_program_paid_at || null,
      bankOrderNumber: c.bank_order_number || null,
      bankOrderPaidAt: c.bank_order_paid_at || null,
      liquidations,
      items: linkedItems,
    })
  }

  groups.sort((a, b) => a.commitmentNumber.localeCompare(b.commitmentNumber))

  return {
    demandId,
    demandName,
    processNumber,
    internalProcessNumber,
    biddingNoticeNumber,
    status,
    statusLabel,
    commitments: groups,
    totalCommitmentsCount: groups.length,
    totalItemsCount,
    totalCommittedAmount,
    totalPaidAmount,
    generatedAt: new Date().toLocaleString('pt-BR'),
  }
}

/**
 * Builds a clear, lean A4 print HTML document for demand commitments execution.
 * MANDATORY: Does NOT display NL issue dates anywhere.
 */
export function buildDemandCommitmentsReportHtml(reportData: DemandCommitmentsReportData): string {
  const commitmentsHtml =
    reportData.commitments.length === 0
      ? `<div style="padding: 24px; text-align: center; color: #64748b; font-style: italic;">Nenhum empenho cadastrado nesta demanda.</div>`
      : reportData.commitments
          .map((c) => {
            const itemsRowsHtml =
              c.items.length === 0
                ? `<tr><td colspan="6" style="text-align: center; color: #64748b; font-style: italic; padding: 8px;">Nenhum item vinculado a este empenho.</td></tr>`
                : c.items
                    .map(
                      (it) => `
                <tr>
                  <td style="font-weight: 600;">${escapeHtml(it.itemBec)}</td>
                  <td>${escapeHtml(it.description)}</td>
                  <td style="text-align: center;">${escapeHtml(it.unit)}</td>
                  <td style="text-align: right; font-weight: 600;">${it.quantity}</td>
                  <td style="text-align: right;">${formatUnitPrice(it.unitPrice)}</td>
                  <td style="text-align: right; font-weight: 600;">${formatCurrency(it.totalPrice)}</td>
                </tr>
              `,
                    )
                    .join('')

            // NLs formatting (NO ISSUE DATE!)
            const nlsListHtml =
              c.liquidations.length === 0
                ? `<span style="color: #64748b; font-style: italic;">Nenhuma NL registrada</span>`
                : c.liquidations
                    .map((nl) => {
                      let tag = ''
                      if (nl.isIrRetention) {
                        const amt =
                          nl.irRetentionAmount != null ? formatCurrency(nl.irRetentionAmount) : ''
                        tag = ` <span class="badge badge-warning">Retenção IR${amt ? `: ${amt}` : ''}</span>`
                      } else if (nl.isCancellation) {
                        tag = ` <span class="badge badge-error">Cancelamento</span>`
                      }
                      return `<span class="doc-chip">${escapeHtml(nl.liquidationNumber)}${tag}</span>`
                    })
                    .join(' ')

            const pdText = c.disbursementProgramNumber
              ? `${escapeHtml(c.disbursementProgramNumber)}${c.disbursementProgramPaidAt ? ` (Pago em ${formatDate(c.disbursementProgramPaidAt)})` : ' (Pendente)'}`
              : '-'

            const obText = c.bankOrderNumber
              ? `${escapeHtml(c.bankOrderNumber)}${c.bankOrderPaidAt ? ` (Paga em ${formatDate(c.bankOrderPaidAt)})` : ' (Pendente)'}`
              : '-'

            return `
        <div class="commitment-card">
          <div class="commitment-header">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <div>
                <span class="ne-title">NE ${escapeHtml(c.commitmentNumber)}</span>
                <span class="badge badge-primary" style="margin-left: 8px;">${escapeHtml(c.statusLabel)}</span>
              </div>
              <div style="font-size: 13px; font-weight: 700; color: #1e3a8a;">
                Total: ${formatCurrency(c.totalAmount)}
              </div>
            </div>
            <div class="info-grid">
              <div><span class="label">Fornecedor:</span> ${escapeHtml(c.supplierName)}</div>
              <div><span class="label">CNPJ:</span> ${escapeHtml(c.supplierCnpjFormatted)}</div>
              <div><span class="label">Emissão NE:</span> ${c.issueDate ? formatDate(c.issueDate) : '-'}</div>
              <div><span class="label">Natureza:</span> ${escapeHtml(c.expenseNatureName || '-')}</div>
            </div>
          </div>

          <table class="items-table">
            <thead>
              <tr>
                <th style="width: 70px;">Item</th>
                <th>Especificação</th>
                <th style="width: 60px; text-align: center;">Unid.</th>
                <th style="width: 60px; text-align: right;">Qtd.</th>
                <th style="width: 90px; text-align: right;">Unitário</th>
                <th style="width: 100px; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRowsHtml}
            </tbody>
          </table>

          <div class="financial-docs-box">
            <div class="docs-row"><span class="docs-label">Notas de Liquidação (NL):</span> ${nlsListHtml}</div>
            <div class="docs-row"><span class="docs-label">Programa de Desembolso (PD):</span> ${pdText}</div>
            <div class="docs-row"><span class="docs-label">Ordem Bancária (OB):</span> ${obText}</div>
          </div>
        </div>
      `
          })
          .join('')

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Relatório de Empenhos - ${escapeHtml(reportData.demandName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 10px;
      color: #0f172a;
      background: #ffffff;
      padding: 10px;
    }
    .header-box {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .report-title {
      font-size: 15px;
      font-weight: 800;
      text-transform: uppercase;
      color: #0f172a;
      letter-spacing: 0.5px;
    }
    .demand-title {
      font-size: 12px;
      font-weight: 700;
      color: #1e3a8a;
      margin-top: 2px;
    }
    .header-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px 12px;
      margin-top: 6px;
      font-size: 9.5px;
    }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }
    .summary-card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 6px 8px;
      text-align: center;
    }
    .summary-card .value {
      font-size: 13px;
      font-weight: 700;
      color: #1e3a8a;
      margin-top: 2px;
    }
    .summary-card .title {
      font-size: 8.5px;
      font-weight: 600;
      text-transform: uppercase;
      color: #64748b;
    }
    .commitment-card {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      margin-bottom: 12px;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #ffffff;
    }
    .commitment-header {
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
      padding: 6px 8px;
    }
    .ne-title {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2px 8px;
      font-size: 9px;
      margin-top: 4px;
    }
    .label {
      font-weight: 600;
      color: #475569;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
    }
    .items-table th {
      background: #fafafa;
      border-bottom: 1px solid #e2e8f0;
      padding: 4px 6px;
      text-align: left;
      font-weight: 700;
      color: #334155;
    }
    .items-table td {
      border-bottom: 1px solid #f1f5f9;
      padding: 4px 6px;
      color: #1e293b;
    }
    .items-table tr:last-child td {
      border-bottom: none;
    }
    .financial-docs-box {
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 6px 8px;
      font-size: 9px;
    }
    .docs-row {
      margin-bottom: 3px;
    }
    .docs-row:last-child {
      margin-bottom: 0;
    }
    .docs-label {
      font-weight: 700;
      color: #334155;
      display: inline-block;
      min-width: 160px;
    }
    .doc-chip {
      display: inline-block;
      background: #e2e8f0;
      border: 1px solid #cbd5e1;
      border-radius: 3px;
      padding: 1px 4px;
      font-weight: 600;
      font-size: 8.5px;
      margin-right: 4px;
    }
    .badge {
      display: inline-block;
      padding: 1px 4px;
      border-radius: 3px;
      font-size: 8px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .badge-primary { background: #dbeafe; color: #1e40af; }
    .badge-warning { background: #fef3c7; color: #92400e; }
    .badge-error { background: #fee2e2; color: #991b1b; }
    .footer {
      margin-top: 16px;
      border-top: 1px solid #cbd5e1;
      padding-top: 4px;
      font-size: 8px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header-box">
    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
      <div>
        <div class="report-title">Relatório de Execução dos Empenhos</div>
        <div class="demand-title">${escapeHtml(reportData.demandName)}</div>
      </div>
      <div style="text-align: right; font-size: 8.5px; color: #64748b;">
        <div>Status: <strong>${escapeHtml(reportData.statusLabel)}</strong></div>
        <div>Emissão: ${escapeHtml(reportData.generatedAt)}</div>
      </div>
    </div>
    <div class="header-grid">
      <div><span class="label">Nº Processo:</span> ${escapeHtml(reportData.processNumber)}</div>
      <div><span class="label">Processo Interno:</span> ${escapeHtml(reportData.internalProcessNumber)}</div>
      <div><span class="label">Aviso de Contratação:</span> ${escapeHtml(reportData.biddingNoticeNumber)}</div>
      <div><span class="label">ID da Demanda:</span> ${escapeHtml(reportData.demandId)}</div>
    </div>
  </div>

  <div class="summary-cards">
    <div class="summary-card">
      <div class="title">Total Empenhado</div>
      <div class="value">${formatCurrency(reportData.totalCommittedAmount)}</div>
    </div>
    <div class="summary-card">
      <div class="title">Total Pago com OB</div>
      <div class="value" style="color: #166534;">${formatCurrency(reportData.totalPaidAmount)}</div>
    </div>
    <div class="summary-card">
      <div class="title">Total de Empenhos</div>
      <div class="value">${reportData.totalCommitmentsCount}</div>
    </div>
    <div class="summary-card">
      <div class="title">Itens Empenhados</div>
      <div class="value">${reportData.totalItemsCount}</div>
    </div>
  </div>

  ${commitmentsHtml}

  <div class="footer">
    <span>Sistema de Licitações - Gestão de Contratações</span>
    <span>Documento gerado em ${escapeHtml(reportData.generatedAt)}</span>
  </div>
</body>
</html>
  `.trim()
}

/**
 * Builds CSV string for demand commitments report.
 * MANDATORY: Does NOT contain any NL issue date column.
 */
export function buildDemandCommitmentsReportCsv(reportData: DemandCommitmentsReportData): string {
  const headers = [
    'Nota de Empenho',
    'Data Emissão NE',
    'Fornecedor',
    'CNPJ',
    'Natureza de Despesa',
    'Status Execução',
    'Valor Total NE (R$)',
    'Item / BEC',
    'Especificação',
    'Unidade',
    'Quantidade',
    'Valor Unitário (R$)',
    'Valor Total Item (R$)',
    'Notas de Liquidação (NL)',
    'Programa de Desembolso (PD)',
    'Data Pagamento PD',
    'Ordem Bancária (OB)',
    'Data Pagamento OB',
  ]

  const csvRows: string[] = [headers.map(escapeCsvField).join(';')]

  for (const c of reportData.commitments) {
    const nlsSummary =
      c.liquidations
        .map((nl) => {
          let text = nl.liquidationNumber
          if (nl.isIrRetention) {
            text += ` (Retenção IR: ${nl.irRetentionAmount != null ? formatCurrency(nl.irRetentionAmount) : '-'})`
          } else if (nl.isCancellation) {
            text += ' (Cancelamento)'
          }
          return text
        })
        .join(' | ') || '-'

    const pdNumber = c.disbursementProgramNumber || '-'
    const pdPaidDate = c.disbursementProgramPaidAt ? formatDate(c.disbursementProgramPaidAt) : '-'
    const obNumber = c.bankOrderNumber || '-'
    const obPaidDate = c.bankOrderPaidAt ? formatDate(c.bankOrderPaidAt) : '-'

    if (c.items.length === 0) {
      const row = [
        c.commitmentNumber,
        c.issueDate ? formatDate(c.issueDate) : '-',
        c.supplierName,
        c.supplierCnpjFormatted,
        c.expenseNatureName || '-',
        c.statusLabel,
        formatDecimalBr(c.totalAmount),
        '-',
        '-',
        '-',
        '0',
        '0,00',
        '0,00',
        nlsSummary,
        pdNumber,
        pdPaidDate,
        obNumber,
        obPaidDate,
      ]
      csvRows.push(row.map(escapeCsvField).join(';'))
    } else {
      for (const it of c.items) {
        const row = [
          c.commitmentNumber,
          c.issueDate ? formatDate(c.issueDate) : '-',
          c.supplierName,
          c.supplierCnpjFormatted,
          c.expenseNatureName || '-',
          c.statusLabel,
          formatDecimalBr(c.totalAmount),
          it.itemBec,
          it.description,
          it.unit,
          String(it.quantity),
          formatDecimalBr(it.unitPrice),
          formatDecimalBr(it.totalPrice),
          nlsSummary,
          pdNumber,
          pdPaidDate,
          obNumber,
          obPaidDate,
        ]
        csvRows.push(row.map(escapeCsvField).join(';'))
      }
    }
  }

  return '\uFEFF' + csvRows.join('\r\n')
}

/**
 * Calculates total spent per expense nature in a given year (report-only view, no annual ceiling).
 * Uses the exact same active demand & committed-item rules as `calculateClassSpendingByYear`.
 */
export function calculateExpenseNatureSpendingByYear(params: {
  demands: DemandWithClassProductsRow[] | null | undefined
  year: number
}): ExpenseNatureSpendingReportData {
  const { demands, year } = params
  const generatedAt = formatDateTime(new Date())

  if (!demands || demands.length === 0) {
    return {
      year,
      generatedAt,
      natures: [],
      totalNaturesWithCommitment: 0,
      totalCommittedItems: 0,
      grandTotalSpent: 0,
    }
  }

  const natureMap = new Map<
    string,
    {
      natureId: string
      natureName: string
      demandIds: Set<string>
      accumulatedSpent: number
      committedItems: ClassSpendingCommittedItem[]
    }
  >()

  let totalCommittedItems = 0
  let grandTotalSpent = 0

  for (const demand of demands) {
    if (demand.deleted_at || demand.status === 'cancelled') continue
    if (resolveDemandYear(demand) !== year) continue

    const items = demand.demand_products || []
    for (const item of items) {
      if (!hasItemCommitmentIssued(item)) continue

      const disputeRes = getItemDisputeResult(item)
      if (
        disputeRes.outcome !== 'winner' ||
        disputeRes.totalFinal == null ||
        disputeRes.totalFinal <= 0
      ) {
        continue
      }

      const rawNatureId =
        item.product?.expense_natures?.id || item.product?.expense_nature_id || 'SEM_NATUREZA'
      const natureId = String(rawNatureId).trim() || 'SEM_NATUREZA'
      const rawNatureName =
        item.product?.expense_natures?.name ||
        item.expense_nature_name_snapshot ||
        'Sem Natureza Vinculada'
      const natureName = String(rawNatureName).trim() || 'Sem Natureza Vinculada'

      const quantity = Number(item.quantity) || 1
      const winningUnitPrice = Number(disputeRes.winningAmount || 0)
      const totalFinal = Number(disputeRes.totalFinal.toFixed(2))

      const rawStatus = (item.execution_status || 'commitment_issued') as DemandItemExecutionStatus
      const executionStatusLabel =
        DEMAND_ITEM_EXECUTION_STATUS_LABELS[rawStatus] || 'Empenho Emitido'

      const committedItem: ClassSpendingCommittedItem = {
        demandId: demand.id,
        demandName: demand.name || 'Demanda sem título',
        processNumber: demand.process_number || '-',
        internalProcessNumber: demand.internal_process_number || '-',
        disputeDate: demand.dispute_date ? formatDate(demand.dispute_date) : '-',
        itemId: item.id,
        productName: item.product?.name || item.product_name_snapshot || 'Produto',
        catBec: item.product?.cat_bec ? String(item.product.cat_bec) : '-',
        quantity,
        winningUnitPrice,
        totalFinal,
        winnerSupplierName: disputeRes.winnerSupplierName || 'Fornecedor não identificado',
        commitmentNumber: item.commitment_number?.trim() || 'Empenho Emitido',
        executionStatus: rawStatus,
        executionStatusLabel,
      }

      const existing = natureMap.get(natureId)
      if (existing) {
        existing.demandIds.add(demand.id)
        existing.accumulatedSpent = Number((existing.accumulatedSpent + totalFinal).toFixed(2))
        existing.committedItems.push(committedItem)
      } else {
        natureMap.set(natureId, {
          natureId,
          natureName,
          demandIds: new Set([demand.id]),
          accumulatedSpent: totalFinal,
          committedItems: [committedItem],
        })
      }

      totalCommittedItems++
      grandTotalSpent = Number((grandTotalSpent + totalFinal).toFixed(2))
    }
  }

  const natures: ExpenseNatureSpendingSummaryItem[] = Array.from(natureMap.values())
    .map((entry) => {
      const sharePercentage =
        grandTotalSpent > 0
          ? Number(((entry.accumulatedSpent / grandTotalSpent) * 100).toFixed(2))
          : 0
      return {
        natureId: entry.natureId,
        natureName: entry.natureName,
        itemsCount: entry.committedItems.length,
        demandsCount: entry.demandIds.size,
        accumulatedSpent: entry.accumulatedSpent,
        sharePercentage,
        committedItems: entry.committedItems,
      }
    })
    .sort((a, b) => b.accumulatedSpent - a.accumulatedSpent || a.natureId.localeCompare(b.natureId))

  return {
    year,
    generatedAt,
    natures,
    totalNaturesWithCommitment: natures.length,
    totalCommittedItems,
    grandTotalSpent,
  }
}

export function buildExpenseNatureSpendingReportHtml(
  data: ExpenseNatureSpendingReportData,
  includeItemsDetail = true,
): string {
  const summaryRows = data.natures
    .map(
      (nat) => `
      <tr>
        <td class="code-col">${escapeHtml(nat.natureId)}</td>
        <td>${escapeHtml(nat.natureName)}</td>
        <td class="num-col">${nat.itemsCount} (${nat.demandsCount} dem.)</td>
        <td class="num-col strong">${escapeHtml(formatCurrency(nat.accumulatedSpent))}</td>
        <td class="num-col">${nat.sharePercentage.toFixed(2).replace('.', ',')}%</td>
      </tr>
    `,
    )
    .join('')

  const detailBlocks = includeItemsDetail
    ? data.natures
        .map((nat) => {
          const itemRows = nat.committedItems
            .map(
              (it) => `
            <tr>
              <td>${escapeHtml(it.demandName)}</td>
              <td>${escapeHtml(it.commitmentNumber)}</td>
              <td>${escapeHtml(it.productName)}</td>
              <td>${escapeHtml(it.winnerSupplierName)}</td>
              <td class="num-col">${it.quantity}</td>
              <td class="num-col">${escapeHtml(formatUnitPrice(it.winningUnitPrice))}</td>
              <td class="num-col strong">${escapeHtml(formatCurrency(it.totalFinal))}</td>
            </tr>
          `,
            )
            .join('')

          return `
          <div class="detail-section">
            <h3>${escapeHtml(nat.natureId)} — ${escapeHtml(nat.natureName)} (${escapeHtml(formatCurrency(nat.accumulatedSpent))})</h3>
            <table>
              <thead>
                <tr>
                  <th>Demanda</th>
                  <th>Nº Empenho</th>
                  <th>Produto</th>
                  <th>Fornecedor</th>
                  <th class="num-col">Qtd</th>
                  <th class="num-col">Vl. Unit.</th>
                  <th class="num-col">Total</th>
                </tr>
              </thead>
              <tbody>${itemRows}</tbody>
            </table>
          </div>
        `
        })
        .join('')
    : ''

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Relatório de Gastos por Natureza de Despesa (${data.year})</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 11px; margin: 0; }
    .header { border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 14px; }
    .header h1 { margin: 0 0 4px 0; font-size: 16px; color: #1e3a8a; }
    .header p { margin: 0; color: #475569; font-size: 10.5px; }
    .notice { margin: 10px 0; padding: 8px 10px; background: #eff6ff; border-left: 3px solid #2563eb; color: #1e40af; font-size: 10px; }
    .kpis { display: flex; gap: 12px; margin-bottom: 14px; }
    .kpi { flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
    .kpi-label { font-size: 9.5px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-val { font-size: 14px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th { background: #1e3a8a; color: #fff; text-align: left; padding: 6px; border: 1px solid #1e3a8a; font-size: 10px; }
    td { padding: 6px; border: 1px solid #cbd5e1; font-size: 10px; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .code-col { font-weight: 700; width: 90px; }
    .num-col { text-align: right; white-space: nowrap; }
    .strong { font-weight: 700; }
    .detail-section { margin-top: 14px; page-break-inside: avoid; }
    .detail-section h3 { font-size: 11.5px; color: #1e3a8a; margin: 0 0 6px 0; }
    .footer { margin-top: 16px; font-size: 9.5px; color: #64748b; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Relatório de Gastos por Natureza de Despesa — Exercício ${data.year}</h1>
    <p>Consolidado anual de itens com empenho emitido (valor vencedor da disputa)</p>
  </div>

  <div class="notice">
    <strong>Nota:</strong> Relatório gerencial por Natureza de Despesa. O controle de teto anual de gastos é apurado exclusivamente por Classe de Produtos.
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Naturezas com Empenho</div>
      <div class="kpi-val">${data.totalNaturesWithCommitment}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Itens Empenhados</div>
      <div class="kpi-val">${data.totalCommittedItems}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Total Gasto no Exercício</div>
      <div class="kpi-val">${escapeHtml(formatCurrency(data.grandTotalSpent))}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Código</th>
        <th>Natureza de Despesa</th>
        <th class="num-col">Itens / Demandas</th>
        <th class="num-col">Acumulado Gasto (${data.year})</th>
        <th class="num-col">% do Total</th>
      </tr>
    </thead>
    <tbody>
      ${summaryRows || '<tr><td colspan="5" style="text-align:center;padding:12px;">Nenhum empenho registrado no exercício.</td></tr>'}
    </tbody>
  </table>

  ${detailBlocks}

  <div class="footer">Gerado em ${escapeHtml(data.generatedAt)}</div>
</body>
</html>`
}

export function buildExpenseNatureSpendingReportCsv(data: ExpenseNatureSpendingReportData): string {
  const headers = [
    'Exercício',
    'Código Natureza',
    'Natureza de Despesa',
    'Itens Empenhados',
    'Demandas',
    'Acumulado Gasto no Ano (R$)',
    '% do Total no Ano',
  ]

  const rows: string[] = [headers.map(escapeCsvField).join(';')]

  for (const nat of data.natures) {
    const row = [
      String(data.year),
      nat.natureId,
      nat.natureName,
      String(nat.itemsCount),
      String(nat.demandsCount),
      nat.accumulatedSpent.toFixed(2).replace('.', ','),
      nat.sharePercentage.toFixed(2).replace('.', ',') + '%',
    ]
    rows.push(row.map(escapeCsvField).join(';'))
  }

  return '\uFEFF' + rows.join('\r\n')
}

export async function buildExpenseNatureSpendingReportPdfDoc(
  data: ExpenseNatureSpendingReportData,
): Promise<jsPDF> {
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = await createA4Doc()

  const marginX = PDF_MARGIN_X_MM
  const usableWidth = PDF_PAGE_WIDTH_MM - marginX * 2

  doc.setFillColor(30, 58, 138)
  doc.rect(marginX, 12, usableWidth, 2.5, 'F')

  doc.setFontSize(14)
  doc.setTextColor(30, 58, 138)
  doc.text(`Relatório de Gastos por Natureza de Despesa (${data.year})`, marginX, 21)

  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105)
  doc.text(
    'Visão gerencial por Natureza de Despesa (controle de teto anual apurado exclusivamente por Classe de Produtos).',
    marginX,
    27,
  )

  doc.setFontSize(10)
  doc.setTextColor(15, 23, 42)
  doc.text(
    `Naturezas: ${data.totalNaturesWithCommitment}   |   Itens Empenhados: ${data.totalCommittedItems}   |   Total Gasto: ${formatCurrency(data.grandTotalSpent)}`,
    marginX,
    34,
  )

  autoTable(doc, {
    startY: 39,
    margin: { left: marginX, right: marginX },
    head: [['Código', 'Natureza de Despesa', 'Itens', 'Demandas', 'Acumulado Gasto', '% do Total']],
    body: data.natures.map((nat) => [
      nat.natureId,
      nat.natureName,
      String(nat.itemsCount),
      String(nat.demandsCount),
      formatCurrency(nat.accumulatedSpent),
      `${nat.sharePercentage.toFixed(2).replace('.', ',')}%`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255] },
    columnStyles: {
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  })

  appendPageFooters(
    doc,
    `Gastos por Natureza de Despesa — ${data.year}`,
    `Gerado em ${data.generatedAt}`,
  )

  return doc
}
