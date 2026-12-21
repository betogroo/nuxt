import { describe, it, expect } from 'vitest'
import {
  ADMIN_QUICK_ACCESS_IDS,
  buildAdminMetricCards,
  buildAdminModules,
  buildAdminPendingItems,
} from '~/constants/admin-modules'

describe('admin-modules constants', () => {
  it('builds metric cards with warning highlight when there are pending tasks', () => {
    const cardsWithPending = buildAdminMetricCards(
      {
        usersCount: 10,
        demandsCount: 4,
        iirgdDemandsCount: 25,
        productsCount: 50,
        suppliersCount: 8,
      },
      3,
    )

    expect(cardsWithPending).toHaveLength(6)
    const pendingCard = cardsWithPending.find((c) => c.id === 'pending')
    expect(pendingCard).toMatchObject({
      value: 3,
      color: 'warning',
      highlight: true,
    })

    const cardsWithoutPending = buildAdminMetricCards(null, 0)
    const cleanPendingCard = cardsWithoutPending.find((c) => c.id === 'pending')
    expect(cleanPendingCard).toMatchObject({
      value: 0,
      color: 'default',
      highlight: false,
    })
  })

  it('builds all admin modules, separates templates category, and attaches reactive badge counts', () => {
    const modules = buildAdminModules({
      pendingUnitsCount: 2,
      pendingExpenseNaturesCount: 1,
      pendingProductClassesCount: 0,
      pendingCharacteristicKeysCount: 4,
      pendingBrandsCount: 3,
      pendingIirgdDocumentTypesCount: 5,
    })

    expect(modules).toHaveLength(17)
    expect(modules.find((m) => m.id === 'units')?.badge).toBe(2)
    expect(modules.find((m) => m.id === 'expense-natures')?.badge).toBe(1)
    expect(modules.find((m) => m.id === 'product-characteristics')?.badge).toBe(4)
    expect(modules.find((m) => m.id === 'brands')?.badge).toBe(3)
    expect(modules.find((m) => m.id === 'iirgd-doc-types')?.badge).toBe(5)
    expect(modules.find((m) => m.id === 'class-spending')).toBeDefined()

    const templateModules = modules.filter((m) => m.category === 'templates')
    expect(templateModules.map((m) => m.id)).toEqual([
      'etp-template',
      'tr-template',
      'contracting-notice-template',
    ])

    const governanceModules = modules.filter((m) => m.category === 'governance')
    expect(governanceModules.map((m) => m.id)).toEqual([
      'users',
      'backup',
      'system-settings',
      'logs',
    ])

    const moduleIds = new Set(modules.map((m) => m.id))
    for (const quickId of ADMIN_QUICK_ACCESS_IDS) {
      expect(moduleIds.has(quickId)).toBe(true)
    }
  })

  it('builds only non-zero pending items including characteristics and brands', () => {
    const empty = buildAdminPendingItems({
      pendingUnitsCount: 0,
      pendingExpenseNaturesCount: 0,
      pendingProductClassesCount: 0,
      pendingCharacteristicKeysCount: 0,
      pendingBrandsCount: 0,
      pendingIirgdDocumentTypesCount: 0,
    })
    expect(empty).toEqual([])

    const items = buildAdminPendingItems({
      pendingUnitsCount: 1,
      pendingExpenseNaturesCount: 0,
      pendingProductClassesCount: 2,
      pendingCharacteristicKeysCount: 3,
      pendingBrandsCount: 4,
      pendingIirgdDocumentTypesCount: 0,
    })

    expect(items.map((item) => ({ id: item.id, count: item.count }))).toEqual([
      { id: 'units', count: 1 },
      { id: 'product-classes', count: 2 },
      { id: 'product-characteristics', count: 3 },
      { id: 'brands', count: 4 },
    ])
  })
})
