import type { Database } from '~/types/database.types'
import type { IirgdDemand } from '~/composables/useIirgdDemands'
import { IIRGD_CONCLUDED_STATUSES } from '~/constants/iirgd-status'
import { detectDuplicateIirgdDemandGroups } from '~/utils/iirgdDuplicates'

export const usePendingTasks = () => {
  const supabase = useSupabaseClient<Database>()

  const { data: pendingUnitsCount, refresh: refreshPendingUnits } = useAsyncData(
    'pending-units-count',
    async () => {
      const { count, error } = await supabase
        .from('measurement_units')
        .select('*', { count: 'exact', head: true })
        .eq('is_pending', true)

      if (error) {
        console.error('Erro ao buscar unidades pendentes:', error)
        return 0
      }

      return count || 0
    },
    { default: () => 0 },
  )

  const { data: pendingExpenseNaturesCount, refresh: refreshPendingExpenseNatures } = useAsyncData(
    'pending-expense-natures-count',
    async () => {
      const { count, error } = await supabase
        .from('expense_natures')
        .select('*', { count: 'exact', head: true })
        .eq('is_pending', true)
      if (error) {
        console.error('Erro ao buscar naturezas pendentes:', error)
        return 0
      }
      return count || 0
    },
    { default: () => 0 },
  )
  const { data: pendingProductClassesCount, refresh: refreshPendingProductClasses } = useAsyncData(
    'pending-product-classes-count',
    async () => {
      const { count, error } = await supabase
        .from('product_classes')
        .select('*', { count: 'exact', head: true })
        .eq('is_pending', true)
      if (error) {
        console.error('Erro ao buscar classes pendentes:', error)
        return 0
      }
      return count || 0
    },
    { default: () => 0 },
  )

  const { data: pendingReturnsCount, refresh: refreshPendingReturns } = useAsyncData(
    'pending-returns-count',
    async () => {
      const { count, error } = await supabase
        .from('demands')
        .select('*', { count: 'exact', head: true })
        .is('deleted_at', null)
        .eq('is_return_requested', true)

      if (error) {
        console.error('Erro ao buscar demandas com retorno solicitado:', error)
        return 0
      }

      return count || 0
    },
    { default: () => 0 },
  )

  const { data: pendingIirgdDocumentTypesCount, refresh: refreshPendingIirgdDocumentTypes } =
    useAsyncData(
      'pending-iirgd-doc-types-count',
      async () => {
        const { count, error } = await supabase
          .from('iirgd_document_types')
          .select('*', { count: 'exact', head: true })
          .eq('is_pending', true)

        if (error) {
          console.error('Erro ao buscar tipos de documento IIRGD pendentes:', error)
          return 0
        }

        return count || 0
      },
      { default: () => 0 },
    )

  const { data: pendingCharacteristicKeysCount, refresh: refreshPendingCharacteristicKeys } =
    useAsyncData(
      'pending-characteristic-keys-count',
      async () => {
        const { count, error } = await supabase
          .from('product_characteristic_keys')
          .select('*', { count: 'exact', head: true })
          .eq('is_pending', true)

        if (error) {
          console.error('Erro ao buscar características pendentes:', error)
          return 0
        }

        return count || 0
      },
      { default: () => 0 },
    )

  const { data: pendingBrandsCount, refresh: refreshPendingBrands } = useAsyncData(
    'pending-brands-count',
    async () => {
      const { count, error } = await supabase
        .from('brands')
        .select('*', { count: 'exact', head: true })
        .eq('is_pending', true)

      if (error) {
        console.error('Erro ao buscar marcas pendentes:', error)
        return 0
      }

      return count || 0
    },
    { default: () => 0 },
  )

  const { data: pendingIirgdDuplicatesCount, refresh: refreshPendingIirgdDuplicates } =
    useAsyncData(
      'pending-iirgd-duplicates-count',
      async () => {
        const cutoffIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        const { data, error } = await supabase
          .from('iirgd_demands')
          .select(
            'id, citizen_id, document_type_id, station_code, status, duplicate_reviewed_at, created_by, created_at',
          )
          .or(`status.not.in.(${IIRGD_CONCLUDED_STATUSES.join(',')}),created_at.gte.${cutoffIso}`)

        if (error) {
          console.error('Erro ao buscar possíveis duplicidades do IIRGD:', error)
          return 0
        }

        return detectDuplicateIirgdDemandGroups((data || []) as IirgdDemand[], { recentDays: 7 })
          .length
      },
      { default: () => 0 },
    )

  const totalPending = computed(() => {
    return (
      (pendingUnitsCount.value || 0) +
      (pendingReturnsCount.value || 0) +
      (pendingExpenseNaturesCount.value || 0) +
      (pendingProductClassesCount.value || 0) +
      (pendingIirgdDocumentTypesCount.value || 0) +
      (pendingCharacteristicKeysCount.value || 0) +
      (pendingBrandsCount.value || 0) +
      (pendingIirgdDuplicatesCount.value || 0)
    )
  })

  const refreshAll = async () => {
    await Promise.all([
      refreshPendingUnits(),
      refreshPendingReturns(),
      refreshPendingExpenseNatures(),
      refreshPendingProductClasses(),
      refreshPendingIirgdDocumentTypes(),
      refreshPendingCharacteristicKeys(),
      refreshPendingBrands(),
      refreshPendingIirgdDuplicates(),
    ])
  }

  return {
    pendingUnitsCount,
    pendingExpenseNaturesCount,
    pendingProductClassesCount,
    pendingCharacteristicKeysCount,
    pendingBrandsCount,
    pendingReturnsCount,
    pendingIirgdDocumentTypesCount,
    pendingIirgdDuplicatesCount,
    totalPending,
    refreshAll,
    refreshPendingUnits,
    refreshPendingExpenseNatures,
    refreshPendingProductClasses,
    refreshPendingCharacteristicKeys,
    refreshPendingReturns,
    refreshPendingIirgdDocumentTypes,
    refreshPendingIirgdDuplicates,
  }
}
