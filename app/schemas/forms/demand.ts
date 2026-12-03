import { z } from 'zod'

const NUMBER_YEAR_REGEX = /^\d{5}\/\d{4}$/
const RESERVE_NOTE_REGEX = /^\d{4}NR\d{5}$/i

function optionalPatternField(regex: RegExp, message: string, uppercase = false) {
  return z
    .string()
    .trim()
    .transform((val) => {
      if (!val) return ''
      return uppercase ? val.toUpperCase() : val
    })
    .refine((val) => !val || regex.test(val), { message })
    .optional()
    .nullable()
}

export const biddingDocumentsSchemaFields = {
  dfd_number: optionalPatternField(
    NUMBER_YEAR_REGEX,
    'O DFD deve seguir o formato 00000/YYYY (ex: 00012/2026).',
  ),
  reserve_note_number: optionalPatternField(
    RESERVE_NOTE_REGEX,
    'A Nota de Reserva deve seguir o formato YYYYNR00000 (ex: 2026NR00045).',
    true,
  ),
  etp_number: optionalPatternField(
    NUMBER_YEAR_REGEX,
    'O ETP deve seguir o formato 00000/YYYY (ex: 00008/2026).',
  ),
  tr_number: optionalPatternField(
    NUMBER_YEAR_REGEX,
    'O Termo de Referência deve seguir o formato 00000/YYYY (ex: 00015/2026).',
  ),
  risk_matrix_number: optionalPatternField(
    NUMBER_YEAR_REGEX,
    'A Matriz de Risco deve seguir o formato 00000/YYYY (ex: 00003/2026).',
  ),
}

export const demandBiddingDocumentsSchema = z.object(biddingDocumentsSchemaFields)

export const demandFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'O Nome da Demanda é obrigatório.'),
  type: z.enum(['consumption', 'permanent'], {
    message: 'O Tipo de Demanda é obrigatório.',
  }),
  modality: z
    .enum(['dispensation', 'bidding'], {
      message: 'A Modalidade da Demanda é obrigatória.',
    })
    .default('dispensation'),
  internal_process_number: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4,6}$/, 'O processo interno deve seguir o formato AAAA-XXXX (ex: 2026-0001).')
    .optional()
    .nullable()
    .or(z.literal('')),
  process_number: z.string().trim().nullable().optional(),
  id_pca: z.string().trim().nullable().optional(),
  contract_number: z.string().trim().nullable().optional(),
  siafem_number: z.string().trim().nullable().optional(),
  work_program: z.string().trim().nullable().optional().or(z.literal('')),
  ptres: z.string().trim().nullable().optional().or(z.literal('')),
  ...biddingDocumentsSchemaFields,
  is_historical: z.boolean().default(false),
  status: z
    .enum(['planning', 'quotation', 'bidding_notice', 'dispute', 'homologation', 'completed'])
    .optional(),
  dispute_date: z.string().trim().nullable().optional(),
  bidding_notice_number: z.string().trim().nullable().optional(),
  dispute_number: z.string().trim().nullable().optional(),
})

export const demandResponsibleSchema = z.object({
  user_id: z.string().min(1, 'Selecione um responsável.'),
})

export const demandRevertSchema = z.object({
  status: z.string().min(1, 'O status de destino é obrigatório.'),
  observation: z.string().trim().min(1, 'A justificativa é obrigatória.'),
})

export type DemandFormInput = z.infer<typeof demandFormSchema>
export type DemandBiddingDocumentsInput = z.infer<typeof demandBiddingDocumentsSchema>
export type DemandResponsibleInput = z.infer<typeof demandResponsibleSchema>
export type DemandRevertInput = z.infer<typeof demandRevertSchema>
