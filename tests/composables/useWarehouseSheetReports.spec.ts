import { describe, it, expect } from 'vitest'
import {
  buildWarehouseSheetCsv,
  buildWarehouseSheetPrintHtml,
} from '~/composables/useWarehouseSheetReports'
import type { WarehouseSheetDetail } from '~/composables/useWarehouseSheets'

const sampleSheet: WarehouseSheetDetail = {
  id: 'sheet-1',
  title: 'Levantamento <Consumo> 2027',
  description: 'Preencher com base no estoque atual.',
  reference_year: 2026,
  target_year: 2027,
  expense_nature_ids: ['339030'],
  created_by: 'user-1',
  created_at: '2026-12-16T09:00:00Z',
  updated_at: '2026-12-16T09:00:00Z',
  items: [
    {
      id: 'item-1',
      sheet_id: 'sheet-1',
      product_id: 'prod-1',
      unit_id: 'unit-1',
      previous_year_quantity: 120,
      requested_quantity: null,
      notes: null,
      sort_order: 1,
      transferred_demand_id: null,
      transferred_at: null,
      transferred_by: null,
      created_at: '2026-12-16T09:00:00Z',
      updated_at: '2026-12-16T09:00:00Z',
      product: {
        id: 'prod-1',
        name: 'Papel A4 75g',
        cat_mat: 461828,
        cat_bec: 2903881,
        expense_nature_id: '339030',
        expense_natures: { id: '339030', name: 'Material de Consumo' },
      },
      unit: { id: 'unit-1', name: 'Resma' },
      transferred_demand: null,
    },
    {
      id: 'item-2',
      sheet_id: 'sheet-1',
      product_id: 'prod-2',
      unit_id: 'unit-2',
      previous_year_quantity: 50,
      requested_quantity: 75,
      notes: 'Prioridade',
      sort_order: 2,
      transferred_demand_id: 'dem-1',
      transferred_at: '2026-12-16T10:00:00Z',
      transferred_by: 'user-1',
      created_at: '2026-12-16T09:00:00Z',
      updated_at: '2026-12-16T10:00:00Z',
      product: {
        id: 'prod-2',
        name: 'Caneta Azul',
        cat_mat: 111222,
        cat_bec: null,
        expense_nature_id: '339030',
        expense_natures: { id: '339030', name: 'Material de Consumo' },
      },
      unit: { id: 'unit-2', name: 'Caixa' },
      transferred_demand: {
        id: 'dem-1',
        name: 'Compra Escritório 2027',
        internal_process_number: '2027-0001',
        status: 'planning',
      },
    },
  ],
}

describe('useWarehouseSheetReports', () => {
  it('generates escaped printable HTML with reference/target years, blank fill box, and signature', () => {
    const html = buildWarehouseSheetPrintHtml(sampleSheet, {
      expenseNatureLabels: ['339030 - Material de Consumo'],
      generatedAt: '16/12/2026 09:00',
    })

    expect(html).toContain('Levantamento &lt;Consumo&gt; 2027')
    expect(html).toContain('Comprado em 2026')
    expect(html).toContain('Qtd. a Comprar (2027)')
    expect(html).toContain('339030 - Material de Consumo')
    expect(html).toContain('Papel A4 75g')
    expect(html).toContain('blank-fill-box')
    expect(html).toContain('75')
    expect(html).toContain('Responsável pelo Almoxarifado')
  })

  it('generates RFC 4180 CSV with UTF-8 BOM and read-only status for transferred items', () => {
    const csv = buildWarehouseSheetCsv(sampleSheet)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('Comprado em 2026')
    expect(csv).toContain('Qtd. a Comprar (2027)')
    expect(csv).toContain('Papel A4 75g')
    expect(csv).toContain('Transportado (Somente Leitura)')
    expect(csv).toContain('Compra Escritório 2027')
  })
})
