import { formatCnpj } from './formatters'
import type { SupplierRow } from '~/composables/useSuppliers'

/**
 * Normaliza uma Razão Social para comparação semântica:
 * remove acentos, pontuação redundante, múltiplos espaços e converte para minúsculas.
 */
export function normalizeSupplierCompanyName(name: string | null | undefined): string {
  if (!name) return ''
  return String(name)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Verifica se houve mudança real de Razão Social entre o nome cadastrado e o nome informado.
 */
export function hasSupplierNameChanged(
  existingName: string | null | undefined,
  incomingName: string | null | undefined,
): boolean {
  const normExisting = normalizeSupplierCompanyName(existingName)
  const normIncoming = normalizeSupplierCompanyName(incomingName)
  if (!normExisting || !normIncoming) return false
  return normExisting !== normIncoming
}

/**
 * Mescla uma lista de nomes anteriores com um possível nome antigo adicional,
 * removendo vazios, duplicatas (case-insensitive) e o próprio nome atual.
 */
export function buildUniqueFormerNames(
  currentCompanyName: string | null | undefined,
  existingFormerNames?: string[] | null,
  additionalFormerName?: string | null,
): string[] {
  const normCurrent = normalizeSupplierCompanyName(currentCompanyName)
  const seen = new Set<string>()
  const result: string[] = []

  const candidates = [
    ...(Array.isArray(existingFormerNames) ? existingFormerNames : []),
    ...(additionalFormerName ? [additionalFormerName] : []),
  ]

  for (const raw of candidates) {
    const trimmed = String(raw || '').trim()
    if (!trimmed) continue
    const norm = normalizeSupplierCompanyName(trimmed)
    if (!norm || norm === normCurrent || seen.has(norm)) continue
    seen.add(norm)
    result.push(trimmed)
  }

  return result
}

/**
 * Filtro customizado para autocompletes de seleção de fornecedores.
 * Permite buscar tanto pela Razão Social atual quanto por Razões Sociais anteriores (`former_company_names`)
 * e pelo CNPJ (com formatação, sem formatação ou trechos numéricos).
 */
export function filterSupplierOption(_value: unknown, query: string, item?: unknown): boolean {
  if (!query) return true
  const queryStr = String(query).trim()
  if (!queryStr) return true

  let supplier: (Partial<SupplierRow> & { former_company_names?: string[] | null }) | null = null
  if (item && typeof item === 'object') {
    if ('raw' in item && item.raw && typeof item.raw === 'object') {
      supplier = item.raw as SupplierRow
    } else {
      supplier = item as SupplierRow
    }
  }

  if (!supplier) return false

  const cleanQuery = queryStr.toLowerCase()
  const normalizedQuery = cleanQuery.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const queryDigits = cleanQuery.replace(/\D/g, '')

  // 1. Busca por Razão Social atual (insensível a maiúsculas e acentos)
  const companyName = String(supplier.company_name || '').toLowerCase()
  const normalizedCompanyName = companyName.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (normalizedCompanyName.includes(normalizedQuery)) {
    return true
  }

  // 2. Busca por Razões Sociais Anteriores (former_company_names)
  if (Array.isArray(supplier.former_company_names)) {
    for (const former of supplier.former_company_names) {
      const normalizedFormer = String(former || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
      if (normalizedFormer.includes(normalizedQuery)) {
        return true
      }
    }
  }

  // 3. Busca por CNPJ
  const cnpj = String(supplier.cnpj || '')
  const cnpjDigits = cnpj.replace(/\D/g, '')

  // Correspondência textual direta na string original do CNPJ
  if (cnpj.toLowerCase().includes(cleanQuery)) {
    return true
  }

  // Correspondência na versão formatada do CNPJ (ex: 12.345.678/0001-90)
  const formattedCnpj = formatCnpj(cnpj).toLowerCase()
  if (formattedCnpj.includes(cleanQuery)) {
    return true
  }

  // Se o usuário digitou dígitos, compara contra os números limpos do CNPJ
  if (queryDigits.length > 0 && cnpjDigits.includes(queryDigits)) {
    return true
  }

  return false
}
