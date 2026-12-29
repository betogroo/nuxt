import type { Database } from '~/types/database.types'
import { resolveDemandYear } from '~/utils/demandYear'
import {
  ensureProductDefaultAndFinalUnits,
  upsertDemandProductItem,
} from '~/utils/demandItemDependencies'
import type { DemandModality } from '~/utils/demandModality'
import { resolveDemandBudgetCodes } from '~/constants/demand-budget'

export type WarehouseSheetRow = Database['public']['Tables']['warehouse_sheets']['Row']
export type WarehouseSheetItemRow = Database['public']['Tables']['warehouse_sheet_items']['Row']

export type WarehouseSheetPopulateMode = 'all_active' | 'purchased_only' | 'empty'

export interface WarehouseSheetItemWithRelations extends WarehouseSheetItemRow {
  product?: {
    id: string
    name: string
    cat_mat: number | null
    cat_bec: number | null
    expense_nature_id: string
    expense_natures?: { id: string; name: string } | null
    product_units?: { unit_id: string; measurement_units?: { id: string; name: string } | null }[]
  } | null
  unit?: { id: string; name: string } | null
  transferred_demand?: {
    id: string
    name: string
    internal_process_number: string | null
    status: string
  } | null
}

export interface WarehouseSheetWithSummary extends WarehouseSheetRow {
  profiles?: { name: string | null } | null
  warehouse_sheet_items?: {
    id: string
    requested_quantity: number | null
    transferred_demand_id: string | null
  }[]
}

export interface WarehouseSheetDetail extends WarehouseSheetRow {
  profiles?: { name: string | null } | null
  items: WarehouseSheetItemWithRelations[]
}

export interface WarehouseCatalogProduct {
  id: string
  name: string
  cat_mat: number | null
  cat_bec: number | null
  expense_nature_id: string
  is_active: boolean
  expense_natures?: { id: string; name: string } | null
  product_units?: { unit_id: string }[]
}

export interface PurchasedDemandSource {
  id: string
  status: string | null
  internal_process_number: string | null
  dispute_date: string | null
  created_at: string | null
  deleted_at: string | null
  demand_products?:
    | {
        product_id: string | null
        quantity: number | null
        unit_id: string | null
        commitment_number: string | null
        execution_status: string | null
      }[]
    | null
}

export interface DemandExpenseNaturesSource {
  id: string
  name: string
  status: string | null
  internal_process_number: string | null
  dispute_date: string | null
  created_at: string | null
  deleted_at: string | null
  is_historical?: boolean | null
  demand_products?:
    | {
        product?: {
          expense_nature_id: string | null
        } | null
      }[]
    | null
}

export interface PastDemandExpenseNatureSummary {
  id: string
  name: string
  status: string | null
  internal_process_number: string | null
  year: number
  expense_nature_ids: string[]
}

export interface ProductPurchasedYearStat {
  quantity: number
  lastUnitId: string | null
}

const PURCHASED_EXECUTION_STATUSES = new Set<string>([
  'commitment_issued',
  'commitment_sent',
  'commitment_confirmed',
  'shipped',
  'delivered',
  'bank_order_issued',
  'commitment_published',
  'completed',
])

/**
 * Checks whether a demand item counts as effectively purchased in its fiscal year.
 * Requires an issued commitment number OR an execution status at/past commitment_issued,
 * never counting failed/deserted/cancelled/error items even inside completed demands.
 */
export function isDemandItemEffectivelyPurchased(item: {
  commitment_number?: string | null
  execution_status?: string | null
}): boolean {
  if (item.execution_status === 'cancelled' || item.execution_status === 'error') return false
  if (item.commitment_number && String(item.commitment_number).trim().length > 0) return true
  if (item.execution_status && PURCHASED_EXECUTION_STATUSES.has(item.execution_status)) return true
  return false
}

/**
 * Pure aggregator: computes total purchased quantity per `product_id` in `referenceYear`.
 */
