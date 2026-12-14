import { describe, it, expect } from 'vitest'
import {
  CONTRACTING_NOTICE_NUMBER_REGEX,
  contractingNoticeCreateSchema,
  contractingNoticeSectionsDataSchema,
  contractingNoticeUpdateSchema,
} from '~/schemas/forms/contracting-notice'

describe('contracting-notice schemas', () => {
  it('validates 5-digit contracting notice number format (00000/YYYY)', () => {
    expect(CONTRACTING_NOTICE_NUMBER_REGEX.test('90015/2026')).toBe(true)
    expect(CONTRACTING_NOTICE_NUMBER_REGEX.test('00001/2026')).toBe(true)
    expect(CONTRACTING_NOTICE_NUMBER_REGEX.test('0015/2026')).toBe(false)
    expect(CONTRACTING_NOTICE_NUMBER_REGEX.test('90015-2026')).toBe(false)
    expect(CONTRACTING_NOTICE_NUMBER_REGEX.test('')).toBe(false)
  })

  it('validates contractingNoticeCreateSchema', () => {
    const valid = contractingNoticeCreateSchema.safeParse({
      demand_id: '550e8400-e29b-41d4-a716-446655440001',
      notice_number: '90015/2026',
      issue_date: '2026-12-14',
      observation: '  Observação teste  ',
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data.observation).toBe('Observação teste')
    }

    const invalid = contractingNoticeCreateSchema.safeParse({
      demand_id: 'not-a-uuid',
      notice_number: '15/2026',
      issue_date: '14/12/2026',
    })
    expect(invalid.success).toBe(false)
  })

  it('validates contractingNoticeUpdateSchema', () => {
    const res = contractingNoticeUpdateSchema.safeParse({
      notice_number: '00022/2026',
      issue_date: '2026-12-14',
      observation: '',
    })
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.observation).toBeNull()
    }
  })

  it('applies safe defaults in contractingNoticeSectionsDataSchema', () => {
    const parsed = contractingNoticeSectionsDataSchema.parse({})
    expect(parsed.bidding_start_time).toBe('08h00')
    expect(parsed.bidding_end_time).toBe('14h00')
    expect(parsed.min_bid_interval).toBe('R$ 0,01')
    expect(parsed.include_sample_clause).toBe(false)
    expect(parsed.qualification_deadline_hours).toBe('2')
    expect(parsed.commitment_withdrawal_days).toBe('5')
    expect(parsed.late_fine_percent).toBe('0,5%')
    expect(parsed.late_fine_max_days).toBe('30')
    expect(parsed.compensatory_fine_percent).toBe('10%')
    expect(parsed.overrides).toEqual({})
  })
})
