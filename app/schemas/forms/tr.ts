import { z } from 'zod'

export const TR_NUMBER_REGEX = /^\d{5}\/\d{4}$/
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const trNumberField = z
  .string()
  .trim()
  .min(1, 'O número do Termo de Referência é obrigatório.')
  .regex(TR_NUMBER_REGEX, 'O TR deve seguir o formato 00000/YYYY (ex: 00015/2026).')

export const trIssueDateField = z
  .string()
  .trim()
  .min(1, 'A data do TR é obrigatória.')
  .regex(ISO_DATE_REGEX, 'A data deve estar no formato AAAA-MM-DD.')

export const trCreateSchema = z.object({
  demand_id: z.string().uuid('Selecione uma demanda válida.'),
  tr_number: trNumberField,
  issue_date: trIssueDateField,
  observation: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
})

export const trUpdateSchema = z.object({
  tr_number: trNumberField,
  issue_date: trIssueDateField,
  observation: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
})

export const trSectionsDataSchema = z.object({
  validity_end_date: z.string().trim().default(''),
  pca_publication_date: z.string().trim().default(''),
  pca_item_id: z.string().trim().default(''),
  pca_class_group: z.string().trim().default(''),
  future_contract_identifier: z.string().trim().default(''),
  funding_source: z.string().trim().default('150010001'),
  internal_plan: z.string().trim().default(''),
  responsible_server_name: z.string().trim().default(''),
  responsible_server_role: z.string().trim().default(''),
  competent_authority_name: z.string().trim().default(''),
  overrides: z.record(z.string(), z.string()).default({}),
})

export type TrCreateInput = z.infer<typeof trCreateSchema>
export type TrUpdateInput = z.infer<typeof trUpdateSchema>
export type TrSectionsData = z.infer<typeof trSectionsDataSchema>
export type TrDocumentStatus = 'draft' | 'completed'
