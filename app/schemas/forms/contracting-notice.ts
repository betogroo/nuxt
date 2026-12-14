import { z } from 'zod'
import { ME_EPP_PREFERENCE_OPTIONS } from '~/constants/contracting-notice-sections'

export const CONTRACTING_NOTICE_NUMBER_REGEX = /^\d{5}\/\d{4}$/
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const contractingNoticeNumberField = z
  .string()
  .trim()
  .min(1, 'O número do Aviso de Contratação é obrigatório.')
  .regex(
    CONTRACTING_NOTICE_NUMBER_REGEX,
    'O Aviso de Contratação deve seguir o formato 00000/YYYY (ex: 90015/2026).',
  )

export const contractingNoticeIssueDateField = z
  .string()
  .trim()
  .min(1, 'A data de emissão do Aviso é obrigatória.')
  .regex(ISO_DATE_REGEX, 'A data deve estar no formato AAAA-MM-DD.')

export const contractingNoticeCreateSchema = z.object({
  demand_id: z.string().uuid('Selecione uma demanda válida.'),
  notice_number: contractingNoticeNumberField,
  issue_date: contractingNoticeIssueDateField,
  observation: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
})

export const contractingNoticeUpdateSchema = z.object({
  notice_number: contractingNoticeNumberField,
  issue_date: contractingNoticeIssueDateField,
  observation: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => v || null),
})

export const contractingNoticeSectionsDataSchema = z.object({
  session_date: z.string().trim().default(''),
  bidding_start_time: z.string().trim().default('08h00'),
  bidding_end_time: z.string().trim().default('14h00'),
  me_epp_preference: z.string().trim().default(ME_EPP_PREFERENCE_OPTIONS[0].value),
  open_competition_items: z.string().trim().default(''),
  min_bid_interval: z.string().trim().default('R$ 0,01'),
  include_sample_clause: z.boolean().default(false),
  qualification_deadline_hours: z.string().trim().default('2'),
  commitment_withdrawal_days: z.string().trim().default('5'),
  late_fine_percent: z.string().trim().default('0,5%'),
  late_fine_max_days: z.string().trim().default('30'),
  compensatory_fine_percent: z.string().trim().default('10%'),
  contracting_email: z.string().trim().default(''),
  competent_authority_name: z.string().trim().default(''),
  overrides: z.record(z.string(), z.string()).default({}),
})

export type ContractingNoticeCreateInput = z.infer<typeof contractingNoticeCreateSchema>
export type ContractingNoticeUpdateInput = z.infer<typeof contractingNoticeUpdateSchema>
export type ContractingNoticeSectionsData = z.infer<typeof contractingNoticeSectionsDataSchema>
export type ContractingNoticeDocumentStatus = 'draft' | 'completed'
