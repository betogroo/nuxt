import { z } from 'zod'

export const warehouseSheetFormSchema = z.object({
  title: z
    .string({ required_error: 'Informe o título da planilha.' })
    .trim()
    .min(3, 'O título deve ter pelo menos 3 caracteres.')
    .max(160, 'O título deve ter no máximo 160 caracteres.'),
  reference_year: z.coerce
    .number({ invalid_type_error: 'Informe um ano válido.' })
    .int('O ano base deve ser um número inteiro.')
    .min(1990, 'Ano base deve ser maior ou igual a 1990.')
    .max(2100, 'Ano base deve ser menor ou igual a 2100.'),
  expense_nature_ids: z
    .array(z.string().min(1))
    .min(1, 'Selecione pelo menos uma natureza de despesa.'),
  description: z.string().max(500, 'A observação deve ter no máximo 500 caracteres.').optional(),
})

export type WarehouseSheetFormValues = z.infer<typeof warehouseSheetFormSchema>

export const warehouseSheetEditSchema = warehouseSheetFormSchema.pick({
  title: true,
  description: true,
})

export type WarehouseSheetEditValues = z.infer<typeof warehouseSheetEditSchema>