export function calculateProductPurchasedStatsByYear(
  demands: PurchasedDemandSource[] | null | undefined,
  referenceYear: number,
): Map<string, ProductPurchasedYearStat> {
  const stats = new Map<string, ProductPurchasedYearStat>()
  if (!demands || demands.length === 0) return stats

  for (const demand of demands) {
    if (demand.deleted_at || demand.status === 'cancelled') continue
    if (resolveDemandYear(demand) !== referenceYear) continue

    const items = demand.demand_products || []
    for (const item of items) {
      if (!item.product_id) continue
      if (!isDemandItemEffectivelyPurchased(item)) continue

      const qty = Number(item.quantity) || 0
      if (qty <= 0) continue

      const current = stats.get(item.product_id)
      if (current) {
        current.quantity = Number((current.quantity + qty).toFixed(4))
        if (!current.lastUnitId && item.unit_id) {
          current.lastUnitId = item.unit_id
        }
      } else {
        stats.set(item.product_id, {
          quantity: Number(qty.toFixed(4)),
          lastUnitId: item.unit_id || null,
        })
      }
    }
  }

  return stats
}

export function isWarehouseSheetItemReadOnly(
  item: Pick<WarehouseSheetItemRow, 'transferred_demand_id'> | null | undefined,
): boolean {
  return Boolean(item?.transferred_demand_id)
}

const TRANSFER_ELIGIBLE_DEMAND_STATUSES = new Set<string>([
  'planning',
  'quotation',
  'bidding_notice',
])

export function isDemandEligibleForTransfer(
  demand: { status?: string | null; deleted_at?: string | null } | null | undefined,
): boolean {
  if (!demand) return false
  if (demand.deleted_at) return false
  if (!demand.status) return false
  return TRANSFER_ELIGIBLE_DEMAND_STATUSES.has(demand.status)
}

export interface ParsedWarehouseQuantity {
  valid: boolean
  value: number | null
}

/**
 * Normalizes a user-typed quantity input (accepts empty string, integer, or decimal with dot/comma).
 */
export function parseWarehouseQuantityInput(
  rawValue: string | number | null | undefined,
): ParsedWarehouseQuantity {
  if (rawValue === null || rawValue === undefined) {
    return { valid: true, value: null }
  }
  const normalized = String(rawValue).trim().replace(',', '.')
  if (normalized === '') {
    return { valid: true, value: null }
  }
  const parsed = Number(normalized)
  if (Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed < 0) {
    return { valid: false, value: null }
  }
  return { valid: true, value: parsed }
}

/**
 * Removes `removedNatureId` from `currentNatureIds` if no remaining item uses that nature.
 */
export function removeOrphanedExpenseNature(
  currentNatureIds: string[],
  removedNatureId: string | null | undefined,
  remainingItemNatureIds: Array<string | null | undefined>,
): { nextNatureIds: string[]; wasRemoved: boolean } {
  const normalizedRemoved = removedNatureId?.trim()
  if (!normalizedRemoved || !currentNatureIds.includes(normalizedRemoved)) {
    return { nextNatureIds: [...currentNatureIds], wasRemoved: false }
  }

  const stillUsed = remainingItemNatureIds.some((id) => id?.trim() === normalizedRemoved)
  if (stillUsed) {
    return { nextNatureIds: [...currentNatureIds], wasRemoved: false }
  }

  return {
    nextNatureIds: currentNatureIds.filter((id) => id !== normalizedRemoved),
    wasRemoved: true,
  }
}

/**
 * Appends `addedNatureId` to `currentNatureIds` if it is non-empty and not yet present.
 */
export function addMissingExpenseNature(
  currentNatureIds: string[],
  addedNatureId: string | null | undefined,
): { nextNatureIds: string[]; wasAdded: boolean } {
  const normalizedAdded = addedNatureId?.trim()
  if (!normalizedAdded || currentNatureIds.includes(normalizedAdded)) {
    return { nextNatureIds: [...currentNatureIds], wasAdded: false }
  }

  return {
    nextNatureIds: [...currentNatureIds, normalizedAdded],
    wasAdded: true,
  }
}

