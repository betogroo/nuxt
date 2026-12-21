import { describe, it, expect } from 'vitest'
import {
  buildCommitmentPublicationData,
  formatContractNumberWithYear,
  formatExternalProcessNumber,
  generateCommitmentPublicationItemsText,
  generateCommitmentPublicationText,
} from '~/utils/commitmentPublication'
import type { CommitmentItemWithTotals, CommitmentRow } from '~/composables/useCommitments'

describe('commitmentPublication utils', () => {
  describe('formatContractNumberWithYear', () => {
    it('pads numeric contract_number to 5 digits and appends year from dispute_date', () => {
      expect(
        formatContractNumberWithYear({
          contract_number: '63',
          dispute_date: '2026-05-10',
        }),
      ).toBe('00063/2026')
    })

    it('pads left side when contract_number already includes slash and year', () => {
      expect(
        formatContractNumberWithYear({
          contract_number: '12/2025',
        }),
      ).toBe('00012/2025')
    })

    it('keeps 5-digit contract_number intact', () => {
      expect(
        formatContractNumberWithYear({
          contract_number: '90001/2026',
        }),
      ).toBe('90001/2026')
    })

    it('falls back to bidding_notice_number when contract_number is missing', () => {
      expect(
        formatContractNumberWithYear({
          contract_number: null,
          bidding_notice_number: 'Aviso nº 7',
          created_at: '2026-01-15T10:00:00Z',
        }),
      ).toBe('00007/2026')
    })

    it('returns "-" when demand or numbers are absent', () => {
      expect(formatContractNumberWithYear(null)).toBe('-')
      expect(formatContractNumberWithYear({})).toBe('-')
    })
  })

  describe('formatExternalProcessNumber', () => {
    it('formats 17 raw digits into XXX.XXXXXXXX/YYYY-ZZ', () => {
      expect(formatExternalProcessNumber('05800100793202621')).toBe('058.00100793/2026-21')
    })

    it('strips SEI prefix and preserves already-formatted process number', () => {
      expect(formatExternalProcessNumber('Processo SEI nº 058.00125162/2026-03')).toBe(
        '058.00125162/2026-03',
      )
    })

    it('returns "-" when empty or null', () => {
      expect(formatExternalProcessNumber(null)).toBe('-')
      expect(formatExternalProcessNumber('   ')).toBe('-')
    })
  })

  describe('buildCommitmentPublicationData & text generators', () => {
    const mockCommitment = {
      commitment_number: '2026ne00386',
      issue_date: '2026-11-13',
      suppliers: {
        id: 'sup-1',
        company_name: 'FAROL SOLUÇÕES LTDA',
        cnpj: '22466779000178',
      },
      demands: {
        id: 'dem-1',
        name: 'Material de Escritório',
        contract_number: '63',
        process_number: '05800125162202603',
        dispute_date: '2026-10-01',
        status: 'completed' as const,
        internal_process_number: '2026-0063',
      },
    } as unknown as CommitmentRow

    const mockItems = [
      {
        id: 'item-1',
        demand_item_number: 4,
        quantity: 10,
        winning_unit_price: 12.345,
        total_item_value: 123.45,
        product: { name: 'Caneta Azul', cat_mat: 456789 },
      },
      {
        id: 'item-2',
        quantity: 2,
        winning_unit_price: 50,
        total_item_value: 100,
        product: { name: 'Resma Papel A4', cat_mat: null },
      },
    ] as unknown as CommitmentItemWithTotals[]

    it('builds publication data with formatted CNPJ, contract number, process number, items, and total', () => {
      const data = buildCommitmentPublicationData(mockCommitment, mockItems, 223.45)

      expect(data.commitmentNumber).toBe('2026NE00386')
      expect(data.issueDateFormatted).toBe('13/11/2026')
      expect(data.formattedCnpj).toBe('22.466.779/0001-78')
      expect(data.companyName).toBe('FAROL SOLUÇÕES LTDA')
      expect(data.demandName).toBe('Material de Escritório')
      expect(data.contractNumber).toBe('00063/2026')
      expect(data.externalProcessNumber).toBe('058.00125162/2026-03')
      expect(data.totalFormatted).toBe('R$ 223,45')

      expect(data.items).toEqual([
        {
          id: 'item-1',
          itemNumber: 4,
          name: 'Caneta Azul',
          catMat: '456789',
          quantity: 10,
          unitPriceFormatted: 'R$ 12,3450',
          totalFormatted: 'R$ 123,45',
        },
        {
          id: 'item-2',
          itemNumber: 2,
          name: 'Resma Papel A4',
          catMat: '-',
          quantity: 2,
          unitPriceFormatted: 'R$ 50,0000',
          totalFormatted: 'R$ 100,00',
        },
      ])
    })

    it('generates readable items text and full publication text', () => {
      const data = buildCommitmentPublicationData(mockCommitment, mockItems, 223.45)
      const itemsText = generateCommitmentPublicationItemsText(data.items)
      const fullText = generateCommitmentPublicationText(data)

      expect(itemsText).toContain(
        'Item 4 - Caneta Azul | CATMAT: 456789 | Qtd: 10 | Valor Unit. Homologado: R$ 12,3450 | Total: R$ 123,45',
      )
      expect(fullText).toContain('Data de Emissão: 13/11/2026')
      expect(fullText).toContain('CNPJ: 22.466.779/0001-78')
      expect(fullText).toContain('Empresa: FAROL SOLUÇÕES LTDA')
      expect(fullText).toContain('Demanda: Material de Escritório')
      expect(fullText).toContain('Número da Contratação: 00063/2026')
      expect(fullText).toContain('Processo Externo: 058.00125162/2026-03')
      expect(fullText).toContain('Total da Nota de Empenho: R$ 223,45')
    })
  })
})
