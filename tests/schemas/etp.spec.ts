import { describe, it, expect } from 'vitest'
import { etpCreateSchema, etpUpdateSchema } from '~/schemas/forms/etp'

describe('etpCreateSchema', () => {
  const validPayload = {
    demand_id: '550e8400-e29b-41d4-a716-446655440001',
    etp_number: '00008/2026',
    issue_date: '2026-12-04',
    justification: 'Aquisição necessária para reposição de estoque.',
    observation: 'Observação inicial.',
  }

  it('accepts a valid ETP creation payload', () => {
    const result = etpCreateSchema.safeParse(validPayload)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.etp_number).toBe('00008/2026')
    }
  })

  it('rejects invalid etp_number format', () => {
    const result = etpCreateSchema.safeParse({
      ...validPayload,
      etp_number: '8/2026',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('etp_number'))).toBe(true)
    }
  })
})

describe('etpUpdateSchema', () => {
  it('validates update payload and converts blank optional fields to null', () => {
    const result = etpUpdateSchema.safeParse({
      etp_number: ' 00015/2026 ',
      issue_date: '2026-12-04',
      justification: '   ',
      observation: '',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.etp_number).toBe('00015/2026')
      expect(result.data.justification).toBeNull()
      expect(result.data.observation).toBeNull()
    }
  })
})