/**
 * Reconciles `currentNatureIds` against the actual `itemNatureIds` present on the sheet.
 * Preserves existing order for kept natures and appends any newly discovered natures.
 * If the sheet has no items, keeps `currentNatureIds` untouched.
 */
export function reconcileSheetExpenseNatures(
  currentNatureIds: string[],
  itemNatureIds: Array<string | null | undefined>,
): { nextNatureIds: string[]; changed: boolean } {
  if (itemNatureIds.length === 0) {
    return { nextNatureIds: [...currentNatureIds], changed: false }
  }

  const presentSet = new Set<string>()
  const orderedPresent: string[] = []
  for (const rawId of itemNatureIds) {
    const trimmed = rawId?.trim()
    if (trimmed && !presentSet.has(trimmed)) {
      presentSet.add(trimmed)
      orderedPresent.push(trimmed)
    }
  }

  const kept = currentNatureIds.filter((id) => presentSet.has(id))
  const keptSet = new Set(kept)
  const added = orderedPresent.filter((id) => !keptSet.has(id))
  const nextNatureIds = [...kept, ...added]

  const changed =
    nextNatureIds.length !== currentNatureIds.length ||
    nextNatureIds.some((id, idx) => id !== currentNatureIds[idx])

  return { nextNatureIds, changed }
}

/**
 * Extracts unique, sorted expense nature IDs from a demand's products.
 */
export function extractExpenseNaturesFromDemand(
  demand: Pick<DemandExpenseNaturesSource, 'demand_products'> | null | undefined,
): string[] {
  const unique = new Set<string>()
  for (const item of demand?.demand_products || []) {
    const natureId = item.product?.expense_nature_id?.trim()
    if (natureId) {
      unique.add(natureId)
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b))
}

/**
 * Builds selectable past demand summaries containing at least one expense nature.
 * Excludes deleted and cancelled demands, resolves fiscal year via `resolveDemandYear`,
 * and sorts most recent first.
 */
export function buildPastDemandExpenseNatureSummaries(
  demands: DemandExpenseNaturesSource[] | null | undefined,
): PastDemandExpenseNatureSummary[] {
  if (!demands || demands.length === 0) return []

  const summaries: Array<PastDemandExpenseNatureSummary & { _createdAt: string }> = []

  for (const demand of demands) {
    if (demand.deleted_at || demand.status === 'cancelled') continue
    const expenseNatureIds = extractExpenseNaturesFromDemand(demand)
    if (expenseNatureIds.length === 0) continue

    summaries.push({
      id: demand.id,
      name: demand.name,
      status: demand.status,
      internal_process_number: demand.internal_process_number,
      year: resolveDemandYear(demand),
      expense_nature_ids: expenseNatureIds,
      _createdAt: demand.created_at || '',
    })
  }

  summaries.sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year
    if (b._createdAt !== a._createdAt) return b._createdAt.localeCompare(a._createdAt)
    return a.name.localeCompare(b.name)
  })

  return summaries.map(({ _createdAt: _ignored, ...rest }) => rest)
}

/**
 * Computes the deduplicated, sorted union of expense nature IDs across the selected demands.
 */
export function collectExpenseNatureIdsFromDemands(
  demands: Pick<PastDemandExpenseNatureSummary, 'id' | 'expense_nature_ids'>[] | null | undefined,
  selectedDemandIds: string[] | null | undefined,
): string[] {
  if (!demands || !selectedDemandIds || selectedDemandIds.length === 0) return []

  const selectedSet = new Set(selectedDemandIds)
  const natureSet = new Set<string>()

  for (const demand of demands) {
    if (!selectedSet.has(demand.id)) continue
    for (const rawId of demand.expense_nature_ids) {
      const trimmed = rawId?.trim()
      if (trimmed) {
        natureSet.add(trimmed)
      }
    }
  }

  return Array.from(natureSet).sort((a, b) => a.localeCompare(b))
}

export interface CreateWarehouseSheetInput {
  title: string
  reference_year: number
  expense_nature_ids: string[]
  description?: string | null
  populateMode: WarehouseSheetPopulateMode
  sourceDemandLabels?: string[]
}

