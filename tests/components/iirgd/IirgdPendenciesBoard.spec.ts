import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import IirgdPendenciesBoard from '~/components/iirgd/IirgdPendenciesBoard.vue'
import { groupPendenciesByStatus, type IirgdDemandWithMeta } from '~/utils/iirgdPendencies'

const stubs = {
  NuxtLink: { template: '<a class="nuxt-link"><slot /></a>' },
  UiRow: { template: '<div class="ui-row"><slot /></div>' },
  UiCol: { template: '<div class="ui-col"><slot /></div>' },
  UiCard: { template: '<div class="ui-card"><slot /></div>' },
  UiAvatar: { template: '<div class="ui-avatar"><slot /></div>' },
  UiIcon: { template: '<span class="ui-icon" />' },
  UiChip: { template: '<span class="ui-chip"><slot /></span>' },
  UiDivider: { template: '<hr />' },
  UiSkeletonLoader: { template: '<div class="ui-skeleton" />' },
  UiEmptyState: {
    props: ['title', 'description'],
    template: '<div class="ui-empty-state">{{ title }}<slot /></div>',
  },
  UiButton: {
    props: ['title'],
    emits: ['click'],
    template: '<button :title="title" @click="$emit(\'click\')"><slot /></button>',
  },
  UiCheckbox: {
    props: ['modelValue', 'indeterminate', 'title'],
    template:
      '<input type="checkbox" :title="title" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />',
  },
}

const sampleDemands: IirgdDemandWithMeta[] = [
  {
    id: 'dem-1',
    citizen_id: 'cit-1',
    station_code: '010',
    status: 'mailbag',
    priority: 'delay',
    openDays: 18,
    observation: 'Aguardando retorno do malote de sexta',
    created_at: '2026-12-11T10:00:00.000Z',
    iirgd_citizens: { name: 'MARIA SILVA', rg: '123456789' },
    iirgd_document_types: { name: 'RG 2ª Via' },
  },
  {
    id: 'dem-2',
    citizen_id: 'cit-2',
    station_code: '020',
    status: 'cegaf',
    priority: 'normal',
    openDays: 1,
    created_at: '2026-12-28T10:00:00.000Z',
    iirgd_citizens: { name: 'JOSE SANTOS', other_document: 'MG-12345' },
  },
]

describe('IirgdPendenciesBoard', () => {
  it('renders columns, observations, open days, and emits quick actions', async () => {
    const columns = groupPendenciesByStatus(sampleDemands)
    const wrapper = mount(IirgdPendenciesBoard, {
      props: {
        columns,
        canEditStatus: true,
        canBatchEdit: true,
        selectedIds: [],
        blockedDemandsMap: new Map([['dem-1', { isBlocked: true }]]),
      },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('Malote')
    expect(wrapper.text()).toContain('Cegaf')
    expect(wrapper.text()).toContain('Aguardando retorno do malote de sexta')
    expect(wrapper.text()).toContain('há 18 dias')
    expect(wrapper.text()).toContain('há 1 dia')
    expect(wrapper.text()).toContain('Aguardando anterior')

    // Click quick status button
    const statusBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Status')
    expect(statusBtn).toBeDefined()
    await statusBtn?.trigger('click')
    expect(wrapper.emitted('openStatusModal')?.[0]?.[0]).toMatchObject({ id: 'dem-1' })

    // Click copy RG button
    const copyBtn = wrapper.findAll('button').find((b) => b.attributes('title') === 'Copiar RG')
    expect(copyBtn).toBeDefined()
    await copyBtn?.trigger('click')
    expect(wrapper.emitted('copyRg')?.length).toBe(1)

    // Toggle column selection checkbox
    const colCheckbox = wrapper.find(
      'input[type="checkbox"][title="Selecionar todas as demandas desta coluna"]',
    )
    expect(colCheckbox.exists()).toBe(true)
    await colCheckbox.setValue(true)
    expect(wrapper.emitted('toggleSelectColumn')?.[0]).toEqual([['dem-1'], true])
  })

  it('hides status edit and batch checkboxes when permissions are false', () => {
    const columns = groupPendenciesByStatus(sampleDemands)
    const wrapper = mount(IirgdPendenciesBoard, {
      props: {
        columns,
        canEditStatus: false,
        canBatchEdit: false,
        selectedIds: [],
        blockedDemandsMap: new Map(),
      },
      global: { stubs },
    })

    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(0)
    expect(wrapper.findAll('button').find((b) => b.text().trim() === 'Status')).toBeUndefined()
  })
})
