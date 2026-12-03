import {
  cleanProcurementNumber,
  cleanSeiProcessNumber,
  type CommitmentExtractDemandInfo,
  type CommitmentExtractSupplierInfo,
} from './commitmentExtract'
import { formatCnpj, formatCurrency, formatDate, formatUnitPrice } from './formatters'
import type { CommitmentItemWithTotals, CommitmentRow } from '~/composables/useCommitments'

export interface CommitmentPublicationItem {
  id: string
  itemNumber: number
  name: string
  catMat: string
  quantity: number
  unitPriceFormatted: string
  totalFormatted: string
}

export interface CommitmentPublicationData {
  commitmentNumber: string
  issueDateFormatted: string
  formattedCnpj: string
  companyName: string
  demandName: string
  contractNumber: string
  externalProcessNumber: string
  items: CommitmentPublicationItem[]
  totalFormatted: string
}

/**
 * Resolves the 4-digit year from a demand's dispute_date, created_at, or current year.
 */
function resolveDemandYear(demand?: CommitmentExtractDemandInfo | null): string {
  if (demand?.dispute_date) {
    const match = demand.dispute_date.match(/^(\d{4})/)
    if (match?.[1]) return match[1]
  }
  if (demand?.created_at) {
    const match = demand.created_at.match(/^(\d{4})/)
    if (match?.[1]) return match[1]
  }
  return String(new Date().getFullYear())
}

/**
 * Formats the contracting number in the `00000/YYYY` format.
 * Prioritizes `contract_number`, falling back to `bidding_notice_number`.
 */
export function formatContractNumberWithYear(demand?: CommitmentExtractDemandInfo | null): string {
  if (!demand) return '-'

  const rawContract =
    demand.contract_number !== null && demand.contract_number !== undefined
      ? String(demand.contract_number).trim()
      : ''

  const targetRaw = rawContract || (demand.bidding_notice_number?.trim() ?? '')
  if (!targetRaw) return '-'

  const cleaned = cleanProcurementNumber(targetRaw)
  if (!cleaned) return '-'

  if (cleaned.includes('/')) {
    const [numPart = '', yearPart = ''] = cleaned.split('/')
    const trimmedNum = numPart.trim()
    const paddedNum = /^\d+$/.test(trimmedNum) ? trimmedNum.padStart(5, '0') : trimmedNum
    const resolvedYear = yearPart.trim() || resolveDemandYear(demand)
    return `${paddedNum}/${resolvedYear}`
  }

  const paddedNum = /^\d+$/.test(cleaned) ? cleaned.padStart(5, '0') : cleaned
  return `${paddedNum}/${resolveDemandYear(demand)}`
}

/**
 * Formats the external process number (SEI), stripping redundant prefixes
 * and applying `XXX.XXXXXXXX/YYYY-ZZ` when 17 raw digits are provided.
 */
export function formatExternalProcessNumber(rawProcess?: string | null): string {
  const trimmed = rawProcess?.trim()
  if (!trimmed) return '-'

  const cleaned = cleanSeiProcessNumber(trimmed)
  if (!cleaned) return '-'

  const digits = cleaned.replace(/\D/g, '')
  if (digits.length === 17 && !cleaned.includes('.') && !cleaned.includes('/')) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 11)}/${digits.slice(11, 15)}-${digits.slice(15, 17)}`
  }

  return cleaned
}

/**
 * Builds structured publication data for a Commitment Note.
 */
export function buildCommitmentPublicationData(
  commitment: Pick<
    CommitmentRow,
    'commitment_number' | 'issue_date' | 'demands' | 'suppliers'
  > | null,
  items: CommitmentItemWithTotals[] = [],
  totalAmount = 0,
): CommitmentPublicationData {
  const demand: CommitmentExtractDemandInfo | null = commitment?.demands || null
  const supplier: CommitmentExtractSupplierInfo | null = commitment?.suppliers || null

  const rawCnpj = supplier?.cnpj?.trim() || ''
  const formattedCnpj = rawCnpj ? formatCnpj(rawCnpj) : '-'

  const mappedItems: CommitmentPublicationItem[] = items.map((item, index) => ({
    id: item.id,
    itemNumber: item.demand_item_number ?? index + 1,
    name: item.product?.name?.trim() || 'Produto',
    catMat: item.product?.cat_mat != null ? String(item.product.cat_mat) : '-',
    quantity: Number(item.quantity || 0),
    unitPriceFormatted: formatUnitPrice(item.winning_unit_price || 0).replace(/\u00A0/g, ' '),
    totalFormatted: formatCurrency(item.total_item_value || 0).replace(/\u00A0/g, ' '),
  }))

  return {
    commitmentNumber: commitment?.commitment_number?.trim().toUpperCase() || '-',
    issueDateFormatted: commitment?.issue_date ? formatDate(commitment.issue_date) : '-',
    formattedCnpj,
    companyName: supplier?.company_name?.trim() || '-',
    demandName: demand?.name?.trim() || '-',
    contractNumber: formatContractNumberWithYear(demand),
    externalProcessNumber: formatExternalProcessNumber(demand?.process_number),
    items: mappedItems,
    totalFormatted: formatCurrency(totalAmount || 0).replace(/\u00A0/g, ' '),
  }
}

/**
 * Formats the commitment items list into copyable plain text.
 */
export function generateCommitmentPublicationItemsText(items: CommitmentPublicationItem[]): string {
  if (!items.length) return 'Nenhum item vinculado.'

  return items
    .map(
      (item) =>
        `Item ${item.itemNumber} - ${item.name} | CATMAT: ${item.catMat} | Qtd: ${item.quantity} | Valor Unit. Homologado: ${item.unitPriceFormatted} | Total: ${item.totalFormatted}`,
    )
    .join('\n')
}

/**
 * Generates the complete plain-text publication block for clipboard copy.
 */
export function generateCommitmentPublicationText(data: CommitmentPublicationData): string {
  return [
    `Data de Emissão: ${data.issueDateFormatted}`,
    `CNPJ: ${data.formattedCnpj}`,
    `Empresa: ${data.companyName}`,
    `Demanda: ${data.demandName}`,
    `Número da Contratação: ${data.contractNumber}`,
    `Processo Externo: ${data.externalProcessNumber}`,
    '',
    'Itens da Nota de Empenho:',
    generateCommitmentPublicationItemsText(data.items),
    '',
    `Total da Nota de Empenho: ${data.totalFormatted}`,
  ].join('\n')
}
