import { shallowMount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import DemandItemsTab from '~/components/demands/DemandItemsTab.vue'
import type { DemandRow } from '~/composables/useDemands'
import type { DemandProductRow } from '~/composables/useDemandProducts'

const commonStubs = {
  UiCard: { template: '<div class="ui-card"><slot name="header" /><slot /></div>' },
  UiChip: { template: '<span class="ui-chip"><slot /></span>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiIcon: true,
  UiSelect: true,
  UiCheckbox: true,
  UiActionButton: true,
  UiProgressCircular: true,
  UiTable: { template: '<div class="ui-table"><slot name="empty" /></div>' },
  NuxtLink: { template: '<a><slot /></a>' },
  UiButton: {
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>',
  },
}

describe('DemandItemsTab', () => {
  it('renders Add Product button in quotation phase and emits open-add-modal and open-tables-hub', async () => {
    const demand = {
      id: 'dem-1',
      name: 'Demanda Cotação',
      status: 'quotation',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandItemsTab, {
      props: {
        demand,
        demandId: 'dem-1',
        items: [] as DemandProductRow[],
        filteredDemandItems: [] as DemandProductRow[],
        demandProductHeaders: [],
        itemsPending: false,
        itemsError: null,
        disputeSummary: { winnersCount: 0, failedCount: 0, desertedCount: 0, total: 0 },
        isExecutionPhase: false,
        canWorkOnDemand: true,
        isReordering: false,
        winningSuppliersSummary: [],
        selectedWinningSupplierId: null,
        winningSupplierFilterOptions: [],
        eligibleExecutionItems: [],
        selectedItemIds: [],
        isAllPageSelected: false,
        isSomePageSelected: false,
        isRowSelected: vi.fn().mockReturnValue(false),
        getItemOriginalIndex: vi.fn().mockReturnValue(1),
        getBecProductUrl: vi.fn().mockReturnValue('https://bec.sp.gov.br'),
      },
      global: { stubs: commonStubs },
    })

    const addBtn = wrapper.findAll('button').find((b) => b.text().includes('Adicionar Produto'))
    expect(addBtn).toBeDefined()
    await addBtn!.trigger('click')
    expect(wrapper.emitted('open-add-modal')).toHaveLength(1)

    const tablesBtn = wrapper.find('[data-testid="btn-open-tables-hub-items"]')
    expect(tablesBtn.exists()).toBe(true)
    await tablesBtn.trigger('click')
    expect(wrapper.emitted('open-tables-hub')).toHaveLength(1)
  })

  it('shows batch execution bar when items are selected and emits open-batch-execution and clear-selection', async () => {
    const demand = {
      id: 'dem-2',
      name: 'Demanda Homologação',
      status: 'homologation',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandItemsTab, {
      props: {
        demand,
        demandId: 'dem-2',
        items: [] as DemandProductRow[],
        filteredDemandItems: [] as DemandProductRow[],
        demandProductHeaders: [],
        itemsPending: false,
        itemsError: null,
        disputeSummary: { winnersCount: 2, failedCount: 1, desertedCount: 0, total: 3 },
        isExecutionPhase: true,
        canWorkOnDemand: true,
        isReordering: false,
        winningSuppliersSummary: [],
        selectedWinningSupplierId: null,
        winningSupplierFilterOptions: [],
        eligibleExecutionItems: [],
        selectedItemIds: ['item-1', 'item-2'],
        isAllPageSelected: true,
        isSomePageSelected: false,
        isRowSelected: vi.fn().mockReturnValue(true),
        getItemOriginalIndex: vi.fn().mockReturnValue(1),
        getBecProductUrl: vi.fn().mockReturnValue('https://bec.sp.gov.br'),
      },
      global: { stubs: commonStubs },
    })

    expect(wrapper.text()).toContain('2 item(ns) selecionado(s) para execução')
    expect(wrapper.text()).toContain('2 com vencedor')
    expect(wrapper.text()).toContain('1 fracassado(s)')

    const clearBtn = wrapper.findAll('button').find((b) => b.text().includes('Limpar Seleção'))
    await clearBtn!.trigger('click')
    expect(wrapper.emitted('clear-selection')).toHaveLength(1)
  })
})
