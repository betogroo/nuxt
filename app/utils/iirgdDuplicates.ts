import type { IirgdDemand } from '~/composables/useIirgdDemands'
import { isIirgdDemandConcluded } from '~/constants/iirgd-status'

export type DuplicateLikelihood = 'high' | 'medium' | 'low'

export interface IirgdDuplicateGroup {
  citizenId: string
  citizenName: string
  primaryDemand: IirgdDemand
  otherDemand: IirgdDemand
  comparison: IirgdDemandComparison
}

export interface IirgdDemandComparison {
  otherDemand: IirgdDemand
  timeDiffMinutes: number | null
  formattedTimeDiff: string
  sameDocumentType: boolean
  sameStation: boolean
  sameAuthor: boolean
  sameDay: boolean
  withinShortWindow: boolean
  likelihood: DuplicateLikelihood
  reasons: string[]
}

const SHORT_WINDOW_MINUTES = 24 * 60 // 24 hours
const VERY_SHORT_WINDOW_MINUTES = 60 // 1 hour

export function formatTimeDifference(diffMinutes: number | null): string {
  if (diffMinutes === null || Number.isNaN(diffMinutes)) return 'Intervalo indisponível'
  const rounded = Math.max(0, Math.round(diffMinutes))
  if (rounded < 1) return 'menos de 1 minuto'
  if (rounded === 1) return '1 minuto'
  if (rounded < 60) return `${rounded} minutos`

  const hours = Math.floor(rounded / 60)
  const remainingMinutes = rounded % 60
  if (hours < 24) {
    if (remainingMinutes === 0) {
      return hours === 1 ? '1 hora' : `${hours} horas`
    }
    return `${hours}h ${remainingMinutes}min`
  }

  const days = Math.floor(hours / 24)
  return days === 1 ? '1 dia' : `${days} dias`
}

