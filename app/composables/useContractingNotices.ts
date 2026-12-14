import type { Database, Json } from '~/types/database.types'
import type {
  ContractingNoticeCreateInput,
  ContractingNoticeDocumentStatus,
  ContractingNoticeSectionsData,
  ContractingNoticeUpdateInput,
} from '~/schemas/forms/contracting-notice'
import type {
  ContractingNoticeDemandInfo,
  ContractingNoticeProductItem,
} from '~/utils/contractingNoticeDocument'
import { parseTrSectionsData } from '~/utils/trDocument'

export type DemandContractingNoticeRow =
  Database['public']['Tables']['demand_contracting_notices']['Row']

export interface ContractingNoticeDemandSummary extends ContractingNoticeDemandInfo {
  status: Database['public']['Enums']['demand_status']
  user_id: string
}

export type ContractingNoticeListItem = DemandContractingNoticeRow & {
  demands?: ContractingNoticeDemandSummary | null
}

export type ContractingNoticeDetail = {
  notice: DemandContractingNoticeRow & {
    demands?: ContractingNoticeDemandSummary | null
  }
  products: ContractingNoticeProductItem[]
  trCompetentAuthorityName: string | null
}

export interface EligibleDemandForContractingNotice {
  id: string
  name: string
  internal_process_number: string | null
  process_number: string | null
  bidding_notice_number: string | null
  status: Database['public']['Enums']['demand_status']
  type: Database['public']['Enums']['demand_type']
  modality: Database['public']['Enums']['demand_modality']
  products_count: number
}

