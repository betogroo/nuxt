import { describe, it, expect, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import BackupAdminPage from '~/pages/admin/backup.vue'
import { BACKUP_CATEGORIES, type BackupCategoryMeta } from '~/constants/backup-categories'

mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useToast', () => () => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}))

const mockCounts = {
  profiles: 10,
  suppliers: 12,
  expense_natures: 6,
  product_classes: 8,
  product_characteristic_keys: 20,
  measurement_units: 5,
  measurement_unit_aliases: 3,
  measurement_unit_alias_links: 7,
  products: 45,
  product_units: 50,
  product_characteristics: 30,
  brands: 4,
  real_products: 9,
  product_keywords: 11,
  demands: 25,
  demand_etps: 8,
  demand_trs: 6,
  demand_commitments: 14,
  demand_commitment_liquidations: 22,
  demand_products: 50,
  demand_product_bids: 15,
  demand_responsibles: 20,
  demand_item_status_history: 10,
  iirgd_citizens: 30,
  iirgd_document_types: 4,
  iirgd_demands: 35,
  iirgd_demand_status_history: 70,
  iirgd_settings: 2,
  system_settings: 3,
  elections: 3,
  candidates: 4,
  ballot_boxes: 2,
  election_committee_members: 3,
  election_voters: 25,
  election_voter_attendance: 8,
  election_votes: 15,
  school_incidents: 5,
  school_incident_participants: 10,
  logs: 120,
}

const expectedTotalSum = Object.values(mockCounts).reduce((a, b) => a + b, 0)

const inspectBackupFileMock = vi.fn().mockResolvedValue({
  isValid: true,
  timestamp: '2026-12-10T10:00:00Z',
  generatedBy: 'Admin Test',
  version: '2.0',
  counts: mockCounts,
  payload: { data: {} },
})

mockNuxtImport('useBackup', () => () => ({
  isGenerating: ref(false),
  isRestoring: ref(false),
  isFetchingCounts: ref(false),
  fetchCurrentCounts: vi.fn().mockResolvedValue(mockCounts),
  generateBackup: vi.fn().mockResolvedValue({}),
  inspectBackupFile: inspectBackupFileMock,
  restoreBackup: vi.fn().mockResolvedValue({ success: true, counts: mockCounts }),
}))

const commonStubs = {
  UiPageHeader: true,
  UiContainer: true,
  UiRow: true,
  UiCol: true,
  UiCard: true,
  UiButton: true,
  UiIcon: true,
  UiAlert: true,
  UiChip: true,
  UiInput: true,
  UiSwitch: true,
  UiModal: true,
  UiProgressCircular: true,
}

describe('Backup Admin Page', () => {
  it('should render successfully and compute total records across all 39 tables', async () => {
    const wrapper = shallowMount(BackupAdminPage, {
      global: { stubs: commonStubs },
    })
    expect(wrapper.exists()).toBe(true)

    const vm = wrapper.vm as unknown as {
      totalCurrentRecords: number
      totalTablesCount: number
      currentCounts: typeof mockCounts | null
    }

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(vm.currentCounts).toEqual(mockCounts)
    expect(vm.totalCurrentRecords).toBe(expectedTotalSum)
    expect(vm.totalTablesCount).toBe(39)

    const allTableKeys = BACKUP_CATEGORIES.flatMap((c) => c.tables.map((t) => t.key))
    expect(allTableKeys).toHaveLength(39)
    expect(new Set(allTableKeys).size).toBe(39)
    for (const key of Object.keys(mockCounts)) {
      expect(allTableKeys).toContain(key)
    }
  })

  it('should compute inspection and restore totals accurately', () => {
    const wrapper = shallowMount(BackupAdminPage, {
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      totalInspectionRecords: number
      totalRestoredRecords: number
      inspection: { isValid: boolean; counts: typeof mockCounts } | null
      restoreResult: { success: boolean; counts: typeof mockCounts } | null
    }

    expect(vm.totalInspectionRecords).toBe(0)
    expect(vm.totalRestoredRecords).toBe(0)

    vm.inspection = {
      isValid: true,
      counts: mockCounts,
    }
    expect(vm.totalInspectionRecords).toBe(expectedTotalSum)

    vm.restoreResult = {
      success: true,
      counts: mockCounts,
    }
    expect(vm.totalRestoredRecords).toBe(expectedTotalSum)
  })

  it('should filter tables by searchQuery, hide empty tables, and compute category totals', async () => {
    const wrapper = shallowMount(BackupAdminPage, {
      global: { stubs: commonStubs },
    })

    await new Promise((resolve) => setTimeout(resolve, 0))

    const vm = wrapper.vm as unknown as {
      searchQuery: string
      hideEmptyTables: boolean
      currentCounts: typeof mockCounts | null
      filteredCategories: BackupCategoryMeta[]
      visibleTablesCount: number
      getCategoryTotal: (cat: BackupCategoryMeta, source?: 'current' | 'backup') => number
    }

    expect(vm.visibleTablesCount).toBe(39)

    // Search for ETP
    vm.searchQuery = 'ETP'
    expect(vm.visibleTablesCount).toBe(1)
    expect(vm.filteredCategories[0]?.tables[0]?.key).toBe('demand_etps')

    // Clear search and test hideEmptyTables
    vm.searchQuery = ''
    vm.currentCounts = { ...mockCounts, demand_etps: 0, demand_trs: 0 }
    vm.hideEmptyTables = true
    expect(vm.visibleTablesCount).toBe(37)

    const demandsCat = BACKUP_CATEGORIES[0]!
    expect(vm.getCategoryTotal(demandsCat, 'current')).toBeGreaterThan(0)
  })

  it('should inspect dropped backup file via onDropFile', async () => {
    const wrapper = shallowMount(BackupAdminPage, {
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as {
      isDragOver: boolean
      isComparingBackup: boolean
      onDragOver: () => void
      onDropFile: (ev: DragEvent) => Promise<void>
    }

    vm.onDragOver()
    expect(vm.isDragOver).toBe(true)

    const fakeFile = new File(['{"data":{}}'], 'backup.json', { type: 'application/json' })
    await vm.onDropFile({
      dataTransfer: { files: [fakeFile] },
    } as unknown as DragEvent)

    expect(vm.isDragOver).toBe(false)
    expect(inspectBackupFileMock).toHaveBeenCalledWith(fakeFile)
    expect(vm.isComparingBackup).toBe(true)
  })

  it('should trigger backup generation when generate method is called', async () => {
    const wrapper = shallowMount(BackupAdminPage, {
      global: { stubs: commonStubs },
    })

    const vm = wrapper.vm as unknown as { handleGenerateBackup: () => Promise<void> }
    await expect(vm.handleGenerateBackup()).resolves.toBeUndefined()
  })
})