function getLocalDateKey(isoDate?: string | null): string | null {
  if (!isoDate) return null
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function compareIirgdDemands(
  current: IirgdDemand,
  other: IirgdDemand,
): IirgdDemandComparison {
  let timeDiffMinutes: number | null = null
  if (current.created_at && other.created_at) {
    const t1 = new Date(current.created_at).getTime()
    const t2 = new Date(other.created_at).getTime()
    if (!Number.isNaN(t1) && !Number.isNaN(t2)) {
      timeDiffMinutes = Math.abs(t1 - t2) / 60000
    }
  }

  const formattedTimeDiff = formatTimeDifference(timeDiffMinutes)

  const sameDocumentType = Boolean(
    current.document_type_id &&
    other.document_type_id &&
    current.document_type_id === other.document_type_id,
  )
  const sameStation = Boolean(
    current.station_code && other.station_code && current.station_code === other.station_code,
  )
  const sameAuthor = Boolean(
    current.created_by && other.created_by && current.created_by === other.created_by,
  )
  const currentDay = getLocalDateKey(current.created_at)
  const otherDay = getLocalDateKey(other.created_at)
  const sameDay = Boolean(currentDay && otherDay && currentDay === otherDay)
  const withinShortWindow = timeDiffMinutes !== null && timeDiffMinutes <= SHORT_WINDOW_MINUTES
  const withinVeryShortWindow =
    timeDiffMinutes !== null && timeDiffMinutes <= VERY_SHORT_WINDOW_MINUTES

  const reasons: string[] = []
  if (sameDocumentType) reasons.push('Mesmo tipo de documento')
  if (sameStation) reasons.push('Mesmo posto de atendimento')
  if (sameAuthor) reasons.push('Cadastradas pelo mesmo usuário')
  if (withinShortWindow) {
    reasons.push(`Criadas com ${formattedTimeDiff} de diferença`)
  } else if (sameDay) {
    reasons.push('Cadastradas no mesmo dia')
  }

  let likelihood: DuplicateLikelihood = 'low'
  if (
    (sameDocumentType && withinShortWindow) ||
    (sameStation && sameAuthor && withinVeryShortWindow) ||
    (sameDocumentType && sameStation && sameDay)
  ) {
    likelihood = 'high'
  } else if (sameDocumentType || withinShortWindow || (sameStation && sameAuthor)) {
    likelihood = 'medium'
  }

  return {
    otherDemand: other,
    timeDiffMinutes,
    formattedTimeDiff,
    sameDocumentType,
    sameStation,
    sameAuthor,
    sameDay,
    withinShortWindow,
    likelihood,
    reasons,
  }
}

const LIKELIHOOD_RANK: Record<DuplicateLikelihood, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

export function findPotentialDuplicateDemands(
  current: IirgdDemand | null | undefined,
  citizenHistory: IirgdDemand[] | null | undefined,
): IirgdDemandComparison[] {
  if (!current?.id || !Array.isArray(citizenHistory) || citizenHistory.length <= 1) return []

  const comparisons = citizenHistory
    .filter((item) => item.id && item.id !== current.id)
    .map((other) => compareIirgdDemands(current, other))

  comparisons.sort((a, b) => {
    const rankDiff = LIKELIHOOD_RANK[a.likelihood] - LIKELIHOOD_RANK[b.likelihood]
    if (rankDiff !== 0) return rankDiff
    const diffA = a.timeDiffMinutes ?? Number.POSITIVE_INFINITY
    const diffB = b.timeDiffMinutes ?? Number.POSITIVE_INFINITY
    return diffA - diffB
  })

  return comparisons
}

/**
 * Detects citizens with high-likelihood potentially duplicate IIRGD demands.
 * Triggers when at least one demand in the pair is not concluded OR created within `recentDays` (default 7),
 * and skips pairs where both demands have already been dismissed via `duplicate_reviewed_at`.
 */
export function detectDuplicateIirgdDemandGroups(
  demands: IirgdDemand[] | null | undefined,
  options?: { recentDays?: number; now?: Date },
): IirgdDuplicateGroup[] {
  if (!Array.isArray(demands) || demands.length < 2) return []

  const recentDays = options?.recentDays ?? 7
  const nowMs = (options?.now ?? new Date()).getTime()
  const recentCutoffMs = nowMs - recentDays * 24 * 60 * 60 * 1000

  const byCitizen = new Map<string, IirgdDemand[]>()
  for (const demand of demands) {
    if (!demand.id || !demand.citizen_id) continue
    const list = byCitizen.get(demand.citizen_id)
    if (list) {
      list.push(demand)
    } else {
      byCitizen.set(demand.citizen_id, [demand])
    }
  }

  const groups: IirgdDuplicateGroup[] = []

  for (const [citizenId, list] of byCitizen.entries()) {
    if (list.length < 2) continue

    // Sort newest first
    const sorted = [...list].sort((a, b) => {
      const tA = a.created_at ? new Date(a.created_at).getTime() : 0
      const tB = b.created_at ? new Date(b.created_at).getTime() : 0
      return tB - tA
    })

    let bestMatch: IirgdDuplicateGroup | null = null

    for (let i = 0; i < sorted.length; i++) {
      const d1 = sorted[i]!
      for (let j = i + 1; j < sorted.length; j++) {
        const d2 = sorted[j]!

        // Skip pairs already reviewed/dismissed by admin
        if (d1.duplicate_reviewed_at && d2.duplicate_reviewed_at) continue

        // Must have at least one active (non-concluded) demand OR created within recentDays
        const hasActive = !isIirgdDemandConcluded(d1.status) || !isIirgdDemandConcluded(d2.status)
        const t1 = d1.created_at ? new Date(d1.created_at).getTime() : 0
        const t2 = d2.created_at ? new Date(d2.created_at).getTime() : 0
        const isRecent = t1 >= recentCutoffMs || t2 >= recentCutoffMs

        if (!hasActive && !isRecent) continue

        const comparison = compareIirgdDemands(d1, d2)
        if (comparison.likelihood !== 'high') continue

        const candidate: IirgdDuplicateGroup = {
          citizenId,
          citizenName:
            d1.iirgd_citizens?.name || d2.iirgd_citizens?.name || 'Cidadão não identificado',
          primaryDemand: d1,
          otherDemand: d2,
          comparison,
        }

        if (
          !bestMatch ||
          (candidate.comparison.timeDiffMinutes ?? Number.POSITIVE_INFINITY) <
            (bestMatch.comparison.timeDiffMinutes ?? Number.POSITIVE_INFINITY)
        ) {
          bestMatch = candidate
        }
      }
    }

    if (bestMatch) {
      groups.push(bestMatch)
    }
  }

  groups.sort((a, b) => {
    const tA = a.primaryDemand.created_at ? new Date(a.primaryDemand.created_at).getTime() : 0
    const tB = b.primaryDemand.created_at ? new Date(b.primaryDemand.created_at).getTime() : 0
    return tB - tA
  })

  return groups
}
