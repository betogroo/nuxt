<script setup lang="ts">
  import { computed } from 'vue'
  import { mergeChartThemeDefaults } from '~/utils/chartTheme'

  // Wrapper for VueApexCharts with automatic light/dark theme alignment
  defineOptions({ inheritAttrs: false })

  const props = defineProps<{
    options?: Record<string, unknown>
  }>()

  const { theme } = useChartTheme()

  const mergedOptions = computed(() => mergeChartThemeDefaults(props.options, theme.value))
</script>

<template>
  <ClientOnly>
    <apexchart v-bind="$attrs" :options="mergedOptions" />
    <template #fallback>
      <div class="d-flex justify-center align-center h-100 w-100">
        <UiProgressCircular color="primary" indeterminate />
      </div>
    </template>
  </ClientOnly>
</template>
