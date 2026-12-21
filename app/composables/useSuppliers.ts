import type { Database } from '~/types/database.types'
import { getItemDisputeResult, getItemSubtotal } from '~/utils/bids'
import { findSameRootSuppliers, formatCnpjRoot, getCnpjRoot } from '~/utils/cnpj'
import { formatCnpj } from '~/utils/formatters'
import { buildUniqueFormerNames } from '~/utils/supplierFilter'
import type { TechnicalCertificateItem } from '~/utils/technicalCapacityCertificate'

export type SupplierRow = Database['public']['Tables']['suppliers']['Row']
export type SupplierInsert = Database['public']['Tables']['suppliers']['Insert']
export type SupplierUpdate = Database['public']['Tables']['suppliers']['Update']

export interface SupplierWonItem {
  id: string
  demand_id: string
  product_name_snapshot: string | null
  unit_name_snapshot: string | null
  quantity: number
  reference_price: number | null
  winning_bid_amount: number
  subtotal: number
}

export interface SupplierWonDemand {
  demand_id: string
  demand_name: string
  process_number: string | null
  contract_number?: string | null
  bidding_notice_number?: string | null
  internal_process_number?: string | null
  status: Database['public']['Enums']['demand_status']
  type: Database['public']['Enums']['demand_type']
  dispute_date: string | null
  items_count: number
  participated_items_count?: number
  disqualified_items_count?: number
  did_win_any?: boolean
  total_amount: number
  supplier_name_snapshot?: string | null
  items: SupplierWonItem[]
}

export interface SupplierWonDemandsSummary {
  totalDemandsWon: number
  totalDemandsParticipated?: number
  totalItemsWon: number
  totalItemsParticipated?: number
  totalAmountWon: number
  averageDemandAmount: number
  demands: SupplierWonDemand[]
  participatedDemands?: SupplierWonDemand[]
}

export interface ProductWithRelations {
  id: string
  demand_id: string
  product_name_snapshot: string | null
  unit_name_snapshot: string | null
  quantity: number
  reference_price: number | null
  execution_status?: Database['public']['Enums']['demand_item_execution_status'] | null
  demands: {
    id: string
    name: string
    process_number: string | null
    contract_number?: string | null
    bidding_notice_number?: string | null
    internal_process_number?: string | null
    status: Database['public']['Enums']['demand_status']
    type: Database['public']['Enums']['demand_type']
    dispute_date: string | null
  } | null
  demand_product_bids: {
    id: string
    supplier_id: string
    supplier_name_snapshot?: string | null
    amount: number
    status?: Database['public']['Enums']['bid_status'] | null
    created_at?: string | null
  }[]
}

