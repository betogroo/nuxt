import type { Database } from '~/types/database.types'

export type RecentLog = Database['public']['Tables']['logs']['Row'] & {
  profiles?: { name: string } | null
}

export interface BackupHealthStatus {
  status: 'ok' | 'stale' | 'never'
  color: 'cyan' | 'warning'
  label: string
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

export const getBackupHealth = (
  lastBackupAt: string | null | undefined,
  thresholdDays = 7,
  now: Date = new Date(),
): BackupHealthStatus => {
  if (!lastBackupAt) {
    return {
      status: 'never',
      color: 'warning',
      label: 'Nenhum backup registrado',
    }
  }

  const parsedTime = new Date(lastBackupAt).getTime()
  if (Number.isNaN(parsedTime)) {
    return {
      status: 'never',
      color: 'warning',
      label: 'Nenhum backup registrado',
    }
  }

  const diffDays = (now.getTime() - parsedTime) / MS_PER_DAY
  if (diffDays > thresholdDays) {
    return {
      status: 'stale',
      color: 'warning',
      label: `Há mais de ${thresholdDays} dias`,
    }
  }

  return {
    status: 'ok',
    color: 'cyan',
    label: 'Backup em dia',
  }
}

export const useAdminDashboard = () => {
  const supabase = useSupabaseClient<Database>()

  const fetchDashboardMetrics = async () => {
    const [
      usersRes,
      productsRes,
      demandsRes,
      iirgdDemandsRes,
      suppliersRes,
      logsRes,
      returnDemandsRes,
      lastBackupRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('products').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('demands').select('*', { count: 'exact', head: true }).is('deleted_at', null),
      supabase.from('iirgd_demands').select('*', { count: 'exact', head: true }),
      supabase.from('suppliers').select('*', { count: 'exact', head: true }),
      supabase
        .from('logs')
        .select('*, profiles(name)')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('demands')
        .select('id, name, status')
        .is('deleted_at', null)
        .eq('is_return_requested', true)
        .order('created_at', { ascending: false }),
      supabase
        .from('logs')
        .select('*, profiles(name)')
        .eq('action', 'GENERATE_BACKUP')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])

    return {
      usersCount: usersRes.count || 0,
      productsCount: productsRes.count || 0,
      demandsCount: demandsRes.count || 0,
      iirgdDemandsCount: iirgdDemandsRes.count || 0,
      suppliersCount: suppliersRes.count || 0,
      recentLogs: (logsRes.data as RecentLog[]) || [],
      pendingReturnDemands: returnDemandsRes.data || [],
      lastBackupLog: (lastBackupRes.data as RecentLog | null) || null,
    }
  }

  const getLogColor = (action: string) => {
    if (action.includes('CREATE') || action.includes('ADD')) return 'success'
    if (action.includes('DELETE') || action.includes('REMOVE')) return 'error'
    if (action.includes('UPDATE')) return 'warning'
    return 'primary'
  }

  return {
    fetchDashboardMetrics,
    getLogColor,
    getBackupHealth,
  }
}
