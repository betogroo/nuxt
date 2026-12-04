import { describe, it, expect } from 'vitest'
import { ETP_SECTIONS } from '~/constants/etp-sections'

describe('ETP_SECTIONS', () => {
  it('defines exactly 16 sequentially numbered sections with unique keys', () => {
    expect(ETP_SECTIONS).toHaveLength(16)
    const numbers = ETP_SECTIONS.map((s) => s.number)
    const keys = ETP_SECTIONS.map((s) => s.key)
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    expect(new Set(keys).size).toBe(16)
  })
})
