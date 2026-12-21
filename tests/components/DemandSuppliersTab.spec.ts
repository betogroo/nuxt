import { shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import DemandSuppliersTab from '~/components/demands/DemandSuppliersTab.vue'
import type { DemandRow } from '~/composables/useDemands'
import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'

const commonStubs = {
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiCard: { template: '<div class="ui-card"><slot name="header" /><slot /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiChip: { template: '<span class="ui-chip"><slot /></span>' },
  UiIcon: true,
  UiCopyButton: true,
  UiActionButton: true,
  UiProgressCircular: true,
  UiTable: { template: '<div class="ui-table"><slot name="empty" /></div>' },
  NuxtLink: { template: '<a><slot /></a>' },
  UiButton: {
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>',
  },
}

describe('DemandSuppliersTab', () => {
  it('renders summary metrics, divergence alerts, and emits report/export events', async () => {
    const demand = {
      id: 'dem-1',
      name: 'Demanda Concluída',
      status: 'completed',
    } as unknown as DemandRow

    const supplier = {
      id: 'sup-1',
      company_name: 'Alpha LTDA',
      cnpj: '12345678000190',
      participatedCount: 3,
      wonCount: 2,
      totalAmountWon: 5000,
      commitments: [
        {
          commitmentNumber: '2026NE00010',
          totalAmount: 5000,
          itemsCount: 2,
          status: 'committed',
          statuses: ['committed'],
        },
      ],
      allPendingCommitments: false,
      hasPendingCommitments: false,
      pendingCommitmentsCount: 0,
      pendingCommitmentsAmount: 0,
    } as unknown as WinningSupplierSummaryItem

    const wrapper = shallowMount(DemandSuppliersTab, {
      props: {
        demand,
        demandId: 'dem-1',
        itemsPending: false,
        canWorkOnDemand: true,
        winningSuppliersSummary: [supplier],
        totalHomologatedAmount: 5000,
        totalSavings: { amount: 1000, percentage: 16.66 },
        demandSameRootDivergences: [
          {
            root: '12345678',
            formattedRoot: '12.345.678',
            suppliers: [supplier],
          },
        ],
        isLoadingCommitmentsReport: false,
        isLoadingCommitmentExtracts: false,
        isExportingFinancialDocs: false,
        getRelatedEstablishments: vi.fn().mockReturnValue([]),
      },
      global: { stubs: commonStubs },
    })

    expect(wrapper.text()).toContain('Fornecedores Vencedores')
    expect(wrapper.text()).toContain('16.7%')
    expect(wrapper.text()).toContain('12.345.678')

    await wrapper.find('[data-testid="btn-open-commitments-report"]').trigger('click')
    expect(wrapper.emitted('open-commitments-report')).toHaveLength(1)

    await wrapper.find('[data-testid="btn-open-commitment-extracts"]').trigger('click')
    expect(wrapper.emitted('open-commitment-extracts')).toHaveLength(1)

    await wrapper.find('[data-testid="btn-export-financial-docs-csv"]').trigger('click')
    expect(wrapper.emitted('export-financial-docs-csv')).toHaveLength(1)
  })
})
