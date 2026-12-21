<script setup lang="ts">
  import { computed } from 'vue'
  import type { IconName } from './icons'
  import type { UiColor } from '~/types/ui'

  type ThemeHighlightToken = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'

  const props = withDefaults(
    defineProps<{
      label: string
      value?: string | number | null
      subtitle?: string
      icon?: IconName | (string & {})
      color?: UiColor
      valueColor?: UiColor
      subtitleColor?: UiColor
      valueSize?: 'md' | 'lg' | 'xl'
      to?: string | Record<string, unknown>
      clickable?: boolean
      highlight?: boolean
      loading?: boolean
      compact?: boolean
      truncate?: boolean
    }>(),
    {
      value: undefined,
      subtitle: undefined,
      icon: undefined,
      color: 'primary',
      valueColor: undefined,
      subtitleColor: undefined,
      valueSize: 'lg',
      to: undefined,
      clickable: false,
      highlight: false,
      loading: false,
      compact: false,
      truncate: false,
    },
  )

  const emit = defineEmits<{
    click: [event: MouseEvent]
  }>()

  const THEME_TOKENS = new Set<string>([
    'primary',
    'secondary',
    'success',
    'warning',
    'error',
    'info',
  ])

  const isLoadingValue = computed(() => props.loading || props.value === undefined)

  const valueSizeClass = computed(() => {
    if (props.valueSize === 'md') return 'text-subtitle-1'
    if (props.valueSize === 'xl') return 'text-h5'
    return 'text-h6'
  })

  const resolvedValueColorClass = computed(() => {
    if (props.valueColor) return `text-${props.valueColor}`
    if (props.compact && props.color) return `text-${props.color}`
    return 'text-high-emphasis'
  })

  const resolvedSubtitleColorClass = computed(() =>
    props.subtitleColor ? `text-${props.subtitleColor}` : 'text-medium-emphasis',
  )

  const highlightToken = computed<ThemeHighlightToken | null>(() => {
    if (!props.highlight) return null
    if (props.color && THEME_TOKENS.has(props.color)) {
      return props.color as ThemeHighlightToken
    }
    return 'warning'
  })

  const isInteractive = computed(() => Boolean(props.to) || props.clickable)
</script>

<template>
  <UiCard
    border
    class="ui-stat-card h-100"
    :class="[
      { 'ui-stat-card--interactive': isInteractive },
      highlightToken ? `ui-stat-card--highlight-${highlightToken}` : '',
    ]"
    elevation="0"
    :rounded="compact ? 'lg' : 'xl'"
    :to="to"
    @click="emit('click', $event)"
  >
    <!-- Compact horizontal layout -->
    <div v-if="compact" class="d-flex align-center ga-3">
      <UiAvatar v-if="icon" :color="color" rounded="lg" :size="36" variant="soft">
        <UiIcon :name="icon" size="18" />
      </UiAvatar>
      <div class="min-w-0 flex-grow-1">
        <div class="text-h6 font-weight-bold lh-1" :class="resolvedValueColorClass">
          <UiSkeletonLoader v-if="isLoadingValue" type="text" width="36" />
          <slot v-else name="value">
            <span>{{ value }}</span>
          </slot>
        </div>
        <div class="text-caption text-medium-emphasis text-truncate mt-1">
          {{ label }}
        </div>
        <div
          v-if="subtitle || $slots.subtitle"
          class="text-caption text-truncate"
          :class="resolvedSubtitleColorClass"
        >
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
    </div>

    <!-- Standard stacked KPI layout -->
    <div v-else>
      <div class="d-flex align-center justify-space-between ga-2 mb-1">
        <span class="text-caption font-weight-bold text-uppercase text-medium-emphasis">
          {{ label }}
        </span>
        <UiIcon v-if="icon" :color="color" :name="icon" size="20" />
      </div>

      <div
        class="font-weight-bold"
        :class="[valueSizeClass, resolvedValueColorClass, { 'text-truncate': truncate }]"
      >
        <UiSkeletonLoader v-if="isLoadingValue" type="text" width="96" />
        <slot v-else name="value">{{ value }}</slot>
      </div>

      <div
        v-if="subtitle || $slots.subtitle"
        class="text-caption mt-1"
        :class="[resolvedSubtitleColorClass, { 'text-truncate': truncate }]"
      >
        <slot name="subtitle">{{ subtitle }}</slot>
      </div>
    </div>
  </UiCard>
</template>

<style scoped>
  .ui-stat-card {
    border: 1px solid rgba(var(--v-border-color), 0.12);
    text-decoration: none;
  }

  .ui-stat-card--interactive {
    cursor: pointer;
    transition:
      transform 0.15s ease,
      box-shadow 0.15s ease,
      border-color 0.15s ease;
  }

  .ui-stat-card--interactive:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06) !important;
  }

  .ui-stat-card--highlight-primary {
    border-color: rgba(var(--v-theme-primary), 0.4) !important;
    background-color: rgba(var(--v-theme-primary), 0.04) !important;
  }

  .ui-stat-card--highlight-secondary {
    border-color: rgba(var(--v-theme-secondary), 0.4) !important;
    background-color: rgba(var(--v-theme-secondary), 0.04) !important;
  }

  .ui-stat-card--highlight-success {
    border-color: rgba(var(--v-theme-success), 0.4) !important;
    background-color: rgba(var(--v-theme-success), 0.04) !important;
  }

  .ui-stat-card--highlight-warning {
    border-color: rgba(var(--v-theme-warning), 0.45) !important;
    background-color: rgba(var(--v-theme-warning), 0.04) !important;
  }

  .ui-stat-card--highlight-error {
    border-color: rgba(var(--v-theme-error), 0.4) !important;
    background-color: rgba(var(--v-theme-error), 0.04) !important;
  }

  .ui-stat-card--highlight-info {
    border-color: rgba(var(--v-theme-info), 0.4) !important;
    background-color: rgba(var(--v-theme-info), 0.04) !important;
  }

  .lh-1 {
    line-height: 1.15;
  }

  .min-w-0 {
    min-width: 0;
  }
</style>
