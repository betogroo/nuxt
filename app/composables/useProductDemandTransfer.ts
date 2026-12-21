import type { Database } from '~/types/database.types'
import type { DemandRow, DemandType } from '~/composables/useDemands'
import { isDemandEligibleForTransfer } from '~/composables/useWarehouseSheets'
import {
  ensureProductDefaultAndFinalUnits,
  upsertDemandProductItem,
} from '~/utils/demandItemDependencies'
import type { DemandModality } from '~/utils/demandModality'
import { resolveDemandBudgetCodes } from '~/constants/demand-budget'

export interface ProductTransferTarget {
  id: string
  name: string
  cat_mat?: number | null
  cat_bec?: number | null
  is_active?: boolean
  defaultUnitId?: string | null
}

export interface TransferProductToExistingDemandInput {
  productId: string
  productName: string
  unitId: string
  quantity: number
  demandId: string
}

export interface TransferProductToNewDemandInput {
  productId: string
  productName: string
  unitId: string
  quantity: number
  demand: {
    name: string
    type: DemandType
    modality: DemandModality
  }
}

export const useProductDemandTransfer = () => {
  const supabase = useSupabaseClient<Database>()
  const { userId } = useCurrentUserId()
  const { logAction } = useLogger()
  const { canEditDemand } = usePermissions()
  const { fetchDemands, createDemand } = useDemands()

  const fetchEligibleDemandsForTransfer = async (): Promise<DemandRow[]> => {
    const res = await fetchDemands(1, 200, undefined, undefined, undefined, undefined, false)
    const rows = (res.data || []) as DemandRow[]
    return rows.filter((d) => isDemandEligibleForTransfer(d) && canEditDemand(d))
  }

  const fetchDefaultUnitIdForProduct = async (productId: string): Promise<string | null> => {
    const { data: prodUnits } = await supabase
      .from('product_units')
      .select('unit_id')
      .eq('product_id', productId)
      .limit(1)

    if (prodUnits?.[0]?.unit_id) {
      return prodUnits[0].unit_id
    }

    const { data: defaultUnit } = await supabase
      .from('measurement_units')
      .select('id')
      .ilike('name', 'Unidade')
      .limit(1)
      .maybeSingle()

    if (defaultUnit?.id) return defaultUnit.id

    const { data: firstUnit } = await supabase
      .from('measurement_units')
      .select('id')
      .eq('is_active', true)
      .order('name', { ascending: true })
      .limit(1)
      .maybeSingle()

    return firstUnit?.id || null
  }

  const transferProductToExistingDemand = async (
    input: TransferProductToExistingDemandInput,
  ): Promise<void> => {
    const qty = Number(input.quantity)
    if (Number.isNaN(qty) || !Number.isFinite(qty) || qty <= 0) {
      throw new Error('Informe uma quantidade válida maior que zero.')
    }
    if (!input.unitId) {
      throw new Error('Selecione a unidade de medida antes de transportar.')
    }
    if (!input.demandId) {
      throw new Error('Selecione o processo de destino.')
    }

    const { data: targetDemand, error: targetDemandError } = await supabase
      .from('demands')
      .select('id, status, deleted_at')
      .eq('id', input.demandId)
      .maybeSingle()

    if (targetDemandError) throw targetDemandError
    if (!isDemandEligibleForTransfer(targetDemand)) {
      throw new Error(
        'Não é possível transportar itens para demandas que já estão em disputa, homologação, concluídas ou canceladas.',
      )
    }

    const depCtx = {
      supabase,
      userId: userId.value || undefined,
      logAction,
    }

    await ensureProductDefaultAndFinalUnits(supabase, input.productId, input.unitId)
    await upsertDemandProductItem(depCtx, {
      demandId: input.demandId,
      productId: input.productId,
      unitId: input.unitId,
      aliasId: null,
      quantity: qty,
      referencePrice: 0,
    })

    await logAction(
      'TRANSFER_PRODUCT_TO_DEMAND',
      `Produto "${input.productName}" (qtd: ${qty}) transportado para o processo ${input.demandId}`,
      userId.value || undefined,
    )
  }

  const transferProductToNewDemand = async (
    input: TransferProductToNewDemandInput,
  ): Promise<{ demandId: string }> => {
    const qty = Number(input.quantity)
    if (Number.isNaN(qty) || !Number.isFinite(qty) || qty <= 0) {
      throw new Error('Informe uma quantidade válida maior que zero.')
    }
    if (!input.unitId) {
      throw new Error('Selecione a unidade de medida antes de transportar.')
    }
    if (!input.demand.name || input.demand.name.trim().length < 3) {
      throw new Error('Informe um nome válido para o novo processo (mínimo 3 caracteres).')
    }

    const budgetDefaults = resolveDemandBudgetCodes(input.demand.type)
    const createdDemand = await createDemand({
      name: input.demand.name.trim(),
      type: input.demand.type,
      modality: input.demand.modality,
      status: 'planning',
      work_program: budgetDefaults.workProgram,
      ptres: budgetDefaults.ptres,
      user_id: userId.value || undefined,
    })

    await transferProductToExistingDemand({
      productId: input.productId,
      productName: input.productName,
      unitId: input.unitId,
      quantity: qty,
      demandId: createdDemand.id,
    })

    return { demandId: createdDemand.id }
  }

  return {
    fetchEligibleDemandsForTransfer,
    fetchDefaultUnitIdForProduct,
    transferProductToExistingDemand,
    transferProductToNewDemand,
  }
}
