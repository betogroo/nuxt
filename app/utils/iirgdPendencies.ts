import type { IirgdDemand } from '~/composables/useIirgdDemands'
import {
  IIRGD_PENDENCY_STATUS_ORDER,
  IIRGD_PENDENCY_TYPE_CONFIG,
  type IirgdPendencyStatus,
  type IirgdPendencyTypeMeta,
  type IirgdPriorityFilter,
} from '~/constants/iirgd-status'

export interface IirgdDemandWithMeta extends IirgdDemand {
  priority: 'alert' | 'delay' | 'normal' | 'none'
  openDays: number
}

export interface PendencyStatusSummaryItem {
  meta: IirgdPendencyTypeMeta
  count: number
  delayCount: number
  alertCount: number
  normalCount: number
}

export interface PendencySummaryResult {
  total: number
  delayCount: number
  alertCount: number
  normalCount: number
  byStatus: Record<IirgdPendencyStatus, PendencyStatusSummaryItem>
  items: PendencyStatusSummaryItem[]
}

export interface PendencyColumnGroup {
  status: IirgdPendencyStatus
  meta: IirgdPendencyTypeMeta
  demands: IirgdDemandWithMeta[]
  delayCount: number
  alertCount: number
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

export function getDemandOpenDays(createdAt?: string | null, now: Date = new Date()): number {
  if (!createdAt) return 0
  const parsed = new Date(createdAt)
  if (Number.isNaN(parsed.getTime())) return 0
  const diffMs = now.getTime() - parsed.getTime()
  if (diffMs <= 0) return 0
  return Math.floor(diffMs / MS_PER_DAY)
}

export function formatOpenDaysLabel(days: number): string {
  if (days <= 0) return 'Hoje'
  if (days === 1) return 'há 1 dia'
  return `há ${days} dias`
}

export function isIirgdPendencyStatus(status?: string | null): status is IirgdPendencyStatus {
  if (!status) return false
  return (IIRGD_PENDENCY_STATUS_ORDER as readonly string[]).includes(status)
}

export function buildPendencySummary(demands: IirgdDemandWithMeta[]): PendencySummaryResult {
  const byStatus = {} as Record<IirgdPendencyStatus, PendencyStatusSummaryItem>

  for (const status of IIRGD_PENDENCY_STATUS_ORDER) {
    byStatus[status] = {
      meta: IIRGD_PENDENCY_TYPE_CONFIG[status],
      count: 0,
      delayCount: 0,
      alertCount: 0,
      normalCount: 0,
    }
  }

  let total = 0
  let delayCount = 0
  let alertCount = 0
  let normalCount = 0

  for (const demand of demands) {
    if (!isIirgdPendencyStatus(demand.status)) continue
    const entry = byStatus[demand.status]
    entry.count += 1
    total += 1

    if (demand.priority === 'delay') {
      entry.delayCount += 1
      delayCount += 1
    } else if (demand.priority === 'alert') {
      entry.alertCount += 1
      alertCount += 1
    } else {
      entry.normalCount += 1
      normalCount += 1
    }
  }

  return {
    total,
    delayCount,
    alertCount,
    normalCount,
    byStatus,
    items: IIRGD_PENDENCY_STATUS_ORDER.map((status) => byStatus[status]),
  }
}

export function filterPendencyDemands(
  demands: IirgdDemandWithMeta[],
  filters: {
    status?: IirgdPendencyStatus | null
    priority?: IirgdPriorityFilter
  },
): IirgdDemandWithMeta[] {
  const { status = null, priority = 'all' } = filters

  return demands.filter((demand) => {
    if (status && demand.status !== status) return false
    if (priority === 'delay' && demand.priority !== 'delay') return false
    if (priority === 'alert' && demand.priority !== 'alert') return false
    if (priority === 'normal' && demand.priority !== 'normal' && demand.priority !== 'none') {
      return false
    }
    return true
  })
}

const PRIORITY_WEIGHT: Record<IirgdDemandWithMeta['priority'], number> = {
  delay: 0,
  alert: 1,
  normal: 2,
  none: 3,
}

export function sortPendenciesByUrgency(demands: IirgdDemandWithMeta[]): IirgdDemandWithMeta[] {
  return [...demands].sort((a, b) => {
    const priorityDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
    if (priorityDiff !== 0) return priorityDiff

    const timeA = a.created_at ? new Date(a.created_at).getTime() : Number.MAX_SAFE_INTEGER
    const timeB = b.created_at ? new Date(b.created_at).getTime() : Number.MAX_SAFE_INTEGER
    return timeA - timeB
  })
}

export function groupPendenciesByStatus(
  demands: IirgdDemandWithMeta[],
  visibleStatuses?: IirgdPendencyStatus[] | null,
): PendencyColumnGroup[] {
  const statusesToInclude =
    visibleStatuses && visibleStatuses.length > 0 ? visibleStatuses : IIRGD_PENDENCY_STATUS_ORDER

  const buckets = new Map<IirgdPendencyStatus, IirgdDemandWithMeta[]>()
  for (const status of statusesToInclude) {
    buckets.set(status, [])
  }

  for (const demand of demands) {
    if (!isIirgdPendencyStatus(demand.status)) continue
    const bucket = buckets.get(demand.status)
    if (bucket) {
      bucket.push(demand)
    }
  }

  return statusesToInclude.map((status) => {
    const sorted = sortPendenciesByUrgency(buckets.get(status) || [])
    let delayCount = 0
    let alertCount = 0
    for (const item of sorted) {
      if (item.priority === 'delay') delayCount += 1
      else if (item.priority === 'alert') alertCount += 1
    }

    return {
      status,
      meta: IIRGD_PENDENCY_TYPE_CONFIG[status],
      demands: sorted,
      delayCount,
      alertCount,
    }
  })
}
