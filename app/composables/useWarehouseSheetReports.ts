import { downloadBlob } from '~/utils/download'
import { escapeCsvField } from '~/utils/reportCsv'
import { toSafeFilename } from '~/utils/reportFilename'
import { escapeHtml, printHtmlViaIframe } from '~/utils/reportHtml'
import type { WarehouseSheetDetail } from '~/composables/useWarehouseSheets'

export interface WarehouseSheetPrintOptions {
  expenseNatureLabels?: string[]
  generatedAt?: string
}

const formatQuantityDisplay = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return ''
  const num = Number(value)
  if (Number.isNaN(num)) return ''
  return num.toLocaleString('pt-BR', { maximumFractionDigits: 4 })
}

/**
 * Builds a clean A4 printable HTML form to send to the warehouse sector
 * so they can fill in quantities to purchase for `target_year`.
 */
export function buildWarehouseSheetPrintHtml(
  sheet: WarehouseSheetDetail,
  options: WarehouseSheetPrintOptions = {},
): string {
  const generatedAt = options.generatedAt || new Date().toLocaleString('pt-BR')
  const naturesText =
    options.expenseNatureLabels && options.expenseNatureLabels.length > 0
      ? options.expenseNatureLabels.join(' • ')
      : sheet.expense_nature_ids.join(', ')

  const rowsHtml = sheet.items
    .map((item, idx) => {
      const productName = escapeHtml(item.product?.name || 'Produto não encontrado')
      const codes: string[] = []
      if (item.product?.cat_mat) codes.push(`CATMAT: ${item.product.cat_mat}`)
      if (item.product?.cat_bec) codes.push(`CATBEC: ${item.product.cat_bec}`)
      const codesHtml =
        codes.length > 0 ? `<div class="item-codes">${escapeHtml(codes.join(' | '))}</div>` : ''

      const unitName = escapeHtml(item.unit?.name || '-')
      const prevQty = escapeHtml(formatQuantityDisplay(item.previous_year_quantity) || '0')
      const reqQty =
        item.requested_quantity !== null && item.requested_quantity !== undefined
          ? escapeHtml(formatQuantityDisplay(item.requested_quantity))
          : '<span class="blank-fill-box">&nbsp;</span>'
      const notesHtml = item.notes ? escapeHtml(item.notes) : ''

      return `
        <tr>
          <td class="col-index">${idx + 1}</td>
          <td class="col-product">
            <div class="item-name">${productName}</div>
            ${codesHtml}
          </td>
          <td class="col-unit">${unitName}</td>
          <td class="col-prev-qty">${prevQty}</td>
          <td class="col-req-qty">${reqQty}</td>
          <td class="col-notes">${notesHtml}</td>
        </tr>
      `
    })
    .join('')

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(sheet.title)} - Levantamento Almoxarifado</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #111827;
      font-size: 11px;
      line-height: 1.4;
      margin: 0;
    }
    .header {
      border-bottom: 2px solid #1e3a8a;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .header-title {
      font-size: 16px;
      font-weight: 700;
      color: #1e3a8a;
      margin: 0 0 4px 0;
    }
    .header-subtitle {
      font-size: 11px;
      color: #374151;
      margin: 0 0 8px 0;
    }
    .meta-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 10.5px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 10px;
    }
    .meta-item strong { color: #0f172a; }
    .description-box {
      margin-top: 8px;
      padding: 6px 10px;
      background: #fffbeb;
      border-left: 3px solid #d97706;
      font-size: 10.5px;
      color: #451a03;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
    }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th {
      background: #1e3a8a;
      color: #ffffff;
      font-weight: 700;
      text-align: left;
      padding: 7px 6px;
      border: 1px solid #1e3a8a;
      font-size: 10.5px;
    }
    td {
      padding: 7px 6px;
      border: 1px solid #cbd5e1;
      vertical-align: middle;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .col-index { width: 32px; text-align: center; font-weight: 600; }
    .col-product { width: 38%; }
    .col-unit { width: 11%; text-align: center; }
    .col-prev-qty { width: 14%; text-align: right; font-weight: 600; }
    .col-req-qty { width: 16%; text-align: center; font-weight: 700; }
    .col-notes { width: 17%; }
    .item-name { font-weight: 600; color: #0f172a; }
    .item-codes { font-size: 9.5px; color: #64748b; margin-top: 2px; }
    .blank-fill-box {
      display: inline-block;
      width: 100%;
      min-height: 18px;
      border-bottom: 1px dashed #64748b;
    }
    .signature-section {
      margin-top: 28px;
      page-break-inside: avoid;
      display: flex;
      justify-content: space-between;
      gap: 24px;
    }
    .signature-box {
      flex: 1;
      text-align: center;
      padding-top: 26px;
      border-top: 1px solid #334155;
      font-size: 10px;
      color: #334155;
    }
    .footer-meta {
      margin-top: 16px;
      font-size: 9.5px;
      color: #64748b;
      text-align: right;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1 class="header-title">${escapeHtml(sheet.title)}</h1>
    <p class="header-subtitle">
      Planilha de Levantamento de Quantitativos — Encaminhamento ao Setor de Almoxarifado
    </p>
    <div class="meta-grid">
      <div class="meta-item"><strong>Ano Base (Compras Efetuadas):</strong> ${sheet.reference_year}</div>
      <div class="meta-item"><strong>Ano Previsto de Compra:</strong> ${sheet.target_year}</div>
      <div class="meta-item"><strong>Total de Itens:</strong> ${sheet.items.length}</div>
      <div class="meta-item"><strong>Natureza(s) de Despesa:</strong> ${escapeHtml(naturesText || '-')}</div>
    </div>
    ${
      sheet.description
        ? `<div class="description-box"><strong>Instruções:</strong> ${escapeHtml(sheet.description)}</div>`
        : ''
    }
  </div>

  <table>
    <thead>
      <tr>
        <th class="col-index">#</th>
        <th class="col-product">Produto</th>
        <th class="col-unit">Unidade</th>
        <th class="col-prev-qty">Comprado em ${sheet.reference_year}</th>
        <th class="col-req-qty">Qtd. a Comprar (${sheet.target_year})</th>
        <th class="col-notes">Observações</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="text-align:center;padding:16px;">Nenhum item cadastrado nesta planilha.</td></tr>'}
    </tbody>
  </table>

  <div class="signature-section">
    <div class="signature-box">
      Responsável pelo Almoxarifado (Nome / Assinatura)
    </div>
    <div class="signature-box" style="max-width: 180px;">
      Data de Devolução: ____/____/______
    </div>
  </div>

  <div class="footer-meta">
    Emitido em ${escapeHtml(generatedAt)}
  </div>
</body>
</html>`
}

/**
 * Builds an RFC 4180 CSV export of the warehouse sheet.
 */
export function buildWarehouseSheetCsv(sheet: WarehouseSheetDetail): string {
  const headers = [
    '#',
    'Produto',
    'CATMAT',
    'CATBEC',
    'Natureza de Despesa',
    'Unidade',
    `Comprado em ${sheet.reference_year}`,
    `Qtd. a Comprar (${sheet.target_year})`,
    'Status',
    'Processo Destino',
    'Observações',
  ]

  const lines: string[] = [headers.map((h) => escapeCsvField(h)).join(';')]

  sheet.items.forEach((item, idx) => {
    const natureLabel = item.product?.expense_natures
      ? `${item.product.expense_natures.id} - ${item.product.expense_natures.name}`
      : item.product?.expense_nature_id || ''

    const row = [
      idx + 1,
      item.product?.name || '',
      item.product?.cat_mat ?? '',
      item.product?.cat_bec ?? '',
      natureLabel,
      item.unit?.name || '',
      item.previous_year_quantity ?? 0,
      item.requested_quantity ?? '',
      item.transferred_demand_id ? 'Transportado (Somente Leitura)' : 'Pendente',
      item.transferred_demand?.name || '',
      item.notes || '',
    ]
    lines.push(row.map((cell) => escapeCsvField(cell)).join(';'))
  })

  return '\uFEFF' + lines.join('\r\n')
}

export const useWarehouseSheetReports = () => {
  const { logAction } = useLogger()

  const printWarehouseSheet = async (
    sheet: WarehouseSheetDetail,
    options: WarehouseSheetPrintOptions = {},
  ): Promise<void> => {
    const html = buildWarehouseSheetPrintHtml(sheet, options)
    printHtmlViaIframe(html)
    await logAction(
      'PRINT_WAREHOUSE_SHEET',
      `Impressão da planilha de almoxarifado: ${sheet.title} (${sheet.reference_year} -> ${sheet.target_year})`,
    )
  }

  const exportWarehouseSheetToCsv = async (sheet: WarehouseSheetDetail): Promise<void> => {
    const csv = buildWarehouseSheetCsv(sheet)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const safeTitle = toSafeFilename(sheet.title, 'planilha_almoxarifado')
    const filename = `planilha_almoxarifado_${safeTitle}_${sheet.target_year}.csv`
    downloadBlob(blob, filename)
    await logAction(
      'EXPORT_WAREHOUSE_SHEET_CSV',
      `Exportação CSV da planilha de almoxarifado: ${filename}`,
    )
  }

  return {
    buildWarehouseSheetPrintHtml,
    buildWarehouseSheetCsv,
    printWarehouseSheet,
    exportWarehouseSheetToCsv,
  }
}
