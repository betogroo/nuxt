import { z } from 'zod'

export const COMMITMENT_NUMBER_REGEX = /^\d{4}NE\d{5}$/i
export const LIQUIDATION_NUMBER_REGEX = /^\d{4}NL\d{5}$/i
export const DISBURSEMENT_PROGRAM_REGEX = /^\d{4}PD\d{5}$/i
export const BANK_ORDER_REGEX = /^\d{4}OB[A-Z0-9]\d{4}$/i
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const MIN_LIQUIDATIONS_FOR_PD = 2

export const normalizeSiafemNumber = (value: string): string => value.trim().toUpperCase()

export const isValidIsoDate = (value: string): boolean => {
  const trimmed = value.trim()
  if (!ISO_DATE_REGEX.test(trimmed)) return false
  const [yearStr, monthStr, dayStr] = trimmed.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export const isValidCommitmentNumber = (value: string): boolean =>
  COMMITMENT_NUMBER_REGEX.test(value.trim())

export const isValidLiquidationNumber = (value: string): boolean =>
  LIQUIDATION_NUMBER_REGEX.test(value.trim())

export const isValidDisbursementProgramNumber = (value: string): boolean =>
  DISBURSEMENT_PROGRAM_REGEX.test(value.trim())

export const isValidBankOrderNumber = (value: string): boolean =>
  BANK_ORDER_REGEX.test(value.trim())

export const parseRetentionAmount = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val * 100) / 100 : null
  }
  if (typeof val === 'string') {
    const trimmed = val.trim()
    if (!trimmed) return null
    const normalized =
      trimmed.includes(',') && trimmed.includes('.')
        ? trimmed.replace(/\./g, '').replace(',', '.')
        : trimmed.replace(',', '.')
    const num = Number(normalized)
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : null
  }
  return null
}

export const commitmentNumberSchema = z
  .string({ error: 'Informe o número da Nota de Empenho.' })
  .trim()
  .transform((val) => val.toUpperCase())
  .refine((val) => COMMITMENT_NUMBER_REGEX.test(val), {
    message: 'Formato inválido. Utilize o padrão SIAFEM: 2026NE00000.',
  })

export const commitmentLogisticsStatuses = [
  'commitment_issued',
  'commitment_sent',
  'commitment_confirmed',
  'shipped',
  'delivered',
  'bank_order_issued',
  'commitment_published',
  'completed',
  'error',
] as const

export const commitmentLogisticsStatusFormSchema = z
  .object({
    status: z.enum(commitmentLogisticsStatuses, {
      error: 'Selecione uma etapa logística válida.',
    }),
    observation: z.string().optional().default(''),
    error_details: z.string().optional().default(''),
  })
  .refine(
    (data) => {
      if (data.status === 'error') {
        return Boolean(data.error_details && data.error_details.trim().length > 0)
      }
      return true
    },
    {
      message: 'A especificação do problema é obrigatória quando o status for "Erro".',
      path: ['error_details'],
    },
  )

export const liquidationNoteFormSchema = z
  .object({
    liquidation_number: z
      .string({ error: 'Informe o número da Nota de Liquidação.' })
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => LIQUIDATION_NUMBER_REGEX.test(val), {
        message: 'Formato inválido. Utilize o padrão SIAFEM: 2026NL00000.',
      }),
    issue_date: z
      .string({ error: 'Informe a data de emissão.' })
      .trim()
      .min(1, 'A data de emissão é obrigatória.'),
    observation: z.string().optional().default(''),
    is_ir_retention: z.boolean().optional().default(false),
    ir_retention_amount: z
      .union([z.number(), z.string(), z.null(), z.undefined()])
      .optional()
      .transform((val) => parseRetentionAmount(val)),
  })
  .superRefine((data, ctx) => {
    if (data.is_ir_retention) {
      if (data.ir_retention_amount === null || data.ir_retention_amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Informe o valor da retenção de Imposto de Renda (maior que zero).',
          path: ['ir_retention_amount'],
        })
      }
    }
  })

