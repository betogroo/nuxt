import { describe, it, expect } from 'vitest'
import { demandBiddingDocumentsSchema, demandFormSchema } from '../../app/schemas/forms/demand'

describe('demandFormSchema', () => {
  it('validates successfully when siafem_number is omitted (optional initially)', () => {
    const data = {
      name: 'Demanda Teste',
      type: 'consumption' as const,
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('validates successfully when siafem_number is null or empty', () => {
    const data = {
      name: 'Demanda Teste',
      type: 'permanent' as const,
      siafem_number: null,
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('validates and trims siafem_number when provided', () => {
    const data = {
      name: 'Demanda com SIAFEM',
      type: 'consumption' as const,
      siafem_number: '  2026NE000123  ',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.siafem_number).toBe('2026NE000123')
    }
  })

  it('fails validation when required fields are missing', () => {
    const data = {
      name: '',
      type: 'consumption' as const,
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('validates successfully with valid internal_process_number format (AAAA-XXXX)', () => {
    const data = {
      name: 'Demanda Teste',
      type: 'consumption' as const,
      internal_process_number: '2026-0042',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.internal_process_number).toBe('2026-0042')
    }
  })

  it('fails validation when internal_process_number format is invalid', () => {
    const data = {
      name: 'Demanda Teste',
      type: 'consumption' as const,
      internal_process_number: '2026/001',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('internal_process_number'))
      expect(issue?.message).toContain('AAAA-XXXX')
    }
  })

  it('validates and trims optional work_program and ptres when provided', () => {
    const data = {
      name: 'Demanda Orçamentária',
      type: 'consumption' as const,
      work_program: '  06181180149890000  ',
      ptres: '  180205  ',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.work_program).toBe('06181180149890000')
      expect(result.data.ptres).toBe('180205')
    }
  })

  it('allows null or empty work_program and ptres', () => {
    const data = {
      name: 'Demanda Padrão',
      type: 'permanent' as const,
      work_program: null,
      ptres: '',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('validates bidding document fields with expected formats and normalizes reserve_note_number', () => {
    const data = {
      name: 'Demanda Licitação',
      type: 'consumption' as const,
      modality: 'bidding' as const,
      dfd_number: '00012/2026',
      reserve_note_number: '2026nr00045',
      etp_number: '00008/2026',
      tr_number: '00015/2026',
      risk_matrix_number: '00003/2026',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.dfd_number).toBe('00012/2026')
      expect(result.data.reserve_note_number).toBe('2026NR00045')
      expect(result.data.etp_number).toBe('00008/2026')
      expect(result.data.tr_number).toBe('00015/2026')
      expect(result.data.risk_matrix_number).toBe('00003/2026')
    }
  })

  it('allows empty string for optional bidding document fields', () => {
    const data = {
      name: 'Demanda Licitação Sem Documentos',
      type: 'consumption' as const,
      modality: 'bidding' as const,
      dfd_number: '',
      reserve_note_number: '',
      etp_number: '',
      tr_number: '',
      risk_matrix_number: '',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('rejects invalid formats for DFD, Nota de Reserva, ETP, TR, and Matriz de Risco', () => {
    const data = {
      name: 'Demanda Licitação Inválida',
      type: 'consumption' as const,
      modality: 'bidding' as const,
      dfd_number: '12/2026',
      reserve_note_number: '2026NE00045',
      etp_number: '00008/26',
      tr_number: 'ABCDE/2026',
      risk_matrix_number: '00003-2026',
    }
    const result = demandFormSchema.safeParse(data)
    expect(result.success).toBe(false)
    if (!result.success) {
      const paths = result.error.issues.flatMap((i) => i.path)
      expect(paths).toContain('dfd_number')
      expect(paths).toContain('reserve_note_number')
      expect(paths).toContain('etp_number')
      expect(paths).toContain('tr_number')
      expect(paths).toContain('risk_matrix_number')
    }
  })
})

describe('demandBiddingDocumentsSchema', () => {
  it('validates and normalizes bidding documents independently for completed demands', () => {
    const result = demandBiddingDocumentsSchema.safeParse({
      dfd_number: '00001/2026',
      reserve_note_number: '2026nr00010',
      etp_number: '00002/2026',
      tr_number: '00003/2026',
      risk_matrix_number: '00004/2026',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.reserve_note_number).toBe('2026NR00010')
    }
  })

  it('rejects malformed bidding document values', () => {
    const result = demandBiddingDocumentsSchema.safeParse({
      dfd_number: '99/2026',
      reserve_note_number: 'INVALID',
    })
    expect(result.success).toBe(false)
  })
})
