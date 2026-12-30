import { describe, it, expect } from 'vitest'
import {
  compareIirgdDemands,
  detectDuplicateIirgdDemandGroups,
  findPotentialDuplicateDemands,
  formatTimeDifference,
} from '~/utils/iirgdDuplicates'
import type { IirgdDemand } from '~/composables/useIirgdDemands'

describe('iirgdDuplicates', () => {
  it('formats time differences clearly across minutes, hours, and days', () => {
    expect(formatTimeDifference(null)).toBe('Intervalo indisponível')
    expect(formatTimeDifference(0.2)).toBe('menos de 1 minuto')
    expect(formatTimeDifference(1)).toBe('1 minuto')
    expect(formatTimeDifference(15)).toBe('15 minutos')
    expect(formatTimeDifference(60)).toBe('1 hora')
    expect(formatTimeDifference(95)).toBe('1h 35min')
    expect(formatTimeDifference(24 * 60)).toBe('1 dia')
    expect(formatTimeDifference(72 * 60)).toBe('3 dias')
  })

  it('classifies demands created minutes apart with same document type and station as high likelihood', () => {
    const current: IirgdDemand = {
      id: 'd1',
      citizen_id: 'c1',
      station_code: '1062-9',
      document_type_id: 'doc-1',
      created_by: 'user-1',
      created_at: '2026-12-30T10:00:00Z',
      status: 'new',
    }
    const duplicate: IirgdDemand = {
      id: 'd2',
      citizen_id: 'c1',
      station_code: '1062-9',
      document_type_id: 'doc-1',
      created_by: 'user-1',
      created_at: '2026-12-30T10:04:00Z',
      status: 'new',
    }

    const result = compareIirgdDemands(current, duplicate)
    expect(result.likelihood).toBe('high')
    expect(result.sameDocumentType).toBe(true)
    expect(result.sameStation).toBe(true)
    expect(result.sameAuthor).toBe(true)
    expect(result.withinShortWindow).toBe(true)
    expect(result.formattedTimeDiff).toBe('4 minutos')
    expect(result.reasons).toContain('Mesmo tipo de documento')
    expect(result.reasons).toContain('Mesmo posto de atendimento')
  })

  it('classifies demands months apart with different document type and station as low likelihood', () => {
    const current: IirgdDemand = {
      id: 'd1',
      citizen_id: 'c1',
      station_code: '1062-9',
      document_type_id: 'doc-1',
      created_by: 'user-1',
      created_at: '2026-12-30T10:00:00Z',
      status: 'new',
    }
    const oldLegitimate: IirgdDemand = {
      id: 'd2',
      citizen_id: 'c1',
      station_code: '1342-5',
      document_type_id: 'doc-2',
      created_by: 'user-2',
      created_at: '2026-06-01T10:00:00Z',
      status: 'issued',
    }

    const result = compareIirgdDemands(current, oldLegitimate)
    expect(result.likelihood).toBe('low')
    expect(result.sameDocumentType).toBe(false)
    expect(result.sameStation).toBe(false)
    expect(result.sameAuthor).toBe(false)
    expect(result.withinShortWindow).toBe(false)
  })

  it('sorts potential duplicates by likelihood and then proximity', () => {
    const current: IirgdDemand = {
      id: 'd-curr',
      citizen_id: 'c1',
      station_code: '1062-9',
      document_type_id: 'doc-1',
      created_by: 'user-1',
      created_at: '2026-12-30T10:00:00Z',
    }
    const history: IirgdDemand[] = [
      current,
      {
        id: 'd-old',
        citizen_id: 'c1',
        station_code: '1342-5',
        document_type_id: 'doc-2',
        created_by: 'user-2',
        created_at: '2026-01-10T10:00:00Z',
      },
      {
        id: 'd-dup',
        citizen_id: 'c1',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        created_by: 'user-1',
        created_at: '2026-12-30T10:02:00Z',
      },
    ]

    const results = findPotentialDuplicateDemands(current, history)
    expect(results.map((r) => r.otherDemand.id)).toEqual(['d-dup', 'd-old'])
    expect(results[0]?.likelihood).toBe('high')
    expect(results[1]?.likelihood).toBe('low')
  })

  it('detects high-likelihood duplicate groups for active or recent demands and ignores dismissed or old concluded pairs', () => {
    const now = new Date('2026-12-30T12:00:00Z')
    const demands: IirgdDemand[] = [
      // Active duplicate pair (should trigger)
      {
        id: 'a1',
        citizen_id: 'cit-active',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        status: 'new',
        created_at: '2026-12-30T10:00:00Z',
        iirgd_citizens: { name: 'SIMONE REGINA FONTES SALES' },
      },
      {
        id: 'a2',
        citizen_id: 'cit-active',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        status: 'new',
        created_at: '2026-12-30T10:05:00Z',
        iirgd_citizens: { name: 'SIMONE REGINA FONTES SALES' },
      },
      // Recent issued duplicate pair (within 7 days — should trigger)
      {
        id: 'r1',
        citizen_id: 'cit-recent-issued',
        station_code: '1062-9',
        document_type_id: 'doc-ant',
        status: 'issued',
        created_at: '2026-12-28T10:00:00Z',
        iirgd_citizens: { name: 'JOAO RECENTE' },
      },
      {
        id: 'r2',
        citizen_id: 'cit-recent-issued',
        station_code: '1062-9',
        document_type_id: 'doc-ant',
        status: 'issued',
        created_at: '2026-12-28T10:02:00Z',
        iirgd_citizens: { name: 'JOAO RECENTE' },
      },
      // Dismissed pair (both have duplicate_reviewed_at — should be ignored)
      {
        id: 'x1',
        citizen_id: 'cit-dismissed',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        status: 'new',
        duplicate_reviewed_at: '2026-12-30T11:00:00Z',
        created_at: '2026-12-30T09:00:00Z',
      },
      {
        id: 'x2',
        citizen_id: 'cit-dismissed',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        status: 'new',
        duplicate_reviewed_at: '2026-12-30T11:00:00Z',
        created_at: '2026-12-30T09:03:00Z',
      },
      // Old concluded pair (> 7 days — should be ignored)
      {
        id: 'o1',
        citizen_id: 'cit-old',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        status: 'issued',
        created_at: '2026-11-01T10:00:00Z',
      },
      {
        id: 'o2',
        citizen_id: 'cit-old',
        station_code: '1062-9',
        document_type_id: 'doc-1',
        status: 'issued',
        created_at: '2026-11-01T10:04:00Z',
      },
    ]

    const groups = detectDuplicateIirgdDemandGroups(demands, { recentDays: 7, now })
    expect(groups).toHaveLength(2)
    expect(groups.map((g) => g.citizenId)).toEqual(['cit-active', 'cit-recent-issued'])
  })
})
