import { describe, it, expect } from 'vitest'
import { TR_SECTIONS } from '~/constants/tr-sections'

describe('TR_SECTIONS', () => {
  it('defines 10 official sections plus signatures block with unique keys', () => {
    expect(TR_SECTIONS).toHaveLength(11)
    expect(TR_SECTIONS.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(new Set(TR_SECTIONS.map((s) => s.key)).size).toBe(11)
  })
})
