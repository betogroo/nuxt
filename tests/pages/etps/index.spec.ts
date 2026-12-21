import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import EtpsIndexPage from '~/pages/etps/index.vue'

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useRouter', () => () => ({ push: vi.fn() }))
mockNuxtImport('usePermissions', () => () => ({ isAdmin: ref(true) }))

const mockEtps = [
  {
    id: 'etp-1',
    etp_number: '00008/2026',
    demand_id: 'dem-1',
    issue_date: '2026-12-04',
    justification: null,
    observation: null,
    created_by: 'user-1',
    created_at: '2026-12-04T10:00:00Z',
    updated_at: '2026-12-04T10:00:00Z',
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
  data: ref(mockEtps),
  pending: ref(false),
  error: ref(null),
  refresh: vi.fn(),
}))

vi.mock('~/composables/useEtps', () => ({
  useEtps: () => ({
    fetchEtps: vi.fn().mockResolvedValue(mockEtps),
    fetchEligibleDemandsForEtp: vi.fn().mockResolvedValue([]),
    createEtp: vi.fn(),
  }),
}))

describe('ETPs Index Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders ETPs list page with metrics and new ETP button', () => {
    const wrapper = mount(EtpsIndexPage, {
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
          CreateEtpModal: true,
          NuxtLink: { template: '<a><slot /></a>' },
        },
      },
    })

    expect(wrapper.text()).toContain('Estudos Técnicos Preliminares (ETP)')
    expect(wrapper.text()).toContain('1')
    expect(wrapper.find('[data-testid="btn-new-etp"]').exists()).toBe(true)
  })
})
