import { describe, it, expect } from 'vitest'
import { getChartThemePalette, mergeChartThemeDefaults } from '~/utils/chartTheme'

describe('chartTheme', () => {
  it('returns distinct high-contrast palettes for light and dark themes', () => {
    const light = getChartThemePalette('light')
    const dark = getChartThemePalette('dark')

    expect(light.mode).toBe('light')
    expect(dark.mode).toBe('dark')
    expect(light.foreColor).not.toBe(dark.foreColor)
    expect(light.gridBorderColor).not.toBe(dark.gridBorderColor)
    expect(light.iirgdStatusColors).toHaveLength(7)
    expect(dark.iirgdStatusColors).toHaveLength(7)
    expect(light.categoryColors).toHaveLength(12)
    expect(dark.categoryColors).toHaveLength(12)
  })

  it('merges theme defaults into ApexCharts options without overriding caller fields', () => {
    const merged = mergeChartThemeDefaults(
      {
        chart: { type: 'donut', fontFamily: 'inherit' },
        legend: { position: 'bottom' },
      },
      'dark',
    )

    expect(merged.theme).toEqual({ mode: 'dark' })
    expect(merged.chart).toEqual({
      background: 'transparent',
      foreColor: '#F8FAFC',
      type: 'donut',
      fontFamily: 'inherit',
    })
    expect(merged.grid).toEqual({
      borderColor: 'rgba(248, 250, 252, 0.12)',
    })
    expect(merged.legend).toEqual({ position: 'bottom' })
  })
})
