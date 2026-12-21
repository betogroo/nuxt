import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import TrsIndexPage from '~/pages/trs/index.vue'

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useRouter', () => () => ({ push: vi.fn() }))
mockNuxtImport('usePermissions', () => () => ({ isAdmin: ref(true) }))

const mockTrs = [
  {
    id: 'tr-1',
    tr_number: '00015/2026',
    demand_id: 'dem-1',
    status: 'draft',
    sections_data: {},
    issue_date: '2026-12-08',
    observation: null,
    created_by: 'user-1',
    created_at: '2026-12-08T10:00:00Z',
    updated_at: '2026-12-08T10:00:00Z',
    demands: {
      id: 'dem-1',
      name: 'Aquisição de Materiais',
      internal_process_number: '2026-0001',
      process_number: null,
      status: 'planning',
      type: 'consumption',
      modality: 'dispensation',
    },
  },
]

mockNuxtImport('useAsyncData', () => () => ({
  data: ref(mockTrs),
  pending: ref(false),
  error: ref(null),
  refresh: vi.fn(),
}))

vi.mock('~/composables/useTrs', () => ({
  useTrs: () => ({
    fetchTrs: vi.fn().mockResolvedValue(mockTrs),
    fetchEligibleDemandsForTr: vi.fn().mockResolvedValue([]),
    createTr: vi.fn(),
  }),
}))

describe('TRs Index Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders TRs list page with new TR and template buttons', () => {
    const wrapper = mount(TrsIndexPage, {
      global: {
        stubs: {
          UiContainer: { template: '<div><slot /></div>' },
          UiRow: { template: '<div><slot /></div>' },
          UiCol: { template: '<div><slot /></div>' },
          UiCard: { template: '<div><slot /></div>' },
          UiButton: { template: '<button><slot /></button>' },
          UiInput: true,
          UiSelect: true,
          UiAlert: true,
          UiTable: { template: '<div><slot name="empty" /></div>' },
          UiChip: true,
          UiIcon: true,
          CreateTrModal: true,
          NuxtLink: { template: '<a><slot /></a>' },
        },
      },
    })

    expect(wrapper.text()).toContain('Termos de Referência (TR)')
    expect(wrapper.find('[data-testid="btn-new-tr"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="btn-tr-template"]').exists()).toBe(true)
  })
})