export const disbursementProgramFormSchema = z
  .object({
    disbursement_program_number: z
      .string({ error: 'Informe o número do Programa de Desembolso.' })
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => DISBURSEMENT_PROGRAM_REGEX.test(val), {
        message: 'Formato inválido. Utilize o padrão SIAFEM: 2026PD00000.',
      }),
    disbursement_program_issued_at: z
      .string({ error: 'Informe a data de emissão.' })
      .trim()
      .min(1, 'A data de emissão é obrigatória.'),
    disbursement_program_paid_at: z.string().optional().default(''),
    bank_order_number: z
      .string()
      .optional()
      .default('')
      .transform((val) => val.trim().toUpperCase()),
    disbursement_program_observation: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const hasPaidDate = data.disbursement_program_paid_at.trim().length > 0
    const hasObNumber = data.bank_order_number.trim().length > 0

    if (hasPaidDate && !hasObNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe o número da Ordem Bancária (OB) ao registrar a data de pagamento.',
        path: ['bank_order_number'],
      })
    }

    if (hasObNumber && !BANK_ORDER_REGEX.test(data.bank_order_number)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Formato inválido para a OB. Utilize o padrão SIAFEM: 2026OB00000 ou 2026OBC0000.',
        path: ['bank_order_number'],
      })
    }

    if (hasObNumber && !hasPaidDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe a data de pagamento da PD para registrar a Ordem Bancária (OB).',
        path: ['disbursement_program_paid_at'],
      })
    }
  })

export const bankOrderFormSchema = z.object({
  bank_order_number: z
    .string({ error: 'Informe o número da Ordem Bancária.' })
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => BANK_ORDER_REGEX.test(val), {
      message: 'Formato inválido. Utilize o padrão SIAFEM: 2026OB00000 ou 2026OBC0000.',
    }),
  bank_order_issued_at: z
    .string({ error: 'Informe a data de emissão.' })
    .trim()
    .min(1, 'A data de emissão é obrigatória.'),
  bank_order_paid_at: z.string().optional().default(''),
  bank_order_observation: z.string().optional().default(''),
})

export type CommitmentLogisticsStatusFormInput = z.input<typeof commitmentLogisticsStatusFormSchema>
export type CommitmentLogisticsStatusFormValues = z.output<
  typeof commitmentLogisticsStatusFormSchema
>

export type LiquidationNoteFormInput = z.input<typeof liquidationNoteFormSchema>
export type LiquidationNoteFormValues = z.output<typeof liquidationNoteFormSchema>

export type DisbursementProgramFormInput = z.input<typeof disbursementProgramFormSchema>
export type DisbursementProgramFormValues = z.output<typeof disbursementProgramFormSchema>

export type BankOrderFormInput = z.input<typeof bankOrderFormSchema>
export type BankOrderFormValues = z.output<typeof bankOrderFormSchema>

export const commitmentIssueDateFormSchema = z.object({
  issue_date: z
    .string({ error: 'Informe a data de emissão da Nota de Empenho.' })
    .trim()
    .min(1, 'A data de emissão é obrigatória.')
    .refine((val) => isValidIsoDate(val), {
      message: 'Data de emissão inválida.',
    }),
})

export type CommitmentIssueDateFormInput = z.input<typeof commitmentIssueDateFormSchema>
export type CommitmentIssueDateFormValues = z.output<typeof commitmentIssueDateFormSchema>

export const cancelCommitmentFormSchema = z.object({
  reason: z
    .string({ error: 'Informe a justificativa do cancelamento.' })
    .trim()
    .min(3, 'A justificativa do cancelamento deve ter pelo menos 3 caracteres.'),
  cancellation_commitment_number: z
    .string({ error: 'Informe o número da Nota de Empenho de Cancelamento.' })
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => COMMITMENT_NUMBER_REGEX.test(val), {
      message: 'Formato inválido para a NE de Cancelamento. Utilize o padrão SIAFEM: 2026NE00000.',
    }),
  cancellation_issue_date: z
    .string({ error: 'Informe a data de emissão da NE de cancelamento.' })
    .trim()
    .min(1, 'A data de emissão da NE de cancelamento é obrigatória.'),
  cancellation_observation: z.string().optional().default(''),
})

export type CancelCommitmentFormInput = z.input<typeof cancelCommitmentFormSchema>
export type CancelCommitmentFormValues = z.output<typeof cancelCommitmentFormSchema>
