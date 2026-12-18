import type { ThemeName } from '~/types/theme'

export interface ChartAccentColors {
  primary: string
  secondary: string
  success: string
  warning: string
  error: string
  info: string
}

export interface ChartThemePalette {
  mode: ThemeName
  foreColor: string
  gridBorderColor: string
  accents: ChartAccentColors
  iirgdStatusColors: string[]
  categoryColors: string[]
}

const LIGHT_ACCENTS: ChartAccentColors = {
  primary: '#4F46E5',
  secondary: '#06B6D4',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
}

const DARK_ACCENTS: ChartAccentColors = {
  primary: '#818CF8',
  secondary: '#67E8F9',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#F87171',
  info: '#60A5FA',
}

const LIGHT_PALETTE: ChartThemePalette = {
  mode: 'light',
  foreColor: '#1E293B',
  gridBorderColor: 'rgba(15, 23, 42, 0.08)',
  accents: LIGHT_ACCENTS,
  iirgdStatusColors: [
    LIGHT_ACCENTS.info,
    LIGHT_ACCENTS.warning,
    '#1D4ED8',
    '#0D9488',
    LIGHT_ACCENTS.success,
    LIGHT_ACCENTS.primary,
    LIGHT_ACCENTS.error,
  ],
  categoryColors: [
    '#6D28D9',
    LIGHT_ACCENTS.primary,
    LIGHT_ACCENTS.info,
    '#0284C7',
    LIGHT_ACCENTS.secondary,
    '#0D9488',
    LIGHT_ACCENTS.success,
    '#65A30D',
    '#D97706',
    '#EA580C',
    LIGHT_ACCENTS.error,
    '#78716C',
  ],
}

const DARK_PALETTE: ChartThemePalette = {
  mode: 'dark',
  foreColor: '#F8FAFC',
  gridBorderColor: 'rgba(248, 250, 252, 0.12)',
  accents: DARK_ACCENTS,
  iirgdStatusColors: [
    DARK_ACCENTS.info,
    DARK_ACCENTS.warning,
    '#93C5FD',
    '#2DD4BF',
    DARK_ACCENTS.success,
    DARK_ACCENTS.primary,
    DARK_ACCENTS.error,
  ],
  categoryColors: [
    '#A78BFA',
    DARK_ACCENTS.primary,
    DARK_ACCENTS.info,
    '#38BDF8',
    DARK_ACCENTS.secondary,
    '#2DD4BF',
    DARK_ACCENTS.success,
    '#A3E635',
    DARK_ACCENTS.warning,
    '#FB923C',
    DARK_ACCENTS.error,
    '#A8A29E',
  ],
}

export function getChartThemePalette(theme: ThemeName): ChartThemePalette {
  return theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE
}

export function mergeChartThemeDefaults(
  options: Record<string, unknown> | undefined,
  theme: ThemeName,
): Record<string, unknown> {
  const palette = getChartThemePalette(theme)
  const base = options || {}
  const existingChart = (base.chart as Record<string, unknown> | undefined) || {}
  const existingTheme = (base.theme as Record<string, unknown> | undefined) || {}
  const existingGrid = (base.grid as Record<string, unknown> | undefined) || {}

  return {
    ...base,
    chart: {
      background: 'transparent',
      foreColor: palette.foreColor,
      ...existingChart,
    },
    theme: {
      mode: palette.mode,
      ...existingTheme,
    },
    grid: {
      borderColor: palette.gridBorderColor,
      ...existingGrid,
    },
  }
}
