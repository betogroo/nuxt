import { describe, it, expect } from 'vitest'
import { demandItemStatusChangeFormSchema } from '~/schemas/forms/demand-item-status'

describe('demandItemStatusChangeFormSchema', () => {
  it('should accept valid sequential statuses without error details', () => {
    const validData = {
      status: 'commitment_sent' as const,
      observation: 'Empenho emitido sob número 2026NE00001',
      error_details: '',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(validData)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.status).toBe('commitment_sent')
      expect(result.data.observation).toBe('Empenho emitido sob número 2026NE00001')
    }
  })

  it('should reject invalid status strings', () => {
    const invalidData = {
      status: 'invalid_status_xyz',
      observation: '',
      error_details: '',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(invalidData)
    expect(result.success).toBe(false)
  })

  it('should accept error status when error_details is filled', () => {
    const validErrorData = {
      status: 'error' as const,
      observation: 'Tentativa de contato realizada',
      error_details: 'Fornecedor alegou falta de insumo para entrega na data combinada.',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(validErrorData)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.status).toBe('error')
      expect(result.data.error_details).toBe(
        'Fornecedor alegou falta de insumo para entrega na data combinada.',
      )
    }
  })

  it('should fail when status is error and error_details is missing or empty', () => {
    const invalidErrorData = {
      status: 'error' as const,
      observation: '',
      error_details: '   ',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(invalidErrorData)
    expect(result.success).toBe(false)
    if (!result.success) {
      const errorMsg = result.error.issues[0]?.message
      expect(errorMsg).toBe('A especificação do erro é obrigatória quando o status for "Erro".')
    }
  })

  it('should accept commitment_issued when commitment_number is provided in SIAFEM format 2026NE00000', () => {
    const validCommitmentData = {
      status: 'commitment_issued' as const,
      commitment_number: '2026NE00247',
      observation: 'Empenho emitido no SIAFEM',
      error_details: '',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(validCommitmentData)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.status).toBe('commitment_issued')
      expect(result.data.commitment_number).toBe('2026NE00247')
    }
  })

  it('should fail when status is commitment_issued and commitment_number is missing or empty', () => {
    const invalidData = {
      status: 'commitment_issued' as const,
      commitment_number: '   ',
      observation: '',
      error_details: '',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(invalidData)
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('commitment_number'))
      expect(issue?.message).toBe(
        'O número do empenho é obrigatório quando o status for "Empenho Emitido".',
      )
    }
  })

  it('should fail when commitment_number does not match SIAFEM pattern 2026NE00000', () => {
    const invalidData = {
      status: 'commitment_issued' as const,
      commitment_number: '2026-NE-00247',
      observation: '',
      error_details: '',
    }

    const result = demandItemStatusChangeFormSchema.safeParse(invalidData)
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('commitment_number'))
      expect(issue?.message).toBe('O número do empenho deve seguir o padrão SIAFEM: 2026NE00000.')
    }
  })

  it('should accept a valid commitment_issue_date and reject invalid dates when commitment_issued', () => {
    const valid = demandItemStatusChangeFormSchema.safeParse({
      status: 'commitment_issued',
      commitment_number: '2026NE00247',
      commitment_issue_date: '2026-03-15',
    })
    expect(valid.success).toBe(true)

    const invalid = demandItemStatusChangeFormSchema.safeParse({
      status: 'commitment_issued',
      commitment_number: '2026NE00247',
      commitment_issue_date: '15/03/2026',
    })
    expect(invalid.success).toBe(false)
    if (!invalid.success) {
      const issue = invalid.error.issues.find((i) => i.path.includes('commitment_issue_date'))
      expect(issue?.message).toBe('Informe uma data de emissão válida para a Nota de Empenho.')
    }
  })
})
