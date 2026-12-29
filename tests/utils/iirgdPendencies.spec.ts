import { describe, it, expect } from 'vitest'
import {
  buildPendencySummary,
  filterPendencyDemands,
  formatOpenDaysLabel,
  getDemandOpenDays,
  groupPendenciesByStatus,
  sortPendenciesByUrgency,
  type IirgdDemandWithMeta,
} from '~/utils/iirgdPendencies'

const createDemand = (overrides: Partial<IirgdDemandWithMeta> = {}): IirgdDemandWithMeta => ({
  id: 'dem-1',
  citizen_id: 'cit-1',
  station_code: '001',
  status: 'mailbag',
  priority: 'normal',
  openDays: 2,
  created_at: '2026-12-27T10:00:00.000Z',
  iirgd_citizens: { name: 'JOAO SILVA', rg: '123456789' },
  ...overrides,
})

describe('iirgdPendencies utils', () => {
  describe('getDemandOpenDays', () => {
    it('calculates full elapsed days correctly', () => {
      const now = new Date('2026-12-29T12:00:00.000Z')
      expect(getDemandOpenDays('2026-12-29T08:00:00.000Z', now)).toBe(0)
      expect(getDemandOpenDays('2026-12-28T11:00:00.000Z', now)).toBe(1)
      expect(getDemandOpenDays('2026-12-19T12:00:00.000Z', now)).toBe(10)
    })

    it('returns 0 for missing, invalid, or future dates', () => {
      const now = new Date('2026-12-29T12:00:00.000Z')
      expect(getDemandOpenDays(undefined, now)).toBe(0)
      expect(getDemandOpenDays(null, now)).toBe(0)
      expect(getDemandOpenDays('invalid-date', now)).toBe(0)
      expect(getDemandOpenDays('2026-12-31T12:00:00.000Z', now)).toBe(0)
    })
  })

  describe('formatOpenDaysLabel', () => {
    it('formats singular, plural, and today labels', () => {
      expect(formatOpenDaysLabel(0)).toBe('Hoje')
      expect(formatOpenDaysLabel(-2)).toBe('Hoje')
      expect(formatOpenDaysLabel(1)).toBe('há 1 dia')
      expect(formatOpenDaysLabel(12)).toBe('há 12 dias')
    })
  })

  describe('buildPendencySummary', () => {
    it('aggregates counts and SLA breakdowns by pendency status', () => {
      const list: IirgdDemandWithMeta[] = [
        createDemand({ id: '1', status: 'mailbag', priority: 'delay' }),
        createDemand({ id: '2', status: 'mailbag', priority: 'alert' }),
        createDemand({ id: '3', status: 'cegaf', priority: 'normal' }),
        createDemand({ id: '4', status: 'no_data', priority: 'delay' }),
        createDemand({ id: '5', status: 'other_pending', priority: 'none' }),
        createDemand({ id: '6', status: 'issued', priority: 'normal' }), // ignored
      ]

      const summary = buildPendencySummary(list)

      expect(summary.total).toBe(5)
      expect(summary.delayCount).toBe(2)
      expect(summary.alertCount).toBe(1)
      expect(summary.normalCount).toBe(2)

      expect(summary.byStatus.mailbag.count).toBe(2)
      expect(summary.byStatus.mailbag.delayCount).toBe(1)
      expect(summary.byStatus.mailbag.alertCount).toBe(1)
      expect(summary.byStatus.cegaf.count).toBe(1)
      expect(summary.byStatus.no_data.count).toBe(1)
      expect(summary.byStatus.no_data.delayCount).toBe(1)
      expect(summary.byStatus.other_pending.count).toBe(1)
      expect(summary.items).toHaveLength(4)
    })
  })

  describe('filterPendencyDemands', () => {
    const list: IirgdDemandWithMeta[] = [
      createDemand({ id: '1', status: 'mailbag', priority: 'delay' }),
      createDemand({ id: '2', status: 'mailbag', priority: 'alert' }),
      createDemand({ id: '3', status: 'cegaf', priority: 'normal' }),
      createDemand({ id: '4', status: 'no_data', priority: 'none' }),
    ]

    it('filters by pendency status', () => {
      const res = filterPendencyDemands(list, { status: 'mailbag' })
      expect(res.map((d) => d.id)).toEqual(['1', '2'])
    })

    it('filters by SLA priority', () => {
      expect(filterPendencyDemands(list, { priority: 'delay' }).map((d) => d.id)).toEqual(['1'])
      expect(filterPendencyDemands(list, { priority: 'alert' }).map((d) => d.id)).toEqual(['2'])
      expect(filterPendencyDemands(list, { priority: 'normal' }).map((d) => d.id)).toEqual([
        '3',
        '4',
      ])
    })

    it('combines status and priority filters', () => {
      const res = filterPendencyDemands(list, { status: 'mailbag', priority: 'alert' })
      expect(res.map((d) => d.id)).toEqual(['2'])
    })
  })

  describe('sortPendenciesByUrgency & groupPendenciesByStatus', () => {
    it('sorts delay first, then alert, then normal, and oldest first within same priority', () => {
      const list: IirgdDemandWithMeta[] = [
        createDemand({
          id: 'normal-new',
          priority: 'normal',
          created_at: '2026-12-28T10:00:00.000Z',
        }),
        createDemand({
          id: 'delay-new',
          priority: 'delay',
          created_at: '2026-12-10T10:00:00.000Z',
        }),
        createDemand({
          id: 'delay-old',
          priority: 'delay',
          created_at: '2026-12-01T10:00:00.000Z',
        }),
        createDemand({
          id: 'alert-1',
          priority: 'alert',
          created_at: '2026-12-18T10:00:00.000Z',
        }),
      ]

      const sorted = sortPendenciesByUrgency(list)
      expect(sorted.map((d) => d.id)).toEqual(['delay-old', 'delay-new', 'alert-1', 'normal-new'])
    })

    it('groups demands into the 4 canonical columns or a filtered subset', () => {
      const list: IirgdDemandWithMeta[] = [
        createDemand({ id: '1', status: 'cegaf', priority: 'delay' }),
        createDemand({ id: '2', status: 'mailbag', priority: 'normal' }),
        createDemand({ id: '3', status: 'cegaf', priority: 'alert' }),
      ]

      const allCols = groupPendenciesByStatus(list)
      expect(allCols.map((c) => c.status)).toEqual(['mailbag', 'cegaf', 'no_data', 'other_pending'])
      expect(allCols[0].demands.map((d) => d.id)).toEqual(['2'])
      expect(allCols[1].demands.map((d) => d.id)).toEqual(['1', '3'])
      expect(allCols[1].delayCount).toBe(1)
      expect(allCols[1].alertCount).toBe(1)

      const singleCol = groupPendenciesByStatus(list, ['cegaf'])
      expect(singleCol).toHaveLength(1)
      expect(singleCol[0].status).toBe('cegaf')
    })
  })
})