export const useContractingNotices = () => {
  const supabase = useSupabaseClient<Database>()
  const user = useSupabaseUser()
  const { logAction } = useLogger()

  const fetchContractingNotices = async (): Promise<ContractingNoticeListItem[]> => {
    const { data, error } = await supabase
      .from('demand_contracting_notices')
      .select(
        '*, demands(id, name, internal_process_number, process_number, status, type, modality, user_id, dispute_date, dispute_number, bidding_notice_number)',
      )
      .order('notice_number', { ascending: false })

    if (error) throw error

    return (data || []) as unknown as ContractingNoticeListItem[]
  }

  const fetchContractingNoticeById = async (
    id: string,
  ): Promise<ContractingNoticeDetail | null> => {
    const { data: noticeData, error: noticeErr } = await supabase
      .from('demand_contracting_notices')
      .select(
        '*, demands(id, name, type, modality, status, user_id, internal_process_number, process_number, dispute_number, bidding_notice_number, dispute_date)',
      )
      .eq('id', id)
      .maybeSingle()

    if (noticeErr) throw noticeErr
    if (!noticeData) return null

    const typedNotice = noticeData as unknown as ContractingNoticeDetail['notice']

    const [{ data: productsData, error: productsErr }, { data: trData }] = await Promise.all([
      supabase
        .from('demand_products')
        .select(
          'id, sort_order, quantity, reference_price, product_name_snapshot, bid_interval, bid_interval_type, product:products(name)',
        )
        .eq('demand_id', typedNotice.demand_id)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('demand_trs')
        .select('sections_data')
        .eq('demand_id', typedNotice.demand_id)
        .maybeSingle(),
    ])

    if (productsErr) throw productsErr

    const trSections = trData?.sections_data ? parseTrSectionsData(trData.sections_data) : null

    return {
      notice: typedNotice,
      products: (productsData || []) as unknown as ContractingNoticeProductItem[],
      trCompetentAuthorityName: trSections?.competent_authority_name || null,
    }
  }

  const fetchContractingNoticeByDemandId = async (
    demandId: string,
  ): Promise<DemandContractingNoticeRow | null> => {
    const { data, error } = await supabase
      .from('demand_contracting_notices')
      .select('*')
      .eq('demand_id', demandId)
      .maybeSingle()

    if (error) throw error
    return data
  }

  const fetchEligibleDemandsForNotice = async (): Promise<EligibleDemandForContractingNotice[]> => {
    const [{ data: demandsData, error: demandsErr }, { data: existingNotices, error: noticesErr }] =
      await Promise.all([
        supabase
          .from('demands')
          .select(
            'id, name, internal_process_number, process_number, bidding_notice_number, status, type, modality, demand_products(id)',
          )
          .eq('modality', 'dispensation')
          .is('deleted_at', null)
          .order('created_at', { ascending: false }),
        supabase.from('demand_contracting_notices').select('demand_id'),
      ])

    if (demandsErr) throw demandsErr
    if (noticesErr) throw noticesErr

    const demandsWithNotice = new Set((existingNotices || []).map((n) => n.demand_id))
    const typedDemands = (demandsData || []) as unknown as Array<
      Omit<EligibleDemandForContractingNotice, 'products_count'> & {
        demand_products?: Array<{ id: string }> | null
      }
    >

    return typedDemands
      .filter(
        (d) =>
          d.modality !== 'bidding' &&
          !demandsWithNotice.has(d.id) &&
          Array.isArray(d.demand_products) &&
          d.demand_products.length > 0,
      )
      .map(({ demand_products, ...rest }) => ({
        ...rest,
        products_count: demand_products?.length || 0,
      }))
  }

  const createContractingNotice = async (
    input: ContractingNoticeCreateInput,
  ): Promise<DemandContractingNoticeRow> => {
    const [{ data: demandRow, error: demandErr }, { count, error: countErr }] = await Promise.all([
      supabase.from('demands').select('id, modality').eq('id', input.demand_id).maybeSingle(),
      supabase
        .from('demand_products')
        .select('id', { count: 'exact', head: true })
        .eq('demand_id', input.demand_id),
    ])

    if (demandErr) throw demandErr
    if (countErr) throw countErr

    if (!demandRow) {
      throw new Error('Demanda não encontrada.')
    }

    if (demandRow.modality === 'bidding') {
      throw new Error(
        'Demandas na modalidade Pregão não possuem Aviso de Contratação Direta (utilizam Edital).',
      )
    }

    if (!count || count < 1) {
      throw new Error(
        'A demanda precisa ter ao menos um produto cadastrado para criar o Aviso de Contratação.',
      )
    }

    const { data: createdNotice, error: insertErr } = await supabase
      .from('demand_contracting_notices')
      .insert({
        demand_id: input.demand_id,
        notice_number: input.notice_number.trim(),
        issue_date: input.issue_date,
        observation: input.observation ?? null,
        created_by: user.value?.id || null,
      })
      .select()
      .single()

    if (insertErr) throw insertErr

    await logAction(
      'CREATE_CONTRACTING_NOTICE',
      `Criou o Aviso de Contratação ${createdNotice.notice_number} para a demanda ${input.demand_id}`,
    )

    return createdNotice
  }

  const updateContractingNotice = async (
    id: string,
    input: ContractingNoticeUpdateInput,
  ): Promise<DemandContractingNoticeRow> => {
    const { data, error } = await supabase
      .from('demand_contracting_notices')
      .update({
        notice_number: input.notice_number.trim(),
        issue_date: input.issue_date,
        observation: input.observation ?? null,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await logAction(
      'UPDATE_CONTRACTING_NOTICE',
      `Atualizou os dados do Aviso de Contratação ${data.notice_number} (${id})`,
    )

    return data
  }

  const saveContractingNoticeSections = async (
    id: string,
    sectionsData: ContractingNoticeSectionsData,
    status: ContractingNoticeDocumentStatus,
  ): Promise<DemandContractingNoticeRow> => {
    const { data, error } = await supabase
      .from('demand_contracting_notices')
      .update({
        sections_data: sectionsData as unknown as Json,
        status,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    await logAction(
      'UPDATE_CONTRACTING_NOTICE_SECTIONS',
      `Salvou o conteúdo das seções do Aviso de Contratação ${data.notice_number} (${status})`,
    )

    return data
  }

  const deleteContractingNotice = async (id: string, noticeNumber?: string): Promise<void> => {
    const { error } = await supabase.from('demand_contracting_notices').delete().eq('id', id)
    if (error) throw error

    await logAction(
      'DELETE_CONTRACTING_NOTICE',
      `Excluiu o Aviso de Contratação ${noticeNumber || id}`,
    )
  }

  return {
    fetchContractingNotices,
    fetchContractingNoticeById,
    fetchContractingNoticeByDemandId,
    fetchEligibleDemandsForNotice,
    createContractingNotice,
    updateContractingNotice,
    saveContractingNoticeSections,
    deleteContractingNotice,
  }
}
