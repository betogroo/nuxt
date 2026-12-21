import { z } from 'zod'

export const ETP_NUMBER_REGEX = /^\d{5}\/\d{4}$/
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const etpNumberField = z
  .string()
  .trim()
  .min(1, 'O número do ETP é obrigatório.')
  .regex(ETP_NUMBER_REGEX, 'O ETP deve seguir o formato 00000/YYYY (ex: 00008/2026).')

export const etpIssueDateField = z
  .string()
  .trim()
  .min(1, 'A data do ETP é obrigatória.')
  .regex(ISO_DATE_REGEX, 'A data deve estar no formato AAAA-MM-DD.')

export const etpCreateSchema = z.object({
  demand_id: z.string().uuid('Selecione uma demanda válida.'),
  etp_number: etpNumberField,
  issue_date: etpIssueDateField,
  justification: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
  observation: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
})

export const etpUpdateSchema = z.object({
  etp_number: etpNumberField,
  issue_date: etpIssueDateField,
  justification: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
  observation: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
})

export const etpSectionsDataSchema = z.object({
  information_number: z.string().trim().default(''),
  pca_publication_date: z.string().trim().default(''),
  responsibles_text: z.string().trim().default(''),
  overrides: z.record(z.string(), z.string()).default({}),
})

export type EtpCreateInput = z.infer<typeof etpCreateSchema>
export type EtpUpdateInput = z.infer<typeof etpUpdateSchema>
export type EtpSectionsData = z.infer<typeof etpSectionsDataSchema>
export type EtpDocumentStatus = 'draft' | 'completed'
