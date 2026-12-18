import { computed, ref, type Ref } from 'vue'
import type { ThemeName } from '~/types/theme'
import { getChartThemePalette } from '~/utils/chartTheme'

export const useChartTheme = () => {
  const nuxtApp = typeof tryUseNuxtApp === 'function' ? tryUseNuxtApp() : null
  const currentTheme: Ref<ThemeName> = nuxtApp
    ? useState<ThemeName>('theme-manager:current', () => 'light')
    : ref<ThemeName>('light')

  const theme = computed<ThemeName>(() => (currentTheme.value === 'dark' ? 'dark' : 'light'))
  const isDark = computed<boolean>(() => theme.value === 'dark')
  const palette = computed(() => getChartThemePalette(theme.value))

  return {
    theme,
    isDark,
    palette,
  }
}
