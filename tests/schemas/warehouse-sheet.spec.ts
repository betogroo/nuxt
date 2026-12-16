import { describe, it, expect } from 'vitest'
import { warehouseSheetEditSchema, warehouseSheetFormSchema } from '~/schemas/forms/warehouse-sheet'

describe('warehouseSheetFormSchema', () => {
  it('accepts valid warehouse sheet payload with one or more expense natures', () => {
    const result = warehouseSheetFormSchema.safeParse({
      title: 'Levantamento Material de Consumo 2027',
      reference_year: 2026,
      expense_nature_ids: ['339030', '449052'],
      description: 'Preencher considerando estoque atual.',
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.reference_year).toBe(2026)
      expect(result.data.expense_nature_ids).toEqual(['339030', '449052'])
    }
  })

  it('rejects empty expense_nature_ids, short title, or invalid reference_year', () => {
    const missingNatures = warehouseSheetFormSchema.safeParse({
      title: 'Planilha Válida',
      reference_year: 2026,
      expense_nature_ids: [],
    })
    expect(missingNatures.success).toBe(false)

    const shortTitle = warehouseSheetFormSchema.safeParse({
      title: 'AB',
      reference_year: 2026,
      expense_nature_ids: ['339030'],
    })
    expect(shortTitle.success).toBe(false)

    const invalidYear = warehouseSheetFormSchema.safeParse({
      title: 'Planilha Válida',
      reference_year: 1800,
      expense_nature_ids: ['339030'],
    })
    expect(invalidYear.success).toBe(false)
  })

  it('validates edit payload with warehouseSheetEditSchema', () => {
    const valid = warehouseSheetEditSchema.safeParse({
      title: '  Novo Nome do Levantamento 2027  ',
      description: 'Observação atualizada',
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data.title).toBe('Novo Nome do Levantamento 2027')
    }

    const emptyTitle = warehouseSheetEditSchema.safeParse({
      title: '  ',
      description: '',
    })
    expect(emptyTitle.success).toBe(false)
  })
})