export interface CreateDemandForTransferInput {
  name: string
  type: Database['public']['Enums']['demand_type']
  modality: DemandModality
}

export const useWarehouseSheets = () => {
  const supabase = useSupabaseClient<Database>()
  const { userId } = useCurrentUserId()
  const { logAction } = useLogger()
  const { createDemand } = useDemands()

  const fetchPurchasedDemandsSource = async (): Promise<PurchasedDemandSource[]> => {
    const { data, error } = await supabase
      .from('demands')
      .select(
        'id, status, internal_process_number, dispute_date, created_at, deleted_at, demand_products(product_id, quantity, unit_id, commitment_number, execution_status)',
      )
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })

    if (error) throw error
    return (data || []) as unknown as PurchasedDemandSource[]
  }

  const fetchPurchasedStatsForYear = async (
    referenceYear: number,
  ): Promise<Map<string, ProductPurchasedYearStat>> => {
    const demands = await fetchPurchasedDemandsSource()
    return calculateProductPurchasedStatsByYear(demands, referenceYear)
  }

  const fetchPastDemandsWithExpenseNatures = async (): Promise<
    PastDemandExpenseNatureSummary[]
  > => {
    const { data, error } = await supabase
      .from('demands')
      .select(
        'id, name, status, internal_process_number, dispute_date, created_at, deleted_at, is_historical, demand_products(product:products(expense_nature_id))',
      )
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false })

    if (error) throw error
    return buildPastDemandExpenseNatureSummaries(
      (data || []) as unknown as DemandExpenseNaturesSource[],
    )
  }

  const fetchCatalogProducts = async (
    expenseNatureIds?: string[],
  ): Promise<WarehouseCatalogProduct[]> => {
    let query = supabase
      .from('products')
      .select(
        'id, name, cat_mat, cat_bec, expense_nature_id, is_active, expense_natures(id, name), product_units(unit_id)',
      )
      .eq('is_active', true)
      .order('name', { ascending: true })

    if (expenseNatureIds && expenseNatureIds.length > 0) {
      query = query.in('expense_nature_id', expenseNatureIds)
    }

    const { data, error } = await query
    if (error) throw error
    return (data || []) as unknown as WarehouseCatalogProduct[]
  }

  const fetchSheets = async (): Promise<WarehouseSheetWithSummary[]> => {
    const { data, error } = await supabase
      .from('warehouse_sheets')
      .select(
        '*, profiles:created_by(name), warehouse_sheet_items(id, requested_quantity, transferred_demand_id)',
      )
      .order('created_at', { ascending: false })

    if (error) throw error
    return (data || []) as unknown as WarehouseSheetWithSummary[]
  }

  const fetchSheetById = async (sheetId: string): Promise<WarehouseSheetDetail | null> => {
    const [sheetRes, itemsRes] = await Promise.all([
      supabase
        .from('warehouse_sheets')
        .select('*, profiles:created_by(name)')
        .eq('id', sheetId)
        .maybeSingle(),
      supabase
        .from('warehouse_sheet_items')
        .select(
          '*, product:products(id, name, cat_mat, cat_bec, expense_nature_id, expense_natures(id, name), product_units(unit_id, measurement_units(id, name))), unit:measurement_units(id, name), transferred_demand:demands(id, name, internal_process_number, status)',
        )
        .eq('sheet_id', sheetId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ])

    if (sheetRes.error) throw sheetRes.error
    if (itemsRes.error) throw itemsRes.error
    if (!sheetRes.data) return null

    return {
      ...(sheetRes.data as unknown as WarehouseSheetRow & {
        profiles?: { name: string | null } | null
      }),
      items: (itemsRes.data || []) as unknown as WarehouseSheetItemWithRelations[],
    }
  }

  const createSheet = async (input: CreateWarehouseSheetInput): Promise<WarehouseSheetRow> => {
    const referenceYear = Math.trunc(Number(input.reference_year))
    const targetYear = referenceYear + 1
    const natureIds = Array.from(new Set(input.expense_nature_ids.filter(Boolean)))

    if (natureIds.length === 0) {
      throw new Error('Selecione pelo menos uma natureza de despesa.')
    }

    const { data: createdSheet, error: sheetError } = await supabase
      .from('warehouse_sheets')
      .insert({
        title: input.title.trim(),
        description: input.description?.trim() || null,
        reference_year: referenceYear,
        target_year: targetYear,
        expense_nature_ids: natureIds,
        created_by: userId.value || null,
      })
      .select()
      .single()

    if (sheetError) throw sheetError

    if (input.populateMode !== 'empty') {
      const [products, purchasedStats] = await Promise.all([
        fetchCatalogProducts(natureIds),
        fetchPurchasedStatsForYear(referenceYear),
      ])

      const candidates =
        input.populateMode === 'purchased_only'
          ? products.filter((p) => (purchasedStats.get(p.id)?.quantity || 0) > 0)
          : products

      if (candidates.length > 0) {
        const rowsToInsert: Database['public']['Tables']['warehouse_sheet_items']['Insert'][] =
          candidates.map((prod, idx) => {
            const stat = purchasedStats.get(prod.id)
            const fallbackUnitId = prod.product_units?.[0]?.unit_id || null
            return {
              sheet_id: createdSheet.id,
              product_id: prod.id,
              unit_id: stat?.lastUnitId || fallbackUnitId,
              previous_year_quantity: stat?.quantity || 0,
              requested_quantity: null,
              sort_order: idx + 1,
            }
          })

        const { error: itemsError } = await supabase
          .from('warehouse_sheet_items')
          .insert(rowsToInsert)

        if (itemsError) throw itemsError
      }
    }

    const sourceDemandsSuffix =
      input.sourceDemandLabels && input.sourceDemandLabels.length > 0
        ? ` | a partir de ${input.sourceDemandLabels.length} demanda(s): ${input.sourceDemandLabels.join(', ')}`
        : ''

    await logAction(
      'CREATE_WAREHOUSE_SHEET',
      `Planilha de almoxarifado criada: ${createdSheet.title} (base ${referenceYear} -> compras ${targetYear}${sourceDemandsSuffix})`,
      userId.value || undefined,
    )

    return createdSheet as WarehouseSheetRow
  }

  const updateSheetMetadata = async (
    sheetId: string,
    patch: { title?: string; description?: string | null; expense_nature_ids?: string[] },
  ): Promise<void> => {
    const { error } = await supabase
      .from('warehouse_sheets')
      .update({
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.description !== undefined
          ? { description: patch.description?.trim() || null }
          : {}),
        ...(patch.expense_nature_ids !== undefined
          ? { expense_nature_ids: Array.from(new Set(patch.expense_nature_ids.filter(Boolean))) }
          : {}),
      })
      .eq('id', sheetId)

    if (error) throw error
    await logAction(
      'UPDATE_WAREHOUSE_SHEET',
      `Planilha de almoxarifado atualizada: ${sheetId}`,
      userId.value || undefined,
    )
  }

  const deleteSheet = async (sheetId: string): Promise<void> => {
    const { data: transferredItems, error: checkErr } = await supabase
      .from('warehouse_sheet_items')
      .select('id')
      .eq('sheet_id', sheetId)
      .not('transferred_demand_id', 'is', null)
      .limit(1)

    if (checkErr) throw checkErr
    if (transferredItems && transferredItems.length > 0) {
      throw new Error(
        'Não é possível excluir uma planilha que já possui itens transportados para processos.',
      )
    }

    const { error } = await supabase.from('warehouse_sheets').delete().eq('id', sheetId)
    if (error) throw error

    await logAction(
      'DELETE_WAREHOUSE_SHEET',
      `Planilha de almoxarifado excluída: ${sheetId}`,
      userId.value || undefined,
    )
  }

  const addSheetItem = async (params: {
    sheetId: string
    productId: string
    referenceYear: number
    expenseNatureId?: string | null
    fallbackUnitId?: string | null
    currentMaxSortOrder?: number
  }): Promise<{ addedExpenseNatureId: string | null }> => {
    const stats = await fetchPurchasedStatsForYear(params.referenceYear)
    const stat = stats.get(params.productId)

    let unitId = stat?.lastUnitId || params.fallbackUnitId || null
    if (!unitId) {
      const { data: prodUnits } = await supabase
        .from('product_units')
        .select('unit_id')
        .eq('product_id', params.productId)
        .limit(1)
      unitId = prodUnits?.[0]?.unit_id || null
    }

    const { error } = await supabase.from('warehouse_sheet_items').insert({
      sheet_id: params.sheetId,
      product_id: params.productId,
      unit_id: unitId,
      previous_year_quantity: stat?.quantity || 0,
      requested_quantity: null,
      sort_order: (params.currentMaxSortOrder ?? 0) + 1,
    })

    if (error) {
      if (error.code === '23505') {
        throw new Error('Este produto já está incluído na planilha.')
      }
      throw error
    }

    let natureId = params.expenseNatureId?.trim() || null
    if (!natureId) {
      const { data: prodRow } = await supabase
        .from('products')
        .select('expense_nature_id')
        .eq('id', params.productId)
        .maybeSingle()
      natureId = prodRow?.expense_nature_id?.trim() || null
    }

    if (!natureId) {
      return { addedExpenseNatureId: null }
    }

    const { data: sheetRow, error: sheetFetchError } = await supabase
      .from('warehouse_sheets')
      .select('expense_nature_ids')
      .eq('id', params.sheetId)
      .maybeSingle()

    if (sheetFetchError) throw sheetFetchError

    const currentNatures = sheetRow?.expense_nature_ids || []
    const { nextNatureIds, wasAdded } = addMissingExpenseNature(currentNatures, natureId)

    if (wasAdded) {
      const { error: updateSheetError } = await supabase
        .from('warehouse_sheets')
        .update({ expense_nature_ids: nextNatureIds })
        .eq('id', params.sheetId)
      if (updateSheetError) throw updateSheetError
      return { addedExpenseNatureId: natureId }
    }

    return { addedExpenseNatureId: null }
  }

  const addMissingProductsFromNatures = async (params: {
    sheetId: string
    expenseNatureIds: string[]
    referenceYear: number
    existingProductIds: string[]
    currentMaxSortOrder: number
    onlyPurchased?: boolean
  }): Promise<number> => {
    const [products, stats] = await Promise.all([
      fetchCatalogProducts(params.expenseNatureIds),
      fetchPurchasedStatsForYear(params.referenceYear),
    ])

    const existingSet = new Set(params.existingProductIds)
    const missing = products.filter((p) => {
      if (existingSet.has(p.id)) return false
      if (params.onlyPurchased) {
        return (stats.get(p.id)?.quantity || 0) > 0
      }
      return true
    })

    if (missing.length === 0) return 0

    const rows: Database['public']['Tables']['warehouse_sheet_items']['Insert'][] = missing.map(
      (prod, idx) => {
        const stat = stats.get(prod.id)
        return {
          sheet_id: params.sheetId,
          product_id: prod.id,
          unit_id: stat?.lastUnitId || prod.product_units?.[0]?.unit_id || null,
          previous_year_quantity: stat?.quantity || 0,
          requested_quantity: null,
          sort_order: params.currentMaxSortOrder + idx + 1,
        }
      },
    )

    const { error } = await supabase.from('warehouse_sheet_items').insert(rows)
    if (error) throw error
    return rows.length
  }

  const updateSheetItem = async (
    item: Pick<WarehouseSheetItemRow, 'id' | 'transferred_demand_id'>,
    patch: {
      requested_quantity?: number | null
      unit_id?: string | null
      notes?: string | null
    },
  ): Promise<void> => {
    if (isWarehouseSheetItemReadOnly(item)) {
      throw new Error('Este item já foi transportado para um processo e é somente leitura.')
    }

    const normalizedQty =
      patch.requested_quantity === undefined
        ? undefined
        : patch.requested_quantity === null
          ? null
          : Math.max(0, Number(patch.requested_quantity))

    const { error } = await supabase
      .from('warehouse_sheet_items')
      .update({
        ...(normalizedQty !== undefined ? { requested_quantity: normalizedQty } : {}),
        ...(patch.unit_id !== undefined ? { unit_id: patch.unit_id } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes?.trim() || null } : {}),
      })
      .eq('id', item.id)

    if (error) throw error
  }

  const removeSheetItem = async (
    item: Pick<WarehouseSheetItemRow, 'id' | 'transferred_demand_id'> & {
      sheet_id?: string
      product?: { expense_nature_id?: string | null } | null
    },
  ): Promise<{ removedExpenseNatureId: string | null }> => {
    if (isWarehouseSheetItemReadOnly(item)) {
      throw new Error('Itens já transportados para um processo não podem ser removidos.')
    }

    const { error } = await supabase.from('warehouse_sheet_items').delete().eq('id', item.id)
    if (error) throw error

    const removedNatureId = item.product?.expense_nature_id?.trim() || null
    if (!item.sheet_id || !removedNatureId) {
      return { removedExpenseNatureId: null }
    }

    const [sheetRes, remainingRes] = await Promise.all([
      supabase
        .from('warehouse_sheets')
        .select('expense_nature_ids')
        .eq('id', item.sheet_id)
        .maybeSingle(),
      supabase
        .from('warehouse_sheet_items')
        .select('product:products(expense_nature_id)')
        .eq('sheet_id', item.sheet_id),
    ])

    if (sheetRes.error) throw sheetRes.error
    if (remainingRes.error) throw remainingRes.error

    const currentNatures = sheetRes.data?.expense_nature_ids || []
    const remainingNatures = (
      (remainingRes.data || []) as unknown as Array<{
        product?: { expense_nature_id?: string | null } | null
      }>
    ).map((row) => row.product?.expense_nature_id || null)

    const { nextNatureIds, wasRemoved } = removeOrphanedExpenseNature(
      currentNatures,
      removedNatureId,
      remainingNatures,
    )

    if (wasRemoved) {
      const { error: updateSheetError } = await supabase
        .from('warehouse_sheets')
        .update({ expense_nature_ids: nextNatureIds })
        .eq('id', item.sheet_id)
      if (updateSheetError) throw updateSheetError
      return { removedExpenseNatureId: removedNatureId }
    }

    return { removedExpenseNatureId: null }
  }

  const refreshPreviousYearQuantities = async (
    sheet: WarehouseSheetDetail,
  ): Promise<{ updatedItemsCount: number; naturesSynced: boolean }> => {
    const stats = await fetchPurchasedStatsForYear(sheet.reference_year)
    const editableItems = sheet.items.filter((item) => !isWarehouseSheetItemReadOnly(item))

    let updatedItemsCount = 0
    for (const item of editableItems) {
      const nextQty = stats.get(item.product_id)?.quantity || 0
      if (Number(item.previous_year_quantity) !== nextQty) {
        const { error } = await supabase
          .from('warehouse_sheet_items')
          .update({ previous_year_quantity: nextQty })
          .eq('id', item.id)
        if (error) throw error
        updatedItemsCount++
      }
    }

    const { nextNatureIds, changed: naturesSynced } = reconcileSheetExpenseNatures(
      sheet.expense_nature_ids || [],
      sheet.items.map((item) => item.product?.expense_nature_id || null),
    )

    if (naturesSynced) {
      const { error: updateSheetError } = await supabase
        .from('warehouse_sheets')
        .update({ expense_nature_ids: nextNatureIds })
        .eq('id', sheet.id)
      if (updateSheetError) throw updateSheetError
    }

    return { updatedItemsCount, naturesSynced }
  }

  const resolveFallbackUnitId = async (): Promise<string | null> => {
    const { data } = await supabase
      .from('measurement_units')
      .select('id')
      .ilike('name', 'Unidade')
      .limit(1)
      .maybeSingle()

    if (data?.id) return data.id

    const { data: firstUnit } = await supabase
      .from('measurement_units')
      .select('id')
      .eq('is_active', true)
      .order('name', { ascending: true })
      .limit(1)
      .maybeSingle()

    return firstUnit?.id || null
  }

  const transferItemsToExistingDemand = async (params: {
    sheetId: string
    items: WarehouseSheetItemWithRelations[]
    demandId: string
  }): Promise<number> => {
    const validItems = params.items.filter(
      (item) => !isWarehouseSheetItemReadOnly(item) && Number(item.requested_quantity) > 0,
    )

    if (validItems.length === 0) {
      throw new Error(
        'Selecione pelo menos um item ainda não transportado com quantidade a comprar maior que zero.',
      )
    }

    const { data: targetDemand, error: targetDemandError } = await supabase
      .from('demands')
      .select('id, status, deleted_at')
      .eq('id', params.demandId)
      .maybeSingle()

    if (targetDemandError) throw targetDemandError
    if (!isDemandEligibleForTransfer(targetDemand)) {
      throw new Error(
        'Não é possível transportar itens para demandas que já estão em disputa, homologação, concluídas ou canceladas.',
      )
    }

    const defaultFallbackUnitId = await resolveFallbackUnitId()
    const depCtx = {
      supabase,
      userId: userId.value || undefined,
      logAction,
    }

    const nowIso = new Date().toISOString()
    let transferredCount = 0

    for (const item of validItems) {
      const finalUnitId =
        item.unit_id || item.product?.product_units?.[0]?.unit_id || defaultFallbackUnitId

      if (!finalUnitId) {
        throw new Error(
          `Não foi possível determinar a unidade de medida para "${item.product?.name || item.product_id}". Selecione uma unidade na planilha antes de transportar.`,
        )
      }

      await ensureProductDefaultAndFinalUnits(supabase, item.product_id, finalUnitId)
      await upsertDemandProductItem(depCtx, {
        demandId: params.demandId,
        productId: item.product_id,
        unitId: finalUnitId,
        aliasId: null,
        quantity: Number(item.requested_quantity),
        referencePrice: 0,
      })

      const { error: markErr } = await supabase
        .from('warehouse_sheet_items')
        .update({
          unit_id: finalUnitId,
          transferred_demand_id: params.demandId,
          transferred_at: nowIso,
          transferred_by: userId.value || null,
        })
        .eq('id', item.id)

      if (markErr) throw markErr
      transferredCount++
    }

    await logAction(
      'TRANSFER_WAREHOUSE_SHEET_ITEMS',
      `${transferredCount} item(ns) da planilha ${params.sheetId} transportado(s) para o processo ${params.demandId}`,
      userId.value || undefined,
    )

    return transferredCount
  }

  const transferItemsToNewDemand = async (params: {
    sheetId: string
    items: WarehouseSheetItemWithRelations[]
    demand: CreateDemandForTransferInput
  }): Promise<{ demandId: string; transferredCount: number }> => {
    const budgetDefaults = resolveDemandBudgetCodes(params.demand.type)
    const createdDemand = await createDemand({
      name: params.demand.name.trim(),
      type: params.demand.type,
      modality: params.demand.modality,
      status: 'planning',
      work_program: budgetDefaults.workProgram,
      ptres: budgetDefaults.ptres,
      user_id: userId.value || undefined,
    })

    const transferredCount = await transferItemsToExistingDemand({
      sheetId: params.sheetId,
      items: params.items,
      demandId: createdDemand.id,
    })

    return {
      demandId: createdDemand.id,
      transferredCount,
    }
  }

  return {
    fetchSheets,
    fetchSheetById,
    fetchCatalogProducts,
    fetchPurchasedStatsForYear,
    fetchPastDemandsWithExpenseNatures,
    createSheet,
    updateSheetMetadata,
    deleteSheet,
    addSheetItem,
    addMissingProductsFromNatures,
    updateSheetItem,
    removeSheetItem,
    refreshPreviousYearQuantities,
    transferItemsToExistingDemand,
    transferItemsToNewDemand,
  }
}
