import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import { usePendingTasks } from '~/composables/usePendingTasks'

const mockSupabase = {
  from: vi.fn(),
}

mockNuxtImport('useSupabaseClient', () => {
  return () => mockSupabase
})

mockNuxtImport('useAsyncData', () => {
  return (key: string, handler: () => Promise<unknown>) => {
    const data = ref<unknown>(0)
    handler()
      .then((res) => {
        data.value = res
      })
      .catch(() => {})
    return { data, refresh: vi.fn() }
  }
})

describe('usePendingTasks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should correctly fetch and calculate pending tasks', async () => {
    const expenseNaturesMockEq = { count: 3, error: null }
    const unitsMockEq = { count: 2, error: null }
    const demandsMockEq = { count: 4, error: null }
    const productClassesMockEq = { count: 1, error: null }
    const docTypesMockEq = { count: 5, error: null }
    const characteristicKeysMockEq = { count: 6, error: null }

    mockSupabase.from.mockImplementation((table: string) => {
      if (table === 'expense_natures') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue(expenseNaturesMockEq),
        }
      }
      if (table === 'measurement_units') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue(unitsMockEq),
        }
      }
      if (table === 'demands') {
        return {
          select: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue(demandsMockEq),
        }
      }
      if (table === 'product_classes') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue(productClassesMockEq),
        }
      }
      if (table === 'iirgd_document_types') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue(docTypesMockEq),
        }
      }
      if (table === 'product_characteristic_keys') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue(characteristicKeysMockEq),
        }
      }
      if (table === 'brands') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
        }
      }
      if (table === 'iirgd_demands') {
        return {
          select: vi.fn().mockReturnThis(),
          or: vi.fn().mockResolvedValue({
            data: [
              {
                id: 'dup-1',
                citizen_id: 'cit-1',
                document_type_id: 'doc-1',
                station_code: '1062-9',
                status: 'new',
                duplicate_reviewed_at: null,
                created_by: 'u1',
                created_at: new Date().toISOString(),
              },
              {
                id: 'dup-2',
                citizen_id: 'cit-1',
                document_type_id: 'doc-1',
                station_code: '1062-9',
                status: 'new',
                duplicate_reviewed_at: null,
                created_by: 'u1',
                created_at: new Date().toISOString(),
              },
            ],
            error: null,
          }),
        }
      }
    })

    const {
      totalPending,
      pendingCharacteristicKeysCount,
      pendingIirgdDuplicatesCount,
      refreshAll,
    } = usePendingTasks()

    await new Promise((r) => setTimeout(r, 10))

    expect(pendingIirgdDuplicatesCount.value).toBe(1)
    expect(totalPending.value).toBe(22) // 3 + 2 + 4 + 1 + 5 + 6 + 0 + 1
    expect(pendingCharacteristicKeysCount.value).toBe(6)
    await expect(refreshAll()).resolves.not.toThrow()
  })
})
