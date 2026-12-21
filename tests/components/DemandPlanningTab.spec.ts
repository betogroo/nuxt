import { shallowMount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import DemandPlanningTab from '~/components/demands/DemandPlanningTab.vue'
import type { DemandRow } from '~/composables/useDemands'

const commonStubs = {
  UiRow: { template: '<div><slot /></div>' },
  UiCol: { template: '<div><slot /></div>' },
  UiCard: { template: '<div class="ui-card"><slot name="header" /><slot /></div>' },
  UiIcon: true,
  UiSpacer: true,
  UiChip: { template: '<span class="ui-chip"><slot /></span>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiList: { template: '<div class="ui-list"><slot /></div>' },
  UiListItem: {
    template:
      '<div class="ui-list-item"><slot name="prepend" /><slot /><slot name="append" /></div>',
  },
  UiListItemTitle: { template: '<div><slot /></div>' },
  UiAvatar: { template: '<div><slot /></div>' },
  UiImg: true,
  UiButton: {
    props: ['icon', 'prependIcon'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>',
  },
}

describe('DemandPlanningTab', () => {
  it('renders planning data, missing fields alert, and emits edit-planning and responsible events', async () => {
    const demand = {
      id: 'dem-1',
      name: 'Compra de Materiais',
      status: 'planning',
      type: 'consumption',
      modality: 'dispensation',
      process_number: '058.00100793/2026-21',
      internal_process_number: '2026-0001',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandPlanningTab, {
      props: {
        demand,
        demandClassCeilingCheck: {
          isExceeded: false,
          ceilingAmount: 65492.11,
          exceedingClasses: [],
        },
        resolvedBudgetCodes: { workProgram: '06181180149890000', ptres: '180102' },
        isPlanningIncomplete: true,
        missingPlanningFields: ['ID PCA', 'Nº SIAFEM'],
        responsibles: [{ user_id: 'u-1', profiles: { name: 'Ana Silva', avatar_url: null } }],
        canWorkOnDemand: true,
        isAdmin: true,
      },
      global: { stubs: commonStubs },
    })

    expect(wrapper.text()).toContain('058.00100793/2026-21')
    expect(wrapper.text()).toContain('ID PCA, Nº SIAFEM')
    expect(wrapper.text()).toContain('Ana Silva')

    const buttons = wrapper.findAll('button')
    const editBtn = buttons.find((b) => b.text().trim() === 'Editar')
    expect(editBtn).toBeDefined()
    await editBtn!.trigger('click')
    expect(wrapper.emitted('edit-planning')).toHaveLength(1)

    const removeBtn = buttons[buttons.length - 1]
    await removeBtn!.trigger('click')
    expect(wrapper.emitted('remove-responsible')?.[0]).toEqual(['u-1'])
  })

  it('shows Edit Documents button when demand is completed and emits edit-bidding-docs', async () => {
    const demand = {
      id: 'dem-2',
      name: 'Demanda Finalizada',
      status: 'completed',
      type: 'permanent',
      modality: 'bidding',
    } as unknown as DemandRow

    const wrapper = shallowMount(DemandPlanningTab, {
      props: {
        demand,
        demandClassCeilingCheck: {
          isExceeded: false,
          ceilingAmount: 65492.11,
          exceedingClasses: [],
        },
        resolvedBudgetCodes: { workProgram: '06181180149890000', ptres: '180102' },
        isPlanningIncomplete: false,
        missingPlanningFields: [],
        responsibles: [],
        canWorkOnDemand: true,
        isAdmin: false,
      },
      global: { stubs: commonStubs },
    })

    const btn = wrapper.find('[data-testid="btn-edit-bidding-docs"]')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    expect(wrapper.emitted('edit-bidding-docs')).toHaveLength(1)
  })
})
