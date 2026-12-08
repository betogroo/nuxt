import type { Database, Json } from '~/types/database.types'
import type {
  TrCreateInput,
  TrDocumentStatus,
  TrSectionsData,
  TrUpdateInput,
} from '~/schemas/forms/tr'
import type { EtpDemandSummary } from '~/composables/useEtps'
import { parseEtpSectionsData } from '~/utils/etpDocument'
import type { TrDocumentProductItem } from '~/utils/trDocument'

export type DemandTrRow = Database['public']['Tables']['demand_trs']['Row']

export type TrListItem = DemandTrRow & {
  demands?: EtpDemandSummary | null
}

export type TrDetail = {
  tr: DemandTrRow & {
    demands?: EtpDemandSummary | null
  }
  products: TrDocumentProductItem[]
  etpPcaPublicationDate: string | null
}

export interface EligibleDemandForTr {
  id: string
  name: string
  internal_process_number: string | null
  process_number: string | null
  status: Database['public']['Enums']['demand_status']
  type: Database['public']['Enums']['demand_type']
  products_count: number
}

export const useTrs = () => {
  const supabase = useSupabaseClient<Database>()
  const user = useSupabaseUser()
  const { logAction } = useLogger()

  const fetchTrs = async (): Promise<TrListItem[]> => {
    const { data, error } = await supabase
      .from('demand_trs')
      .select(
        '*, demands(id, name, internal_process_number, process_number, status, type, modality, user_id)',
      )
      .order('tr_number', { ascending: false })

    if (error) throw error

    return (data || []) as unknown as TrListItem[]
  }

  const fetchTrById = async (id: string): Promise<TrDetail | null> => {
    const { data: trData, error: trErr } = await supabase
      .from('demand_trs')
      .select(
        '*, demands(id, name, type, modality, status, user_id, internal_process_number, process_number, id_pca, dispute_number, bidding_notice_number, reserve_note_number, work_program, ptres, dfd_number)',
      )
      .eq('id', id)
      .maybeSingle()

    if (trErr) throw trErr
    if (!trData) return null

    const typedTr = trData as unknown as TrDetail['tr']

    const [{ data: productsData, error: productsErr }, { data: etpData }] = await Promise.all([
      supabase
        .from('demand_products')
        .select(
          'id, sort_order, quantity, reference_price, product_name_snapshot, unit_name_snapshot, product:products(id, name, cat_mat, cat_bec, expense_nature_id, expense_natures(id, name), product_class_id, product_classes(id, name), product_characteristics(id, value, key:product_characteristic_keys(id, name))), measurement_units(id, name), measurement_unit_aliases(id, name)',
        )
        .eq('demand_id', typedTr.demand_id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('demand_etps')
        .select('sections_data')
        .eq('demand_id', typedTr.demand_id)
        .maybeSingle(),
    ])

    if (productsErr) throw productsErr

    const etpSections = etpData?.sections_data ? parseEtpSectionsData(etpData.sections_data) : null

    return {
      tr: typedTr,
      products: (productsData || []) as unknown as TrDocumentProductItem[],
      etpPcaPublicationDate: etpSections?.pca_publication_date || null,
    }
  }

  const fetchTrByDemandId = async (demandId: string): Promise<DemandTrRow | null> => {
    const { data, error } = await supabase
      .from('demand_trs')
      .select('*')
      .eq('demand_id', demandId)
      .maybeSingle()

    if (error) throw error
    return data
  }

  const fetchEligibleDemandsForTr = async (): Promise<EligibleDemandForTr[]> => {
    const [{ data: demandsData, error: demandsErr }, { data: existingTrs, error: trsErr }] =
      await Promise.all([
        supabase
          .from('demands')
          .select(
            'id, name, internal_process_number, process_number, status, type, demand_products(id)',
          )
          .is('deleted_at', null)
          .order('created_at', { ascending: false }),
        supabase.from('demand_trs').select('demand_id'),
      ])

    if (demandsErr) throw demandsErr
    if (trsErr) throw trsErr

    const demandsWithTr = new Set((existingTrs || []).map((t) => t.demand_id))
    const typedDemands = (demandsData || []) as unknown as Array<
      Omit<EligibleDemandForTr, 'products_count'> & {
        demand_products?: Array<{ id: string }> | null
      }
    >

    return typedDemands
      .filter(
        (d) =>
          !demandsWithTr.has(d.id) &&
          Array.isArray(d.demand_products) &&
          d.demand_products.length > 0,
      )
      .map(({ demand_products, ...rest }) => ({
        ...rest,
        products_count: demand_products?.length || 0,
      }))
  }

  const createTr = async (input: TrCreateInput): Promise<DemandTrRow> => {
    const { count, error: countErr } = await supabase
      .from('demand_products')
      .select('id', { count: 'exact', head: true })
      .eq('demand_id', input.demand_id)

    if (countErr) throw countErr

    if (!count || count < 1) {
      throw new Error(
        'A demanda precisa ter ao menos um produto cadastrado para criar o Termo de Referência.',
      )
    }

    const { data: createdTr, error: insertTrErr } = await supabase
      .from('demand_trs')
      .insert({
        demand_id: input.demand_id,
        tr_number: input.tr_number.trim(),
        issue_date: input.issue_date,
        observation: input.observation ?? null,
        created_by: user.value?.id || null,
      })
      .select()
      .single()

    if (insertTrErr) throw insertTrErr

    await logAction(
      'CREATE_TR',
      `Criou o Termo de Referência ${createdTr.tr_number} para a demanda ${input.demand_id}`,
    )

    return createdTr
  }

  const updateTr = async (id: string, input: TrUpdateInput): Promise<DemandTrRow> => {
    const { data, error } = await supabase
      .from('demand_trs')
      .update({
        tr_number: input.tr_number.trim(),
        issue_date: input.issue_date,
        observation: input.observation ?? null,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await logAction('UPDATE_TR', `Atualizou os dados do TR ${data.tr_number} (${id})`)

    return data
  }

  const saveTrSections = async (
    id: string,
    sectionsData: TrSectionsData,
    status: TrDocumentStatus,
  ): Promise<DemandTrRow> => {
    const { data, error } = await supabase
      .from('demand_trs')
      .update({
        sections_data: sectionsData as unknown as Json,
        status,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await logAction(
      'UPDATE_TR_SECTIONS',
      `Salvou o conteúdo das seções do TR ${data.tr_number} (${status})`,
    )

    return data
  }

  const deleteTr = async (id: string, trNumber?: string): Promise<void> => {
    const { error } = await supabase.from('demand_trs').delete().eq('id', id)
    if (error) throw error

    await logAction('DELETE_TR', `Excluiu o Termo de Referência ${trNumber || id}`)
  }

  return {
    fetchTrs,
    fetchTrById,
    fetchTrByDemandId,
    fetchEligibleDemandsForTr,
    createTr,
    updateTr,
    saveTrSections,
    deleteTr,
  }
}