export const useSuppliers = () => {
  const supabase = useSupabaseClient<Database>()
  const user = useSupabaseUser()
  const { logAction } = useLogger()

  const fetchSuppliers = async (params: {
    page: number
    itemsPerPage: number
    searchQuery: string
  }) => {
    const from = (params.page - 1) * params.itemsPerPage
    const to = from + params.itemsPerPage - 1

    let query = supabase
      .from('suppliers')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)

    if (params.searchQuery) {
      const cleanRoot = getCnpjRoot(params.searchQuery)
      if (cleanRoot) {
        const formattedRoot = formatCnpjRoot(cleanRoot)
        query = query.or(
          `company_name.ilike.%${params.searchQuery}%,cnpj.ilike.%${params.searchQuery}%,cnpj.ilike.${cleanRoot}%,cnpj.ilike.${formattedRoot}%,email.ilike.%${params.searchQuery}%`,
        )
      } else {
        query = query.or(
          `company_name.ilike.%${params.searchQuery}%,cnpj.ilike.%${params.searchQuery}%,email.ilike.%${params.searchQuery}%`,
        )
      }
    }

    const { data, count, error } = await query

    if (error) {
      console.error(error)
      throw error
    }

    return { data: data as SupplierRow[], count: count || 0 }
  }

  const fetchSupplierById = async (id: string) => {
    const { data, error } = await supabase.from('suppliers').select('*').eq('id', id).single()
    if (error) throw error
    return data as SupplierRow
  }
  const fetchAllActiveSuppliers = async () => {
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('is_active', true)
      .order('company_name', { ascending: true })

    if (error) throw error
    return data as SupplierRow[]
  }

  const createSupplier = async (payload: SupplierInsert) => {
    const { error } = await supabase.from('suppliers').insert(payload)

    if (error) throw error

    await logAction(
      'CREATE_SUPPLIER',
      `Novo fornecedor cadastrado: ${payload.company_name} (${payload.cnpj})`,
      user.value?.id,
    )
  }

  const createSupplierFast = async (
    paramOrCnpj:
      | string
      | {
          cnpj: string
          name?: string
          company_name?: string
          email?: string | null
        },
    company_name?: string,
    email?: string | null,
  ): Promise<SupplierRow> => {
    let cnpj: string
    let name: string
    let mail: string | null

    if (typeof paramOrCnpj === 'object') {
      cnpj = paramOrCnpj.cnpj
      name = paramOrCnpj.company_name || paramOrCnpj.name || ''
      mail = paramOrCnpj.email || null
    } else {
      cnpj = paramOrCnpj
      name = company_name || ''
      mail = email || null
    }

    const payload: SupplierInsert = { cnpj, company_name: name, email: mail }
    const { data, error } = await supabase.from('suppliers').insert(payload).select().single()

    if (error) throw error

    await logAction(
      'CREATE_SUPPLIER_FAST',
      `Fornecedor cadastrado rapidamente na cotação: ${name} (${cnpj})`,
      user.value?.id,
    )

    return data as SupplierRow
  }

  const updateSupplier = async (id: string, payload: SupplierUpdate) => {
    const { error } = await supabase.from('suppliers').update(payload).eq('id', id)

    if (error) throw error

    await logAction(
      'UPDATE_SUPPLIER',
      `Fornecedor atualizado: ${payload.company_name} (${payload.cnpj})`,
      user.value?.id,
    )
  }

  const toggleSupplierStatus = async (supplier: SupplierRow) => {
    const newStatus = !supplier.is_active
    const { error } = await supabase
      .from('suppliers')
      .update({ is_active: newStatus })
      .eq('id', supplier.id)

    if (error) throw error

    await logAction(
      'TOGGLE_SUPPLIER_STATUS',
      `Fornecedor ${supplier.company_name} alterado para ${newStatus ? 'ATIVO' : 'INATIVO'}`,
      user.value?.id,
    )
  }

  const fetchSupplierWonDemands = async (
    supplierId: string,
  ): Promise<SupplierWonDemandsSummary> => {
    const { data: supplierBids, error: bidsError } = await supabase
      .from('demand_product_bids')
      .select('demand_product_id, amount')
      .eq('supplier_id', supplierId)

    if (bidsError) {
      console.error(bidsError)
      throw bidsError
    }

    if (!supplierBids || supplierBids.length === 0) {
      return {
        totalDemandsWon: 0,
        totalDemandsParticipated: 0,
        totalItemsWon: 0,
        totalItemsParticipated: 0,
        totalAmountWon: 0,
        averageDemandAmount: 0,
        demands: [],
        participatedDemands: [],
      }
    }

    const productIds = Array.from(new Set(supplierBids.map((b) => b.demand_product_id)))

    const { data: productsData, error: productsError } = await supabase
      .from('demand_products')
      .select(
        `
        id,
        demand_id,
        product_name_snapshot,
        unit_name_snapshot,
        quantity,
        reference_price,
        execution_status,
        demands (
          id,
          name,
          process_number,
          contract_number,
          bidding_notice_number,
          internal_process_number,
          status,
          type,
          dispute_date,
          deleted_at
        ),
        demand_product_bids (
          *
        )
      `,
      )
      .in('id', productIds)

    if (productsError) {
      console.error(productsError)
      throw productsError
    }

    const wonItems: SupplierWonItem[] = []
    const demandsMap = new Map<string, SupplierWonDemand>()

    const products = (productsData || []) as unknown as ProductWithRelations[]

    for (const product of products) {
      const demand = product.demands as
        (NonNullable<ProductWithRelations['demands']> & { deleted_at?: string | null }) | null
      if (!demand || demand.deleted_at) continue

      const supplierBid = (product.demand_product_bids || []).find(
        (b) => b.supplier_id === supplierId,
      )
      if (!demandsMap.has(demand.id)) {
        demandsMap.set(demand.id, {
          demand_id: demand.id,
          demand_name: demand.name,
          process_number: demand.process_number,
          contract_number: demand.contract_number,
          bidding_notice_number: demand.bidding_notice_number,
          internal_process_number: demand.internal_process_number,
          status: demand.status,
          type: demand.type,
          dispute_date: demand.dispute_date,
          items_count: 0,
          participated_items_count: 0,
          disqualified_items_count: 0,
          did_win_any: false,
          total_amount: 0,
          supplier_name_snapshot: supplierBid?.supplier_name_snapshot?.trim() || null,
          items: [],
        })
      }

      const demandEntry = demandsMap.get(demand.id)!
      demandEntry.participated_items_count = (demandEntry.participated_items_count || 0) + 1
      if (supplierBid?.status === 'disqualified') {
        demandEntry.disqualified_items_count = (demandEntry.disqualified_items_count || 0) + 1
      }
      if (!demandEntry.supplier_name_snapshot && supplierBid?.supplier_name_snapshot?.trim()) {
        demandEntry.supplier_name_snapshot = supplierBid.supplier_name_snapshot.trim()
      }

      const dispute = getItemDisputeResult(product)

      if (
        dispute.outcome === 'winner' &&
        dispute.winningBid &&
        dispute.winningBid.supplier_id === supplierId
      ) {
        const qty = product.quantity || 1
        const subtotal = dispute.totalFinal ?? getItemSubtotal(dispute.winningAmount || 0, qty)

        const wonItem: SupplierWonItem = {
          id: product.id,
          demand_id: product.demand_id,
          product_name_snapshot: product.product_name_snapshot,
          unit_name_snapshot: product.unit_name_snapshot,
          quantity: qty,
          reference_price: product.reference_price,
          winning_bid_amount: dispute.winningAmount || 0,
          subtotal,
        }
        wonItems.push(wonItem)

        if (
          !demandEntry.supplier_name_snapshot &&
          dispute.winningBid.supplier_name_snapshot?.trim()
        ) {
          demandEntry.supplier_name_snapshot = dispute.winningBid.supplier_name_snapshot.trim()
        }
        demandEntry.items_count += 1
        demandEntry.did_win_any = true
        demandEntry.total_amount += subtotal
        demandEntry.items.push(wonItem)
      }
    }

    const sortDemands = (a: SupplierWonDemand, b: SupplierWonDemand) => {
      if (a.dispute_date && b.dispute_date) {
        return new Date(b.dispute_date).getTime() - new Date(a.dispute_date).getTime()
      }
      return a.demand_name.localeCompare(b.demand_name)
    }

    const participatedDemandsList = Array.from(demandsMap.values()).sort(sortDemands)
    const wonDemandsList = participatedDemandsList.filter((d) => d.items_count > 0)

    const totalDemandsWon = wonDemandsList.length
    const totalDemandsParticipated = participatedDemandsList.length
    const totalItemsWon = wonDemandsList.reduce((acc, d) => acc + d.items_count, 0)
    const totalItemsParticipated = participatedDemandsList.reduce(
      (acc, d) => acc + (d.participated_items_count || 0),
      0,
    )
    const totalAmountWon = wonDemandsList.reduce((acc, d) => acc + d.total_amount, 0)
    const averageDemandAmount = totalDemandsWon > 0 ? totalAmountWon / totalDemandsWon : 0

    return {
      totalDemandsWon,
      totalDemandsParticipated,
      totalItemsWon,
      totalItemsParticipated,
      totalAmountWon,
      averageDemandAmount,
      demands: wonDemandsList,
      participatedDemands: participatedDemandsList,
    }
  }

  const checkExistingSuppliersByCnpjs = async (
    cleanCnpjs: string[],
  ): Promise<Map<string, SupplierRow>> => {
    if (!cleanCnpjs || cleanCnpjs.length === 0) return new Map()

    const variants = Array.from(
      new Set([
        ...cleanCnpjs.map((c) => c.replace(/\D/g, '')),
        ...cleanCnpjs.map((c) => formatCnpj(c)),
      ]),
    ).filter(Boolean)

    if (variants.length === 0) return new Map()

    const { data, error } = await supabase.from('suppliers').select('*').in('cnpj', variants)

    if (error) {
      console.error('Erro ao verificar fornecedores existentes por CNPJ:', error)
      throw error
    }

    const existingMap = new Map<string, SupplierRow>()
    for (const row of data || []) {
      const clean = (row.cnpj || '').replace(/\D/g, '')
      if (clean) {
        existingMap.set(clean, row as SupplierRow)
      }
    }

    return existingMap
  }

  const createSuppliersBatch = async (
    items: Array<{ cnpj: string; company_name: string }>,
  ): Promise<SupplierRow[]> => {
    if (!items || items.length === 0) return []

    const payloads: SupplierInsert[] = items.map((item) => {
      const clean = item.cnpj.replace(/\D/g, '')
      const formatted = clean.length === 14 ? formatCnpj(clean) : item.cnpj.trim()
      return {
        cnpj: formatted,
        company_name: item.company_name.trim(),
        is_active: true,
        email: null,
      }
    })

    const { data, error } = await supabase.from('suppliers').insert(payloads).select()

    if (error) {
      console.error('Erro ao cadastrar fornecedores em lote:', error)
      throw error
    }

    await logAction(
      'CREATE_SUPPLIERS_BATCH',
      `${payloads.length} fornecedores cadastrados em lote`,
      user.value?.id,
    )

    return (data || []) as SupplierRow[]
  }

  const updateSuppliersCompanyNameBatch = async (
    updates: Array<{
      id: string
      company_name: string
      previous_company_name?: string | null
      former_company_names?: string[] | null
    }>,
  ): Promise<SupplierRow[]> => {
    if (!updates || updates.length === 0) return []

    const updatedRows: SupplierRow[] = []

    for (const item of updates) {
      const newName = item.company_name.trim()
      if (!newName) continue

      const nextFormerNames = buildUniqueFormerNames(
        newName,
        item.former_company_names,
        item.previous_company_name,
      )

      const { data, error } = await supabase
        .from('suppliers')
        .update({
          company_name: newName,
          former_company_names: nextFormerNames,
        })
        .eq('id', item.id)
        .select('*')
        .single()

      if (error) {
        console.error('Erro ao atualizar razão social do fornecedor em lote:', error)
        throw error
      }

      if (data) {
        updatedRows.push(data as SupplierRow)
      }
    }

    if (updatedRows.length > 0) {
      await logAction(
        'UPDATE_SUPPLIERS_NAME_BATCH',
        `${updatedRows.length} fornecedor(es) tiveram a Razão Social atualizada em lote`,
        user.value?.id,
      )
    }

    return updatedRows
  }

  const archiveSupplierFormerNamesBatch = async (
    entries: Array<{
      id: string
      current_company_name: string
      former_name_to_add: string
      existing_former_names?: string[] | null
    }>,
  ): Promise<void> => {
    if (!entries || entries.length === 0) return

    for (const entry of entries) {
      const nextFormerNames = buildUniqueFormerNames(
        entry.current_company_name,
        entry.existing_former_names,
        entry.former_name_to_add,
      )

      const currentCount = Array.isArray(entry.existing_former_names)
        ? entry.existing_former_names.length
        : 0

      if (nextFormerNames.length > currentCount) {
        await supabase
          .from('suppliers')
          .update({ former_company_names: nextFormerNames })
          .eq('id', entry.id)
      }
    }
  }

  const updateSupplierNameSnapshotInDemand = async (params: {
    demandId: string
    supplierId: string
    snapshotName: string
    alsoUpdateCurrentCompanyName?: boolean
  }): Promise<number> => {
    const cleanSnapshot = params.snapshotName.trim()
    if (!cleanSnapshot) {
      throw new Error('Informe a Razão Social para atualizar nesta demanda.')
    }

    const { data: demandProducts, error: productsErr } = await supabase
      .from('demand_products')
      .select('id')
      .eq('demand_id', params.demandId)

    if (productsErr) throw productsErr

    const productIds = (demandProducts || []).map((p) => p.id)
    let updatedBidsCount = 0

    if (productIds.length > 0) {
      const { data: updatedBids, error: bidsErr } = await supabase
        .from('demand_product_bids')
        .update({ supplier_name_snapshot: cleanSnapshot })
        .in('demand_product_id', productIds)
        .eq('supplier_id', params.supplierId)
        .select('id')

      if (bidsErr) throw bidsErr
      updatedBidsCount = updatedBids?.length || 0
    }

    await supabase
      .from('demand_commitments')
      .update({ supplier_name_snapshot: cleanSnapshot })
      .eq('demand_id', params.demandId)
      .eq('supplier_id', params.supplierId)

    // Ensure the historical or new name is tracked on the supplier record
    const { data: supplierRow } = await supabase
      .from('suppliers')
      .select('id, company_name, former_company_names')
      .eq('id', params.supplierId)
      .maybeSingle()

    if (supplierRow) {
      if (params.alsoUpdateCurrentCompanyName) {
        const nextFormer = buildUniqueFormerNames(
          cleanSnapshot,
          supplierRow.former_company_names,
          supplierRow.company_name,
        )
        await supabase
          .from('suppliers')
          .update({
            company_name: cleanSnapshot,
            former_company_names: nextFormer,
          })
          .eq('id', params.supplierId)
      } else {
        const nextFormer = buildUniqueFormerNames(
          supplierRow.company_name,
          supplierRow.former_company_names,
          cleanSnapshot,
        )
        await supabase
          .from('suppliers')
          .update({
            former_company_names: nextFormer,
          })
          .eq('id', params.supplierId)
      }
    }

    await logAction(
      'UPDATE_DEMAND_SUPPLIER_NAME_SNAPSHOT',
      `Razão Social do fornecedor (${params.supplierId}) na demanda (${params.demandId}) definida como "${cleanSnapshot}" em ${updatedBidsCount} lance(s)`,
      user.value?.id,
    )

    return updatedBidsCount
  }

  const fetchSuppliersByCnpjRoot = async (
    cnpjOrRoot: string | null | undefined,
    excludeSupplierId?: string | null,
  ): Promise<SupplierRow[]> => {
    const root = getCnpjRoot(cnpjOrRoot)
    if (!root) return []

    const formattedRoot = formatCnpjRoot(root)
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .or(`cnpj.ilike.${root}%,cnpj.ilike.${formattedRoot}%`)

    if (error) {
      console.error('Erro ao buscar fornecedores pela raiz do CNPJ:', error)
      throw error
    }

    return findSameRootSuppliers(root, (data || []) as SupplierRow[], {
      excludeId: excludeSupplierId || undefined,
    })
  }

  const replaceSupplierInDemandBids = async (params: {
    demandId: string
    fromSupplierId: string
    toSupplierId: string
    fromSupplierLabel?: string
    toSupplierLabel?: string
  }): Promise<number> => {
    const { data: demandProducts, error: productsErr } = await supabase
      .from('demand_products')
      .select('id, commitment_number')
      .eq('demand_id', params.demandId)

    if (productsErr) throw productsErr

    const uncommittedProductIds = (demandProducts || [])
      .filter((p) => !p.commitment_number)
      .map((p) => p.id)

    if (uncommittedProductIds.length === 0) return 0

    const { data: updatedBids, error: updateErr } = await supabase
      .from('demand_product_bids')
      .update({ supplier_id: params.toSupplierId })
      .in('demand_product_id', uncommittedProductIds)
      .eq('supplier_id', params.fromSupplierId)
      .select('id')

    if (updateErr) throw updateErr

    const updatedCount = updatedBids?.length || 0

    if (updatedCount > 0) {
      await logAction(
        'REPLACE_DEMAND_SUPPLIER_ESTABLISHMENT',
        `Estabelecimento do fornecedor substituído na demanda (${params.demandId}): de ${params.fromSupplierLabel || params.fromSupplierId} para ${params.toSupplierLabel || params.toSupplierId} em ${updatedCount} lance(s)`,
        user.value?.id,
      )
    }

    return updatedCount
  }

  const fetchSupplierWonProductsDetailed = async (
    supplierId: string,
  ): Promise<TechnicalCertificateItem[]> => {
    const summary = await fetchSupplierWonDemands(supplierId)
    const items: TechnicalCertificateItem[] = []

    for (const demand of summary.demands) {
      for (const item of demand.items) {
        items.push({
          id: item.id,
          product_name: item.product_name_snapshot || 'Item sem descrição',
          unit_name: item.unit_name_snapshot || 'UN',
          quantity: item.quantity,
          unit_price: item.winning_bid_amount,
          total_price: item.subtotal,
          demand_id: demand.demand_id,
          demand_name: demand.demand_name,
          process_number: demand.process_number,
          contract_number: demand.contract_number,
          bidding_notice_number: demand.bidding_notice_number,
          internal_process_number: demand.internal_process_number,
          dispute_date: demand.dispute_date,
        })
      }
    }

    return items
  }

  return {
    fetchSuppliers,
    fetchAllActiveSuppliers,
    fetchSupplierById,
    fetchSupplierWonDemands,
    fetchSupplierWonProductsDetailed,
    fetchSuppliersByCnpjRoot,
    replaceSupplierInDemandBids,
    updateSupplierNameSnapshotInDemand,
    createSupplier,
    createSupplierFast,
    updateSupplier,
    toggleSupplierStatus,
    checkExistingSuppliersByCnpjs,
    createSuppliersBatch,
    updateSuppliersCompanyNameBatch,
    archiveSupplierFormerNamesBatch,
  }
}
