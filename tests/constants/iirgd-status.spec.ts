import { describe, it, expect } from 'vitest'
import {
  IIRGD_ACTIVE_STATUSES,
  IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION,
  IIRGD_SLA_IGNORED_STATUSES,
  IIRGD_STATUS_BY_GROUP,
  IIRGD_STATUS_COLORS,
  IIRGD_STATUS_GROUPS,
  IIRGD_STATUS_GROUP_TITLES,
  IIRGD_STATUS_LABELS,
  getAllowedIirgdStatusSelectOptions,
  getIirgdStatusSelectOptions,
  getInitialIirgdDemandStatus,
} from '~/constants/iirgd-status'
import { Constants } from '~/types/database.types'

describe('iirgd-status constants', () => {
  const allDbStatuses = [...Constants.public.Enums.iirgd_demand_status]

  it('maps every database status to a label and color', () => {
    for (const status of allDbStatuses) {
      expect(IIRGD_STATUS_LABELS[status]).toBeTruthy()
      expect(IIRGD_STATUS_COLORS[status]).toBeTruthy()
    }
  })

  it('includes every database status in IIRGD_STATUS_GROUPS exactly once', () => {
    const grouped = IIRGD_STATUS_GROUPS.flatMap((g) => g.options)
    expect(grouped.sort()).toEqual([...allDbStatuses].sort())
  })

  it('derives active and SLA-ignored statuses consistently from groups', () => {
    expect(IIRGD_ACTIVE_STATUSES).toEqual([
      ...IIRGD_STATUS_BY_GROUP['in-progress'],
      ...IIRGD_STATUS_BY_GROUP.consulted,
      ...IIRGD_STATUS_BY_GROUP.released,
    ])
    expect(IIRGD_SLA_IGNORED_STATUSES).toEqual([
      ...IIRGD_STATUS_BY_GROUP.issued,
      ...IIRGD_STATUS_BY_GROUP.errors,
    ])
    expect(IIRGD_STATUS_BY_GROUP.errors).toContain('unknown_error')
  })

  it('defines titles for all status route groups', () => {
    expect(Object.keys(IIRGD_STATUS_GROUP_TITLES).sort()).toEqual(
      Object.keys(IIRGD_STATUS_BY_GROUP).sort(),
    )
  })

  it('builds formatted select options with group labels', () => {
    const options = getIirgdStatusSelectOptions()
    expect(options).toHaveLength(allDbStatuses.length)
    expect(options.find((o) => o.value === 'unknown_error')).toEqual({
      title: 'Erro Desconhecido (Erros e Cancelamentos)',
      value: 'unknown_error',
    })
  })

  it('resolves initial demand status as issued for Antecedentes Numeral and Antecedentes Nominal', () => {
    expect(getInitialIirgdDemandStatus('Antecedentes Numeral')).toBe('issued')
    expect(getInitialIirgdDemandStatus('Antecedentes Nominal')).toBe('issued')
    expect(getInitialIirgdDemandStatus('  antecedentes   numeral ')).toBe('issued')
    expect(getInitialIirgdDemandStatus('ANTECEDENTES NOMINAL')).toBe('issued')
  })

  it('resolves initial demand status as new for other document types or empty values', () => {
    expect(getInitialIirgdDemandStatus('Primeira Via')).toBe('new')
    expect(getInitialIirgdDemandStatus('Segunda Via CIN')).toBe('new')
    expect(getInitialIirgdDemandStatus('Atestado de Antecedentes')).toBe('new')
    expect(getInitialIirgdDemandStatus('')).toBe('new')
    expect(getInitialIirgdDemandStatus(null)).toBe('new')
    expect(getInitialIirgdDemandStatus(undefined)).toBe('new')
  })

  it('defines default observation for other_pending status', () => {
    expect(IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION).toBe('Aguardando Receita Federal')
  })

  it('restricts allowed status options to other_pending (and optional current status) for non-managers', () => {
    expect(getAllowedIirgdStatusSelectOptions(true)).toHaveLength(allDbStatuses.length)

    expect(getAllowedIirgdStatusSelectOptions(false)).toEqual([
      {
        title: 'Outra Pendência (constar) (Pendências)',
        value: 'other_pending',
      },
    ])

    expect(getAllowedIirgdStatusSelectOptions(false, 'new').map((o) => o.value)).toEqual([
      'new',
      'other_pending',
    ])
  })
})
