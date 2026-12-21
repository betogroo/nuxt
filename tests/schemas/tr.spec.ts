import { describe, it, expect } from 'vitest'
import { trCreateSchema, trUpdateSchema } from '~/schemas/forms/tr'

describe('trCreateSchema', () => {
  const validPayload = {
    demand_id: '550e8400-e29b-41d4-a716-446655440001',
    tr_number: '00015/2026',
    issue_date: '2026-12-08',
    observation: 'Observação inicial.',
  }

  it('accepts a valid TR creation payload', () => {
    const result = trCreateSchema.safeParse(validPayload)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.tr_number).toBe('00015/2026')
    }
  })

  it('rejects invalid tr_number format', () => {
    const result = trCreateSchema.safeParse({
      ...validPayload,
      tr_number: '15/2026',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('tr_number'))).toBe(true)
    }
  })
})

describe('trUpdateSchema', () => {
  it('validates update payload and converts blank observation to null', () => {
    const result = trUpdateSchema.safeParse({
      tr_number: ' 00022/2026 ',
      issue_date: '2026-12-08',
      observation: '   ',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.tr_number).toBe('00022/2026')
      expect(result.data.observation).toBeNull()
    }
  })
})
