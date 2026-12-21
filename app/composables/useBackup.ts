import { ref } from 'vue'
import { useSupabaseClient } from '#imports'
import { useLogger } from './useLogger'
import type {
  BackupFileStructure,
  BackupInspection,
  BackupSummary,
  RestoreResult,
} from '~/types/backup'

export const useBackup = () => {
  const supabase = useSupabaseClient()
  const { logAction } = useLogger()
  const isGenerating = ref(false)
  const isRestoring = ref(false)
  const isFetchingCounts = ref(false)

  const fetchCurrentCounts = async (): Promise<BackupSummary> => {
    isFetchingCounts.value = true
    try {
      const [
        { count: profilesCount },
        { count: suppliersCount },
        { count: expenseNaturesCount },
        { count: productClassesCount },
        { count: productCharacteristicKeysCount },
        { count: measurementUnitsCount },
        { count: unitAliasesCount },
        { count: unitAliasLinksCount },
        { count: productsCount },
        { count: productUnitsCount },
        { count: productCharacteristicsCount },
        { count: brandsCount },
        { count: realProductsCount },
        { count: productKeywordsCount },
        { count: demandsCount },
        { count: demandCommitmentsCount },
        { count: demandCommitmentLiquidationsCount },
        { count: demandEtpsCount },
        { count: demandTrsCount },
        { count: demandContractingNoticesCount },
        { count: demandProductsCount },
        { count: demandBidsCount },
        { count: demandResponsiblesCount },
        { count: demandItemHistoryCount },
        { count: warehouseSheetsCount },
        { count: warehouseSheetItemsCount },
        { count: citizensCount },
        { count: docTypesCount },
        { count: iirgdDemandsCount },
        { count: iirgdHistoryCount },
        { count: iirgdSettingsCount },
        { count: systemSettingsCount },
        { count: electionsCount },
        { count: candidatesCount },
        { count: ballotBoxesCount },
        { count: committeeMembersCount },
        { count: votersCount },
        { count: voterAttendanceCount },
        { count: electionVotesCount },
        { count: schoolIncidentsCount },
        { count: schoolIncidentParticipantsCount },
        { count: logsCount },
      ] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('suppliers').select('id', { count: 'exact', head: true }),
        supabase.from('expense_natures').select('id', { count: 'exact', head: true }),
        supabase.from('product_classes').select('id', { count: 'exact', head: true }),
        supabase.from('product_characteristic_keys').select('id', { count: 'exact', head: true }),
        supabase.from('measurement_units').select('id', { count: 'exact', head: true }),
        supabase.from('measurement_unit_aliases').select('id', { count: 'exact', head: true }),
        supabase.from('measurement_unit_alias_links').select('id', { count: 'exact', head: true }),
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase.from('product_units').select('id', { count: 'exact', head: true }),
        supabase.from('product_characteristics').select('id', { count: 'exact', head: true }),
        supabase.from('brands').select('id', { count: 'exact', head: true }),
        supabase.from('real_products').select('id', { count: 'exact', head: true }),
        supabase.from('product_keywords').select('id', { count: 'exact', head: true }),
        supabase.from('demands').select('id', { count: 'exact', head: true }),
        supabase.from('demand_commitments').select('id', { count: 'exact', head: true }),
        supabase
          .from('demand_commitment_liquidations')
          .select('id', { count: 'exact', head: true }),
        supabase.from('demand_etps').select('id', { count: 'exact', head: true }),
        supabase.from('demand_trs').select('id', { count: 'exact', head: true }),
        supabase.from('demand_contracting_notices').select('id', { count: 'exact', head: true }),
        supabase.from('demand_products').select('id', { count: 'exact', head: true }),
        supabase.from('demand_product_bids').select('id', { count: 'exact', head: true }),
        supabase.from('demand_responsibles').select('id', { count: 'exact', head: true }),
        supabase.from('demand_item_status_history').select('id', { count: 'exact', head: true }),
        supabase.from('warehouse_sheets').select('id', { count: 'exact', head: true }),
        supabase.from('warehouse_sheet_items').select('id', { count: 'exact', head: true }),
        supabase.from('iirgd_citizens').select('id', { count: 'exact', head: true }),
        supabase.from('iirgd_document_types').select('id', { count: 'exact', head: true }),
        supabase.from('iirgd_demands').select('id', { count: 'exact', head: true }),
        supabase.from('iirgd_demand_status_history').select('id', { count: 'exact', head: true }),
        supabase.from('iirgd_settings').select('id', { count: 'exact', head: true }),
        supabase.from('system_settings').select('key', { count: 'exact', head: true }),
        supabase.from('elections').select('id', { count: 'exact', head: true }),
        supabase.from('candidates').select('id', { count: 'exact', head: true }),
        supabase.from('ballot_boxes').select('id', { count: 'exact', head: true }),
        supabase.from('election_committee_members').select('id', { count: 'exact', head: true }),
        supabase.from('election_voters').select('id', { count: 'exact', head: true }),
        supabase.from('election_voter_attendance').select('id', { count: 'exact', head: true }),
        supabase.from('election_votes').select('id', { count: 'exact', head: true }),
        supabase.from('school_incidents').select('id', { count: 'exact', head: true }),
        supabase.from('school_incident_participants').select('id', { count: 'exact', head: true }),
        supabase.from('logs').select('id', { count: 'exact', head: true }),
      ])

      return {
        profiles: profilesCount || 0,
        suppliers: suppliersCount || 0,
        expense_natures: expenseNaturesCount || 0,
        product_classes: productClassesCount || 0,
        product_characteristic_keys: productCharacteristicKeysCount || 0,
        measurement_units: measurementUnitsCount || 0,
        measurement_unit_aliases: unitAliasesCount || 0,
        measurement_unit_alias_links: unitAliasLinksCount || 0,
        products: productsCount || 0,
        product_units: productUnitsCount || 0,
        product_characteristics: productCharacteristicsCount || 0,
        brands: brandsCount || 0,
        real_products: realProductsCount || 0,
        product_keywords: productKeywordsCount || 0,
        demands: demandsCount || 0,
        demand_commitments: demandCommitmentsCount || 0,
        demand_commitment_liquidations: demandCommitmentLiquidationsCount || 0,
        demand_etps: demandEtpsCount || 0,
        demand_trs: demandTrsCount || 0,
        demand_contracting_notices: demandContractingNoticesCount || 0,
        demand_products: demandProductsCount || 0,
        demand_product_bids: demandBidsCount || 0,
        demand_responsibles: demandResponsiblesCount || 0,
        demand_item_status_history: demandItemHistoryCount || 0,
        warehouse_sheets: warehouseSheetsCount || 0,
        warehouse_sheet_items: warehouseSheetItemsCount || 0,
        iirgd_citizens: citizensCount || 0,
        iirgd_document_types: docTypesCount || 0,
        iirgd_demands: iirgdDemandsCount || 0,
        iirgd_demand_status_history: iirgdHistoryCount || 0,
        iirgd_settings: iirgdSettingsCount || 0,
        system_settings: systemSettingsCount || 0,
        elections: electionsCount || 0,
        candidates: candidatesCount || 0,
        ballot_boxes: ballotBoxesCount || 0,
        election_committee_members: committeeMembersCount || 0,
        election_voters: votersCount || 0,
        election_voter_attendance: voterAttendanceCount || 0,
        election_votes: electionVotesCount || 0,
        school_incidents: schoolIncidentsCount || 0,
        school_incident_participants: schoolIncidentParticipantsCount || 0,
        logs: logsCount || 0,
      }
    } finally {
      isFetchingCounts.value = false
    }
  }

  const generateBackup = async (): Promise<BackupFileStructure> => {
    isGenerating.value = true
    try {
      const { data, error } = await supabase.rpc('generate_system_backup')
      if (error) {
        console.error('Erro na RPC generate_system_backup:', error)
        throw new Error(error.message || 'Falha ao gerar o arquivo de backup.')
      }

      const backup = data as unknown as BackupFileStructure
      const now = new Date()
      const timestampStr = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
      const filename = `backup_sistema_${timestampStr}.json`

      downloadJson(backup, filename)

      await logAction('GENERATE_BACKUP', `Backup do sistema gerado com sucesso: ${filename}`)
      return backup
    } finally {
      isGenerating.value = false
    }
  }

  const inspectBackupFile = async (file: File): Promise<BackupInspection> => {
    try {
      const content = await file.text()
      const parsed = JSON.parse(content)

      if (!parsed || typeof parsed !== 'object') {
        return {
          isValid: false,
          errorMessage: 'O arquivo selecionado não contém um JSON válido.',
          counts: {},
        }
      }

      if (!parsed.data || typeof parsed.data !== 'object') {
        return {
          isValid: false,
          errorMessage: 'Estrutura inválida: propriedade "data" não encontrada.',
          counts: {},
        }
      }

      const data = parsed.data as Record<string, unknown[]>
      const counts: Partial<BackupSummary> = {
        profiles: Array.isArray(data.profiles) ? data.profiles.length : 0,
        suppliers: Array.isArray(data.suppliers) ? data.suppliers.length : 0,
        expense_natures: Array.isArray(data.expense_natures) ? data.expense_natures.length : 0,
        product_classes: Array.isArray(data.product_classes) ? data.product_classes.length : 0,
        product_characteristic_keys: Array.isArray(data.product_characteristic_keys)
          ? data.product_characteristic_keys.length
          : 0,
        measurement_units: Array.isArray(data.measurement_units)
          ? data.measurement_units.length
          : 0,
        measurement_unit_aliases: Array.isArray(data.measurement_unit_aliases)
          ? data.measurement_unit_aliases.length
          : 0,
        measurement_unit_alias_links: Array.isArray(data.measurement_unit_alias_links)
          ? data.measurement_unit_alias_links.length
          : 0,
        products: Array.isArray(data.products) ? data.products.length : 0,
        product_units: Array.isArray(data.product_units) ? data.product_units.length : 0,
        product_characteristics: Array.isArray(data.product_characteristics)
          ? data.product_characteristics.length
          : 0,
        brands: Array.isArray(data.brands) ? data.brands.length : 0,
        real_products: Array.isArray(data.real_products) ? data.real_products.length : 0,
        product_keywords: Array.isArray(data.product_keywords) ? data.product_keywords.length : 0,
        demands: Array.isArray(data.demands) ? data.demands.length : 0,
        demand_commitments: Array.isArray(data.demand_commitments)
          ? data.demand_commitments.length
          : 0,
        demand_commitment_liquidations: Array.isArray(data.demand_commitment_liquidations)
          ? data.demand_commitment_liquidations.length
          : 0,
        demand_etps: Array.isArray(data.demand_etps) ? data.demand_etps.length : 0,
        demand_trs: Array.isArray(data.demand_trs) ? data.demand_trs.length : 0,
        demand_contracting_notices: Array.isArray(data.demand_contracting_notices)
          ? data.demand_contracting_notices.length
          : 0,
        demand_products: Array.isArray(data.demand_products) ? data.demand_products.length : 0,
        demand_product_bids: Array.isArray(data.demand_product_bids)
          ? data.demand_product_bids.length
          : 0,
        demand_responsibles: Array.isArray(data.demand_responsibles)
          ? data.demand_responsibles.length
          : 0,
        demand_item_status_history: Array.isArray(data.demand_item_status_history)
          ? data.demand_item_status_history.length
          : 0,
        warehouse_sheets: Array.isArray(data.warehouse_sheets) ? data.warehouse_sheets.length : 0,
        warehouse_sheet_items: Array.isArray(data.warehouse_sheet_items)
          ? data.warehouse_sheet_items.length
          : 0,
        iirgd_citizens: Array.isArray(data.iirgd_citizens) ? data.iirgd_citizens.length : 0,
        iirgd_document_types: Array.isArray(data.iirgd_document_types)
          ? data.iirgd_document_types.length
          : 0,
        iirgd_demands: Array.isArray(data.iirgd_demands) ? data.iirgd_demands.length : 0,
        iirgd_demand_status_history: Array.isArray(data.iirgd_demand_status_history)
          ? data.iirgd_demand_status_history.length
          : 0,
        iirgd_settings: Array.isArray(data.iirgd_settings) ? data.iirgd_settings.length : 0,
        system_settings: Array.isArray(data.system_settings) ? data.system_settings.length : 0,
        elections: Array.isArray(data.elections) ? data.elections.length : 0,
        candidates: Array.isArray(data.candidates) ? data.candidates.length : 0,
        ballot_boxes: Array.isArray(data.ballot_boxes) ? data.ballot_boxes.length : 0,
        election_committee_members: Array.isArray(data.election_committee_members)
          ? data.election_committee_members.length
          : 0,
        election_voters: Array.isArray(data.election_voters) ? data.election_voters.length : 0,
        election_voter_attendance: Array.isArray(data.election_voter_attendance)
          ? data.election_voter_attendance.length
          : 0,
        election_votes: Array.isArray(data.election_votes) ? data.election_votes.length : 0,
        school_incidents: Array.isArray(data.school_incidents) ? data.school_incidents.length : 0,
        school_incident_participants: Array.isArray(data.school_incident_participants)
          ? data.school_incident_participants.length
          : 0,
        logs: Array.isArray(data.logs) ? data.logs.length : 0,
      }

      return {
        isValid: true,
        system: parsed.system || 'Sistema de Demandas',
        version: parsed.version || '1.0',
        timestamp: parsed.timestamp,
        generatedBy: parsed.generated_by?.name,
        counts,
        payload: parsed as BackupFileStructure,
      }
    } catch (e: unknown) {
      return {
        isValid: false,
        errorMessage: e instanceof Error ? e.message : 'Falha ao processar o arquivo.',
        counts: {},
      }
    }
  }

  const restoreBackup = async (payload: BackupFileStructure): Promise<RestoreResult> => {
    isRestoring.value = true
    try {
      const { data, error } = await supabase.rpc('restore_system_backup', {
        p_payload: payload as unknown as Record<string, unknown>,
      })

      if (error) {
        console.error('Erro na RPC restore_system_backup:', error)
        throw new Error(error.message || 'Falha ao restaurar o backup.')
      }

      const result = data as unknown as RestoreResult
      await logAction('RESTORE_BACKUP', 'Restauração de backup concluída com sucesso.')
      return result
    } finally {
      isRestoring.value = false
    }
  }

  return {
    isGenerating,
    isRestoring,
    isFetchingCounts,
    fetchCurrentCounts,
    generateBackup,
    inspectBackupFile,
    restoreBackup,
  }
}
