import {
  IIRGD_ACTIVE_STATUSES,
  IIRGD_CONCLUDED_STATUSES,
  IIRGD_STATUS_BY_GROUP,
  IIRGD_STATUS_LABELS,
  getInitialIirgdDemandStatus,
  isIirgdDemandConcluded,
  type IirgdDemandStatus,
  type IirgdStatusGroup,
} from '~/constants/iirgd-status'
import { detectDuplicateIirgdDemandGroups, type IirgdDuplicateGroup } from '~/utils/iirgdDuplicates'

export interface IirgdCitizen {
  id?: string
  name: string
  rg?: string | null
  cpf?: string | null
  other_document?: string | null
  created_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface IirgdDemand {
  id?: string
  citizen_id: string
  document_type_id?: string
  station_code: string
  observation?: string
  status?: string
  priority?: 'alert' | 'delay' | 'normal' | 'none'
  duplicate_reviewed_at?: string | null
  created_by?: string | null
  created_at?: string
  updated_at?: string
  iirgd_citizens?: IirgdCitizen
  iirgd_document_types?: { name: string }
  profiles?: { name: string | null }
}

export interface BatchCreateIirgdDemandInput {
  station_code: string
  name: string
  rg?: string | null
  cpf?: string | null
  document_type_id: string
  document_type_name?: string | null
  existingCitizenId?: string | null
  observation?: string
}

export interface ExistingCitizenLookupEntry {
  citizen: IirgdCitizen
  hasActiveDemand: boolean
}

export const useIirgdDemands = () => {
  // Use 'any' temporarily or omit Database type if it gets complex, but we try to stick to strict typing.
  // We'll use useSupabaseClient without strict generics if the types aren't regenerated yet.
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()
  const { logAction } = useLogger()
  const { isIirgdUser, canDeleteIirgdDemand } = usePermissions()

  const fetchDemandCounts = async () => {
    // 1. Fetch antecedent document type ids
    const { data: antecedentTypes, error: docErr } = await supabase
      .from('iirgd_document_types')
      .select('id')
      .ilike('name', '%antecedentes%')

    if (docErr) {
      console.error(docErr)
      throw new Error('Erro ao buscar contagens de demandas do IIRGD')
    }

    const antecedentIds = (antecedentTypes || []).map((t: { id: string }) => t.id)

    // 2. Count demands per group using head: true (zero row payload over the network)
    const [
      inProgressRes,
      pendenciesRes,
      consultedRes,
      releasedRes,
      errorsRes,
      issuedAntecedentsRes,
      issuedRgRes,
    ] = await Promise.all([
      supabase
        .from('iirgd_demands')
        .select('*', { count: 'exact', head: true })
        .in('status', IIRGD_STATUS_BY_GROUP['in-progress']),
      supabase
        .from('iirgd_demands')
        .select('*', { count: 'exact', head: true })
        .in('status', IIRGD_STATUS_BY_GROUP.pendencies),
      supabase
        .from('iirgd_demands')
        .select('*', { count: 'exact', head: true })
        .in('status', IIRGD_STATUS_BY_GROUP.consulted),
      supabase
        .from('iirgd_demands')
        .select('*', { count: 'exact', head: true })
        .in('status', IIRGD_STATUS_BY_GROUP.released),
      supabase
        .from('iirgd_demands')
        .select('*', { count: 'exact', head: true })
        .in('status', IIRGD_STATUS_BY_GROUP.errors),
      antecedentIds.length > 0
        ? supabase
            .from('iirgd_demands')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'issued')
            .in('document_type_id', antecedentIds)
        : Promise.resolve({ count: 0, error: null }),
      antecedentIds.length > 0
        ? supabase
            .from('iirgd_demands')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'issued')
            .not('document_type_id', 'in', `(${antecedentIds.join(',')})`)
        : supabase
            .from('iirgd_demands')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'issued'),
    ])

    const firstError =
      inProgressRes.error ||
      pendenciesRes.error ||
      consultedRes.error ||
      releasedRes.error ||
      errorsRes.error ||
      issuedAntecedentsRes.error ||
      issuedRgRes.error

    if (firstError) {
      console.error(firstError)
      throw new Error('Erro ao buscar contagens de demandas do IIRGD')
    }

    return {
      inProgress: inProgressRes.count || 0,
      pendencies: pendenciesRes.count || 0,
      consulted: consultedRes.count || 0,
      released: releasedRes.count || 0,
      issued: issuedRgRes.count || 0,
      issuedAntecedents: issuedAntecedentsRes.count || 0,
      errors: errorsRes.count || 0,
    }
  }

  const fetchDemands = async (options?: {
    page?: number
    itemsPerPage?: number
    statusGroup?: string
    status?: string | string[]
    searchQuery?: string
    stationCode?: string
    documentTypeId?: string
    noPagination?: boolean
    orderBy?: string
    ascending?: boolean
  }) => {
    const {
      page = 1,
      itemsPerPage = 10,
      statusGroup,
      status,
      searchQuery,
      stationCode,
      documentTypeId,
      noPagination = false,
      orderBy = 'created_at',
      ascending = statusGroup ? true : false,
    } = options || {}

    let query = supabase
      .from('iirgd_demands')
      .select('*, iirgd_citizens!inner(*), iirgd_document_types(name)', { count: 'exact' })

    if (statusGroup && statusGroup !== 'all') {
      const groupStatuses = IIRGD_STATUS_BY_GROUP[statusGroup as IirgdStatusGroup]
      if (groupStatuses) {
        query = query.in('status', groupStatuses)
      }

      if (statusGroup === 'issued' || statusGroup === 'issued-antecedents') {
        const { data: antecedentTypes } = await supabase
          .from('iirgd_document_types')
          .select('id')
          .ilike('name', '%antecedentes%')

        const antecedentIds = (antecedentTypes || []).map((t: { id: string }) => t.id)

        if (statusGroup === 'issued-antecedents') {
          if (antecedentIds.length > 0) {
            query = query.in('document_type_id', antecedentIds)
          } else {
            return { data: [], count: 0 }
          }
        } else if (statusGroup === 'issued' && antecedentIds.length > 0) {
          query = query.not('document_type_id', 'in', `(${antecedentIds.join(',')})`)
        }
      }
    } else if (status && status !== 'all') {
      if (Array.isArray(status)) {
        query = query.in('status', status)
      } else {
        query = query.eq('status', status)
      }
    }

    if (stationCode && stationCode !== 'Todos') {
      query = query.eq('station_code', stationCode)
    }

    if (documentTypeId && documentTypeId !== 'all') {
      query = query.eq('document_type_id', documentTypeId)
    }

    if (searchQuery && searchQuery.trim()) {
      const trimmed = searchQuery.trim()
      const { data: citIds, error: citErr } = await supabase
        .from('iirgd_citizens')
        .select('id')
        .or(
          `name.ilike.%${trimmed}%,rg.ilike.%${trimmed}%,cpf.ilike.%${trimmed}%,other_document.ilike.%${trimmed}%`,
        )

      if (!citErr && citIds) {
        if (citIds.length === 0) return { data: [], count: 0 }
        query = query.in(
          'citizen_id',
          citIds.map((c) => c.id),
        )
      }
    }

    query = query.order(orderBy, { ascending })
    if (orderBy !== 'id') {
      query = query.order('id', { ascending })
    }

    if (!noPagination) {
      const from = (page - 1) * itemsPerPage
      const to = from + itemsPerPage - 1
      query = query.range(from, to)
    }

    const { data, count, error } = await query

    if (error) {
      console.error(error)
      throw new Error('Erro ao buscar demandas do IIRGD')
    }
    return { data: data || [], count: count || 0 }
  }

  const createDemand = async (payload: {
    station_code: string
    name: string
    document_type_id?: string
    document_type_name?: string | null
    rg?: string | null
    cpf?: string | null
    other_document?: string | null
    observation?: string
  }) => {
    const cleanRg = payload.rg ? payload.rg.trim() : null
    const cleanCpf = payload.cpf ? payload.cpf.trim() : null
    const cleanOtherDoc = payload.other_document
      ? payload.other_document.trim().toUpperCase()
      : null

    if (!cleanRg && !cleanCpf && !cleanOtherDoc) {
      throw new Error('É necessário informar ao menos o RG, o CPF ou um Documento de Outro Estado.')
    }

    // 1. Try to find existing citizen by RG, CPF or Other Document
    let citizenId = null
    let existingCitizen = null

    if (cleanRg) {
      const { data: citizens, error: citError } = await supabase
        .from('iirgd_citizens')
        .select('*')
        .eq('rg', cleanRg)

      if (!citError && citizens && citizens.length > 0) {
        existingCitizen = citizens[0]
        citizenId = existingCitizen.id
      }
    }

    if (!citizenId && cleanCpf) {
      const { data: citizens, error: citError } = await supabase
        .from('iirgd_citizens')
        .select('*')
        .eq('cpf', cleanCpf)

      if (!citError && citizens && citizens.length > 0) {
        existingCitizen = citizens[0]
        citizenId = existingCitizen.id
      }
    }

    if (!citizenId && cleanOtherDoc) {
      const { data: citizens, error: citError } = await supabase
        .from('iirgd_citizens')
        .select('*')
        .eq('other_document', cleanOtherDoc)

      if (!citError && citizens && citizens.length > 0) {
        existingCitizen = citizens[0]
        citizenId = existingCitizen.id
      }
    }

    if (citizenId) {
      // Update citizen if new docs provided
      const updates: Record<string, string> = {}
      if (cleanRg && !existingCitizen.rg) updates.rg = cleanRg
      if (cleanCpf && !existingCitizen.cpf) updates.cpf = cleanCpf
      if (cleanOtherDoc && !existingCitizen.other_document) updates.other_document = cleanOtherDoc

      if (Object.keys(updates).length > 0) {
        await supabase.from('iirgd_citizens').update(updates).eq('id', citizenId)
      }
    } else {
      // Create new citizen
      const { data: newCit, error: newCitError } = await supabase
        .from('iirgd_citizens')
        .insert([
          {
            name: payload.name.trim().toUpperCase(),
            rg: cleanRg,
            cpf: cleanCpf,
            other_document: cleanOtherDoc,
            created_by: user.value?.id || null,
          },
        ])
        .select()
        .single()

      if (newCitError || !newCit) {
        console.error(newCitError)
        throw new Error('Erro ao registrar o cidadão.')
      }
      citizenId = newCit.id
    }

    // 2. Resolve initial status based on document type
    let resolvedDocumentTypeName = payload.document_type_name || null
    if (!resolvedDocumentTypeName && payload.document_type_id) {
      const { data: docType } = await supabase
        .from('iirgd_document_types')
        .select('name')
        .eq('id', payload.document_type_id)
        .single()
      resolvedDocumentTypeName = (docType as { name?: string } | null)?.name || null
    }
    const initialStatus = getInitialIirgdDemandStatus(resolvedDocumentTypeName)

    // 3. Create Demand
    const { data, error } = await supabase
      .from('iirgd_demands')
      .insert([
        {
          citizen_id: citizenId,
          document_type_id: payload.document_type_id || null,
          station_code: payload.station_code,
          observation: payload.observation,
          status: initialStatus,
          created_by: user.value?.id || null,
        },
      ])
      .select('*, iirgd_citizens(*)')
      .single()

    if (error) {
      console.error(error)
      throw new Error('Erro ao criar demanda do IIRGD')
    }

    if (data) {
      await logAction(
        'CREATE_IIRGD_DEMAND',
        `Nova demanda IIRGD criada para ${payload.name.trim().toUpperCase()} (Posto: ${payload.station_code})`,
      )
    }

    return data
  }

  const fetchIssuedDemandsTrend = async (days: number = 30) => {
    const today = new Date()
    // Align with today's end of day in UTC
    const pastDate = new Date(today.getTime() - days * 24 * 60 * 60 * 1000)

    const { data, error } = await supabase
      .from('iirgd_demand_status_history')
      .select('created_at')
      .eq('status', 'issued')
      .gte('created_at', pastDate.toISOString())
      .order('created_at', { ascending: true })

    if (error) {
      console.error(error)
      throw new Error('Erro ao buscar histórico de emissões do IIRGD')
    }

    const countsByDate: Record<string, number> = {}

    // Initialize last X days with 0
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000)
      const dateStr = d.toISOString().split('T')[0]
      countsByDate[dateStr] = 0
    }

    if (data) {
      data.forEach((item) => {
        const dateStr = item.created_at.split('T')[0]
        if (countsByDate[dateStr] !== undefined) {
          countsByDate[dateStr]++
        }
      })
    }

    return {
      labels: Object.keys(countsByDate),
      series: Object.values(countsByDate),
    }
  }

  const fetchDemandById = async (id: string) => {
    const { data, error } = await supabase
      .from('iirgd_demands')
      .select('*, iirgd_citizens(*), iirgd_document_types(name), profiles(name)')
      .eq('id', id)
      .single()

    if (error) {
      console.error(error)
      throw new Error('Erro ao buscar a demanda do IIRGD')
    }
    return data
  }

  const fetchCitizenHistory = async (citizenId: string) => {
    const { data, error } = await supabase
      .from('iirgd_demands')
      .select('*, iirgd_document_types(name), profiles(name)')
      .eq('citizen_id', citizenId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error(error)
      throw new Error('Erro ao buscar histórico do cidadão')
    }
    return data
  }

  const fetchDemandStatusHistory = async (demandId: string) => {
    const { data, error } = await supabase
      .from('iirgd_demand_status_history')
      .select('*, profiles(name)')
      .eq('demand_id', demandId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error(error)
      throw new Error('Erro ao buscar histórico de status do IIRGD')
    }
    return data
  }

  const fetchOlderUnconcludedDemand = async (
    demandId: string,
    citizenId: string,
    createdAt?: string,
  ) => {
    let query = supabase
      .from('iirgd_demands')
      .select('id, created_at, status, station_code')
      .eq('citizen_id', citizenId)
      .neq('id', demandId)
      .not('status', 'in', `(${IIRGD_CONCLUDED_STATUSES.join(',')})`)

    if (createdAt) {
      query = query.lt('created_at', createdAt)
    }

    const { data, error } = await query.order('created_at', { ascending: true }).limit(1)
    if (error || !data || data.length === 0) {
      return null
    }
    return data[0]
  }

  const checkBlockedDemands = async (
    demandsList: IirgdDemand[],
  ): Promise<
    Map<string, { isBlocked: boolean; olderDemandId?: string; olderCreatedAt?: string }>
  > => {
    const blockedMap = new Map<
      string,
      { isBlocked: boolean; olderDemandId?: string; olderCreatedAt?: string }
    >()
    if (!demandsList || demandsList.length === 0) return blockedMap

    const citizenIds = Array.from(new Set(demandsList.map((d) => d.citizen_id).filter(Boolean)))
    if (citizenIds.length === 0) return blockedMap

    const { data: unconcluded, error } = await supabase
      .from('iirgd_demands')
      .select('id, citizen_id, created_at, status')
      .in('citizen_id', citizenIds)
      .not('status', 'in', `(${IIRGD_CONCLUDED_STATUSES.join(',')})`)
      .order('created_at', { ascending: true })

    if (error || !unconcluded) return blockedMap

    for (const dem of demandsList) {
      if (!dem.id || !dem.citizen_id || !dem.created_at) continue
      const demTime = new Date(dem.created_at).getTime()
      const older = unconcluded.find(
        (u) =>
          u.citizen_id === dem.citizen_id &&
          u.id !== dem.id &&
          u.created_at &&
          new Date(u.created_at).getTime() < demTime,
      )
      if (older) {
        blockedMap.set(dem.id, {
          isBlocked: true,
          olderDemandId: older.id,
          olderCreatedAt: older.created_at,
        })
      }
    }
    return blockedMap
  }

  const updateDemand = async (id: string, updates: Partial<IirgdDemand>) => {
    if (updates.status !== undefined) {
      const { data: currentDemand, error: curErr } = await supabase
        .from('iirgd_demands')
        .select('id, citizen_id, created_at, status, observation')
        .eq('id', id)
        .single()

      if (curErr || !currentDemand) {
        throw new Error('Demanda não encontrada.')
      }

      if (updates.status !== currentDemand.status) {
        if (isIirgdUser.value) {
          if (isIirgdDemandConcluded(currentDemand.status)) {
            throw new Error('Não é possível alterar o status de uma demanda já concluída.')
          }
          if (updates.status !== 'other_pending') {
            throw new Error('Usuários IIRGD só podem alterar o status para "Outra Pendência".')
          }
        }

        const older = await fetchOlderUnconcludedDemand(
          id,
          currentDemand.citizen_id,
          currentDemand.created_at,
        )
        if (older) {
          throw new Error(
            'Não é possível alterar o status desta demanda pois o cidadão possui uma solicitação anterior ainda não concluída.',
          )
        }
      }

      if (updates.status === 'other_pending') {
        const effectiveObservation =
          updates.observation !== undefined ? updates.observation : currentDemand.observation || ''
        if (effectiveObservation.trim().length === 0) {
          throw new Error('A observação é obrigatória para o status "Outra Pendência".')
        }
      }
    }

    const { data, error } = await supabase
      .from('iirgd_demands')
      .update(updates)
      .eq('id', id)
      .select('*, iirgd_citizens(*)')
      .single()

    if (error) {
      console.error(error)
      throw new Error(error.message || 'Erro ao atualizar a demanda do IIRGD')
    }

    if (data) {
      await logAction('UPDATE_IIRGD_DEMAND', `Demanda IIRGD atualizada: ID ${data.id}`)
    }

    return data
  }

  const updateDemandsBatch = async (
    ids: string[],
    updates: {
      status: IirgdDemandStatus
      observation?: string
    },
  ) => {
    if (!ids || ids.length === 0) {
      throw new Error('Nenhuma demanda selecionada para atualização.')
    }

    if (updates.status) {
      const { data: demandsToUpdate, error: fetchErr } = await supabase
        .from('iirgd_demands')
        .select('id, citizen_id, created_at, status, iirgd_citizens(name)')
        .in('id', ids)

      if (fetchErr) {
        console.error(fetchErr)
        throw new Error('Erro ao validar demandas para atualização em lote.')
      }

      if (demandsToUpdate && demandsToUpdate.length > 0) {
        const changingDemands = demandsToUpdate.filter((d) => d.status !== updates.status)
        if (changingDemands.length > 0) {
          const citizenIds = Array.from(new Set(changingDemands.map((d) => d.citizen_id)))
          const { data: allUnconcluded } = await supabase
            .from('iirgd_demands')
            .select('id, citizen_id, created_at, status')
            .in('citizen_id', citizenIds)
            .not('status', 'in', `(${IIRGD_CONCLUDED_STATUSES.join(',')})`)
            .order('created_at', { ascending: true })

          if (allUnconcluded && allUnconcluded.length > 0) {
            for (const dem of changingDemands) {
              const older = allUnconcluded.find(
                (u) =>
                  u.citizen_id === dem.citizen_id &&
                  u.id !== dem.id &&
                  dem.created_at &&
                  u.created_at &&
                  new Date(u.created_at).getTime() < new Date(dem.created_at).getTime(),
              )
              if (older) {
                const citName = (dem.iirgd_citizens as { name?: string })?.name || 'do cidadão'
                throw new Error(
                  `Não é possível atualizar em lote: a solicitação de ${citName} possui uma demanda anterior ainda não concluída.`,
                )
              }
            }
          }
        }
      }
    }

    const payload: { status: IirgdDemandStatus; observation?: string } = {
      status: updates.status,
    }

    if (updates.observation && updates.observation.trim() !== '') {
      payload.observation = updates.observation.trim()
    }

    const { data, error } = await supabase
      .from('iirgd_demands')
      .update(payload)
      .in('id', ids)
      .select('id, status')

    if (error) {
      console.error(error)
      throw new Error(error.message || 'Erro ao atualizar demandas do IIRGD em lote')
    }

    const statusLabel = IIRGD_STATUS_LABELS[updates.status] || updates.status
    await logAction(
      'BATCH_UPDATE_IIRGD_DEMAND_STATUS',
      `Atualização de status em lote para '${statusLabel}' em ${ids.length} demanda(s).`,
    )

    return data
  }

  const checkExistingCitizensAndActiveDemands = async (docs: {
    rgs?: string[]
    cpfs?: string[]
  }): Promise<{
    byRg: Map<string, ExistingCitizenLookupEntry>
    byCpf: Map<string, ExistingCitizenLookupEntry>
  }> => {
    const byRg = new Map<string, ExistingCitizenLookupEntry>()
    const byCpf = new Map<string, ExistingCitizenLookupEntry>()

    const cleanRgs = Array.from(new Set((docs.rgs || []).map((r) => r.trim()).filter(Boolean)))
    const cleanCpfs = Array.from(new Set((docs.cpfs || []).map((c) => c.trim()).filter(Boolean)))

    if (cleanRgs.length === 0 && cleanCpfs.length === 0) {
      return { byRg, byCpf }
    }

    const citizensById = new Map<string, IirgdCitizen>()

    if (cleanRgs.length > 0) {
      const { data: rgCitizens, error: rgErr } = await supabase
        .from('iirgd_citizens')
        .select('*')
        .in('rg', cleanRgs)

      if (rgErr) {
        console.error(rgErr)
        throw new Error('Erro ao verificar cidadãos existentes por RG.')
      }
      for (const cit of (rgCitizens || []) as IirgdCitizen[]) {
        if (cit.id) citizensById.set(cit.id, cit)
      }
    }

    if (cleanCpfs.length > 0) {
      const { data: cpfCitizens, error: cpfErr } = await supabase
        .from('iirgd_citizens')
        .select('*')
        .in('cpf', cleanCpfs)

      if (cpfErr) {
        console.error(cpfErr)
        throw new Error('Erro ao verificar cidadãos existentes por CPF.')
      }
      for (const cit of (cpfCitizens || []) as IirgdCitizen[]) {
        if (cit.id) citizensById.set(cit.id, cit)
      }
    }

    const citizenIds = Array.from(citizensById.keys())
    const activeCitizenIds = new Set<string>()

    if (citizenIds.length > 0) {
      const { data: activeDemands, error: activeErr } = await supabase
        .from('iirgd_demands')
        .select('citizen_id, status')
        .in('citizen_id', citizenIds)
        .in('status', IIRGD_ACTIVE_STATUSES)

      if (activeErr) {
        console.error(activeErr)
        throw new Error('Erro ao verificar solicitações em andamento dos cidadãos.')
      }

      for (const dem of (activeDemands || []) as Array<{ citizen_id: string }>) {
        if (dem.citizen_id) {
          activeCitizenIds.add(dem.citizen_id)
        }
      }
    }

    for (const cit of citizensById.values()) {
      const entry: ExistingCitizenLookupEntry = {
        citizen: cit,
        hasActiveDemand: Boolean(cit.id && activeCitizenIds.has(cit.id)),
      }
      if (cit.rg) byRg.set(cit.rg, entry)
      if (cit.cpf) byCpf.set(cit.cpf, entry)
    }

    return { byRg, byCpf }
  }

  const createDemandsBatch = async (
    items: BatchCreateIirgdDemandInput[],
  ): Promise<IirgdDemand[]> => {
    if (!items || items.length === 0) {
      return []
    }

    const baseTimestamp = Date.now()
    const itemsNeedingCitizen = items.filter((item) => !item.existingCitizenId)
    const createdByRg = new Map<string, IirgdCitizen>()
    const createdByCpf = new Map<string, IirgdCitizen>()

    if (itemsNeedingCitizen.length > 0) {
      const newCitizensPayloads = itemsNeedingCitizen.map((item, idx) => {
        const citTimestamp = new Date(baseTimestamp + idx).toISOString()
        return {
          name: item.name.trim().toUpperCase(),
          rg: item.rg ? item.rg.trim() : null,
          cpf: item.cpf ? item.cpf.trim() : null,
          created_by: user.value?.id || null,
          created_at: citTimestamp,
          updated_at: citTimestamp,
        }
      })

      const { data: createdCitizens, error: citErr } = await supabase
        .from('iirgd_citizens')
        .insert(newCitizensPayloads)
        .select('*')

      if (citErr || !createdCitizens) {
        console.error(citErr)
        throw new Error('Erro ao cadastrar os novos cidadãos do lote.')
      }

      for (const cit of createdCitizens as IirgdCitizen[]) {
        if (cit.rg) createdByRg.set(cit.rg, cit)
        if (cit.cpf) createdByCpf.set(cit.cpf, cit)
      }
    }

    const docTypeNamesById = new Map<string, string>()
    const missingDocTypeIds = Array.from(
      new Set(
        items
          .filter((item) => !item.document_type_name && item.document_type_id)
          .map((item) => item.document_type_id),
      ),
    )

    if (missingDocTypeIds.length > 0) {
      const { data: docTypes } = await supabase
        .from('iirgd_document_types')
        .select('id, name')
        .in('id', missingDocTypeIds)

      for (const dt of (docTypes || []) as Array<{ id: string; name: string }>) {
        if (dt.id && dt.name) {
          docTypeNamesById.set(dt.id, dt.name)
        }
      }
    }

    const citizenOrderMap = new Map<string, number>()

    const demandsPayloads = items.map((item, index) => {
      const cleanRg = item.rg ? item.rg.trim() : null
      const cleanCpf = item.cpf ? item.cpf.trim() : null
      const citizenId =
        item.existingCitizenId ||
        (cleanRg ? createdByRg.get(cleanRg)?.id : undefined) ||
        (cleanCpf ? createdByCpf.get(cleanCpf)?.id : undefined)

      if (!citizenId) {
        throw new Error(`Não foi possível identificar o cidadão para ${item.name}.`)
      }

      citizenOrderMap.set(citizenId, index)
      const itemTimestamp = new Date(baseTimestamp + index).toISOString()
      const resolvedDocumentTypeName =
        item.document_type_name ||
        (item.document_type_id ? docTypeNamesById.get(item.document_type_id) : null) ||
        null
      const initialStatus = getInitialIirgdDemandStatus(resolvedDocumentTypeName)

      return {
        citizen_id: citizenId,
        document_type_id: item.document_type_id || null,
        station_code: item.station_code,
        observation: item.observation || null,
        status: initialStatus,
        created_by: user.value?.id || null,
        created_at: itemTimestamp,
        updated_at: itemTimestamp,
      }
    })

    const { data: createdDemands, error: demErr } = await supabase
      .from('iirgd_demands')
      .insert(demandsPayloads)
      .select('*, iirgd_citizens(*), iirgd_document_types(name)')

    if (demErr || !createdDemands) {
      console.error(demErr)
      throw new Error('Erro ao cadastrar demandas do IIRGD em lote.')
    }

    const sortedDemands = [...(createdDemands as IirgdDemand[])].sort((a, b) => {
      const idxA = citizenOrderMap.get(a.citizen_id)
      const idxB = citizenOrderMap.get(b.citizen_id)
      if (idxA !== undefined && idxB !== undefined && idxA !== idxB) {
        return idxA - idxB
      }
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0
      return timeA - timeB
    })

    await logAction(
      'BATCH_CREATE_IIRGD_DEMANDS',
      `Cadastro em lote de ${sortedDemands.length} demanda(s) do IIRGD.`,
    )

    return sortedDemands
  }

  const deleteDemand = async (id: string, reason: string) => {
    if (!canDeleteIirgdDemand.value) {
      throw new Error('Apenas administradores podem excluir demandas do IIRGD.')
    }

    const trimmedReason = reason.trim()
    if (trimmedReason.length < 5) {
      throw new Error('Informe um motivo com pelo menos 5 caracteres para excluir a demanda.')
    }

    const { data: existing, error: fetchErr } = await supabase
      .from('iirgd_demands')
      .select(
        'id, station_code, status, created_at, observation, iirgd_citizens(name, rg, cpf), iirgd_document_types(name)',
      )
      .eq('id', id)
      .single()

    if (fetchErr || !existing) {
      throw new Error('Demanda não encontrada para exclusão.')
    }

    const { error: deleteErr } = await supabase.from('iirgd_demands').delete().eq('id', id)

    if (deleteErr) {
      console.error(deleteErr)
      throw new Error(deleteErr.message || 'Erro ao excluir a demanda do IIRGD.')
    }

    const citizen = existing.iirgd_citizens as
      { name?: string | null; rg?: string | null; cpf?: string | null } | null | undefined
    const docType = existing.iirgd_document_types as { name?: string | null } | null | undefined
    const statusLabel =
      IIRGD_STATUS_LABELS[existing.status as IirgdDemandStatus] || existing.status || '-'
    const citizenName = citizen?.name || 'Cidadão não identificado'
    const docInfo = docType?.name || 'Não informado'

    await logAction(
      'DELETE_IIRGD_DEMAND',
      `Demanda IIRGD excluída: ID ${id} | Cidadão: ${citizenName} | Posto: ${existing.station_code} | Tipo: ${docInfo} | Status: ${statusLabel} | Motivo: ${trimmedReason}`,
    )

    return true
  }

  const fetchPotentialDuplicateGroups = async (
    recentDays: number = 7,
  ): Promise<IirgdDuplicateGroup[]> => {
    const cutoffIso = new Date(Date.now() - recentDays * 24 * 60 * 60 * 1000).toISOString()

    const { data, error } = await supabase
      .from('iirgd_demands')
      .select(
        'id, citizen_id, document_type_id, station_code, observation, status, duplicate_reviewed_at, created_by, created_at, iirgd_citizens(id, name, rg, cpf), iirgd_document_types(name), profiles(name)',
      )
      .or(`status.not.in.(${IIRGD_CONCLUDED_STATUSES.join(',')}),created_at.gte.${cutoffIso}`)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Erro ao buscar possíveis duplicidades do IIRGD:', error)
      return []
    }

    return detectDuplicateIirgdDemandGroups((data || []) as IirgdDemand[], { recentDays })
  }

  const dismissDuplicatePair = async (demandIds: string[]): Promise<boolean> => {
    if (!canDeleteIirgdDemand.value) {
      throw new Error('Apenas administradores podem confirmar solicitações como não duplicadas.')
    }

    const cleanIds = Array.from(new Set(demandIds.filter(Boolean)))
    if (cleanIds.length === 0) return false

    const nowIso = new Date().toISOString()
    const { error } = await supabase
      .from('iirgd_demands')
      .update({ duplicate_reviewed_at: nowIso })
      .in('id', cleanIds)

    if (error) {
      console.error(error)
      throw new Error(error.message || 'Erro ao marcar solicitações como revisadas.')
    }

    await logAction(
      'DISMISS_IIRGD_DUPLICATE',
      `Possível duplicidade revisada e confirmada como solicitações distintas para demanda(s): ${cleanIds.join(', ')}`,
    )

    return true
  }

  return {
    fetchDemands,
    fetchDemandCounts,
    fetchIssuedDemandsTrend,
    fetchDemandById,
    fetchCitizenHistory,
    fetchDemandStatusHistory,
    createDemand,
    updateDemand,
    updateDemandsBatch,
    deleteDemand,
    fetchPotentialDuplicateGroups,
    dismissDuplicatePair,
    checkExistingCitizensAndActiveDemands,
    createDemandsBatch,
    fetchOlderUnconcludedDemand,
    checkBlockedDemands,
  }
}
