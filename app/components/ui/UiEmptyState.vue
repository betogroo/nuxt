<script setup lang="ts">
  import { computed } from 'vue'
  import type { IconName } from './icons'
  import type { UiColor } from '~/types/ui'

  const props = withDefaults(
    defineProps<{
      title: string
      description?: string
      icon?: IconName | (string & {})
      color?: UiColor
      compact?: boolean
    }>(),
    {
      description: undefined,
      icon: 'databaseSearch',
      color: 'default',
      compact: false,
    },
  )

  const avatarColor = computed(() => (props.color === 'default' ? undefined : props.color))
</script>

<template>
  <div
    class="ui-empty-state d-flex flex-column align-center text-center"
    :class="compact ? 'py-4 px-4' : 'py-10 px-6'"
  >
    <UiAvatar
      class="mb-3"
      :color="avatarColor"
      rounded="circle"
      :size="compact ? 40 : 52"
      variant="soft"
    >
      <UiIcon :name="icon" :size="compact ? 20 : 24" />
    </UiAvatar>

    <div
      class="font-weight-semibold text-high-emphasis"
      :class="compact ? 'text-body-2' : 'text-subtitle-2'"
    >
      {{ title }}
    </div>

    <div
      v-if="description"
      class="text-caption text-medium-emphasis mt-1 ui-empty-state__description"
    >
      {{ description }}
    </div>

    <div
      v-if="$slots.actions || $slots.default"
      class="d-flex align-center justify-center flex-wrap ga-2 mt-4"
    >
      <slot name="actions">
        <slot />
      </slot>
    </div>
  </div>
</template>

<style scoped>
  .ui-empty-state__description {
    max-width: 440px;
  }
</style>
