import type { Database, Json } from '~/types/database.types'
import type {
  EtpCreateInput,
  EtpDocumentStatus,
  EtpSectionsData,
  EtpUpdateInput,
} from '~/schemas/forms/etp'
import type { EtpDocumentDemandInfo, EtpDocumentProductItem } from '~/utils/etpDocument'

export type DemandEtpRow = Database['public']['Tables']['demand_etps']['Row']

export interface EtpDemandSummary extends EtpDocumentDemandInfo {
  status: Database['public']['Enums']['demand_status']
  user_id?: string
}

export type EtpListItem = DemandEtpRow & {
  demands?: EtpDemandSummary | null
}

export type EtpDetail = {
  etp: DemandEtpRow & {
    demands?: EtpDemandSummary | null
  }
  products: EtpDocumentProductItem[]
}

export interface EligibleDemandForEtp {
  id: string
  name: string
  internal_process_number: string | null
  process_number: string | null
  status: Database['public']['Enums']['demand_status']
  type: Database['public']['Enums']['demand_type']
  products_count: number
}

export const useEtps = () => {
  const supabase = useSupabaseClient<Database>()
  const user = useSupabaseUser()
  const { logAction } = useLogger()

  const fetchEtps = async (): Promise<EtpListItem[]> => {
    const { data, error } = await supabase
      .from('demand_etps')
      .select(
        '*, demands(id, name, internal_process_number, process_number, status, type, modality, user_id)',
      )
      .order('etp_number', { ascending: false })

    if (error) throw error

    return (data || []) as unknown as EtpListItem[]
  }

  const fetchEtpById = async (id: string): Promise<EtpDetail | null> => {
    const { data: etpData, error: etpErr } = await supabase
      .from('demand_etps')
      .select(
        '*, demands(id, name, type, modality, status, user_id, internal_process_number, process_number, id_pca, dispute_number, bidding_notice_number, reserve_note_number, work_program, ptres, dfd_number)',
      )
      .eq('id', id)
      .maybeSingle()

    if (etpErr) throw etpErr
    if (!etpData) return null

    const typedEtp = etpData as unknown as EtpDetail['etp']

    const { data: productsData, error: productsErr } = await supabase
      .from('demand_products')
      .select(
        'id, quantity, reference_price, product_name_snapshot, product:products(id, name, cat_mat, expense_nature_id, expense_natures(id, name), product_class_id, product_classes(id, name)), measurement_units(id, name), measurement_unit_aliases(id, name)',
      )
      .eq('demand_id', typedEtp.demand_id)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (productsErr) throw productsErr

    return {
      etp: typedEtp,
      products: (productsData || []) as unknown as EtpDocumentProductItem[],
    }
  }

  const fetchEtpByDemandId = async (demandId: string): Promise<DemandEtpRow | null> => {
    const { data, error } = await supabase
      .from('demand_etps')
      .select('*')
      .eq('demand_id', demandId)
      .maybeSingle()

    if (error) throw error
    return data
  }

  const fetchEligibleDemandsForEtp = async (): Promise<EligibleDemandForEtp[]> => {
    const [{ data: demandsData, error: demandsErr }, { data: existingEtps, error: etpsErr }] =
      await Promise.all([
        supabase
          .from('demands')
          .select(
            'id, name, internal_process_number, process_number, status, type, demand_products(id)',
          )
          .is('deleted_at', null)
          .order('created_at', { ascending: false }),
        supabase.from('demand_etps').select('demand_id'),
      ])

    if (demandsErr) throw demandsErr
    if (etpsErr) throw etpsErr

    const demandsWithEtp = new Set((existingEtps || []).map((e) => e.demand_id))
    const typedDemands = (demandsData || []) as unknown as Array<
      Omit<EligibleDemandForEtp, 'products_count'> & {
        demand_products?: Array<{ id: string }> | null
      }
    >

    return typedDemands
      .filter(
        (d) =>
          !demandsWithEtp.has(d.id) &&
          Array.isArray(d.demand_products) &&
          d.demand_products.length > 0,
      )
      .map(({ demand_products, ...rest }) => ({
        ...rest,
        products_count: demand_products?.length || 0,
      }))
  }

  const createEtp = async (input: EtpCreateInput): Promise<DemandEtpRow> => {
    const { count, error: countErr } = await supabase
      .from('demand_products')
      .select('id', { count: 'exact', head: true })
      .eq('demand_id', input.demand_id)

    if (countErr) throw countErr

    if (!count || count < 1) {
      throw new Error('A demanda precisa ter ao menos um produto cadastrado para criar o ETP.')
    }

    const { data: createdEtp, error: insertEtpErr } = await supabase
      .from('demand_etps')
      .insert({
        demand_id: input.demand_id,
        etp_number: input.etp_number.trim(),
        issue_date: input.issue_date,
        justification: input.justification ?? null,
        observation: input.observation ?? null,
        created_by: user.value?.id || null,
      })
      .select()
      .single()

    if (insertEtpErr) throw insertEtpErr

    await logAction(
      'CREATE_ETP',
      `Criou o ETP ${createdEtp.etp_number} para a demanda ${input.demand_id}`,
    )

    return createdEtp
  }

  const updateEtp = async (id: string, input: EtpUpdateInput): Promise<DemandEtpRow> => {
    const { data, error } = await supabase
      .from('demand_etps')
      .update({
        etp_number: input.etp_number.trim(),
        issue_date: input.issue_date,
        justification: input.justification ?? null,
        observation: input.observation ?? null,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await logAction('UPDATE_ETP', `Atualizou os dados do ETP ${data.etp_number} (${id})`)

    return data
  }

  const saveEtpSections = async (
    id: string,
    sectionsData: EtpSectionsData,
    status: EtpDocumentStatus,
  ): Promise<DemandEtpRow> => {
    const { data, error } = await supabase
      .from('demand_etps')
      .update({
        sections_data: sectionsData as unknown as Json,
        status,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await logAction(
      'UPDATE_ETP_SECTIONS',
      `Salvou o conteúdo das 16 seções do ETP ${data.etp_number} (${status})`,
    )

    return data
  }

  const deleteEtp = async (id: string, etpNumber?: string): Promise<void> => {
    const { error } = await supabase.from('demand_etps').delete().eq('id', id)
    if (error) throw error

    await logAction('DELETE_ETP', `Excluiu o ETP ${etpNumber || id}`)
  }

  return {
    fetchEtps,
    fetchEtpById,
    fetchEtpByDemandId,
    fetchEligibleDemandsForEtp,
    createEtp,
    updateEtp,
    saveEtpSections,
    deleteEtp,
  }
}
