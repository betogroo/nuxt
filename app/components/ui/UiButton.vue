<script setup lang="ts">
  import { computed, useAttrs, useSlots } from 'vue'
  import { iconMap, type IconName } from './icons'
  import type { UiVariant, UiColor, UiSize, UiRounded } from '~/types/ui'

  defineOptions({ inheritAttrs: false })

  const props = defineProps<{
    color?: UiColor
    variant?: UiVariant
    size?: UiSize
    icon?: IconName | string | boolean
    rounded?: UiRounded
    disabled?: boolean
    tooltip?: string
    tooltipLocation?: 'top' | 'bottom' | 'start' | 'end' | 'left' | 'right'
  }>()

  const attrs = useAttrs()
  const slots = useSlots()

  const hasDefaultSlot = computed(() => Boolean(slots.default))

  const mappedIcon = computed(() => {
    if (typeof props.icon === 'string' && props.icon in iconMap) {
      return iconMap[props.icon as IconName]
    }
    return props.icon
  })

  const isIconButton = computed(() => {
    if (props.icon === true) return true
    if (props.icon && !hasDefaultSlot.value) return mappedIcon.value
    return false
  })

  const vuetifySize = computed(() => {
    const map: Record<UiSize, string> = {
      xs: 'x-small',
      'x-small': 'x-small',
      sm: 'small',
      small: 'small',
      md: 'default',
      default: 'default',
      lg: 'large',
      large: 'large',
      xl: 'x-large',
      'x-large': 'x-large',
    }
    return props.size ? map[props.size] || props.size : 'default'
  })

  const vuetifyVariant = computed(() => {
    const map: Record<UiVariant, string> = {
      solid: 'flat',
      flat: 'flat',
      elevated: 'elevated',
      outline: 'outlined',
      outlined: 'outlined',
      ghost: 'text',
      text: 'text',
      plain: 'plain',
      soft: 'tonal',
      tonal: 'tonal',
    }
    const defaultVariant = props.icon ? 'ghost' : 'soft'
    return props.variant ? map[props.variant] || props.variant : map[defaultVariant]
  })

  const vuetifyRounded = computed(() => {
    const r = props.rounded || 'lg'
    return r === 'none' ? '0' : r
  })

  const mappedAttrs = computed(() => {
    const newAttrs: Record<string, unknown> = { ...attrs }
    const iconProps = ['prepend-icon', 'append-icon', 'prependIcon', 'appendIcon']

    for (const prop of iconProps) {
      if (typeof newAttrs[prop] === 'string' && newAttrs[prop] in iconMap) {
        newAttrs[prop] = iconMap[newAttrs[prop] as IconName]
      }
    }

    if (
      typeof props.icon === 'string' &&
      hasDefaultSlot.value &&
      !newAttrs['prepend-icon'] &&
      !newAttrs.prependIcon
    ) {
      newAttrs['prepend-icon'] = mappedIcon.value
    }

    if (isIconButton.value && !newAttrs['aria-label'] && !newAttrs.ariaLabel) {
      const fallbackLabel =
        props.tooltip || (typeof newAttrs.title === 'string' ? newAttrs.title : undefined)
      if (fallbackLabel) {
        newAttrs['aria-label'] = fallbackLabel
      }
    }

    return newAttrs
  })
</script>

<template>
  <UiTooltip v-if="tooltip" :disabled="disabled" :location="tooltipLocation" :text="tooltip">
    <template #activator="{ props: tooltipActivatorProps }">
      <v-btn
        :color="color || 'primary'"
        :disabled="disabled"
        :icon="isIconButton"
        :rounded="vuetifyRounded"
        :size="vuetifySize"
        :variant="vuetifyVariant"
        v-bind="{ ...tooltipActivatorProps, ...mappedAttrs }"
      >
        <template v-for="(_, name) in $slots" #[name]="slotData">
          <slot :name="name" v-bind="slotData || {}" />
        </template>
      </v-btn>
    </template>
  </UiTooltip>
  <v-btn
    v-else
    :color="color || 'primary'"
    :disabled="disabled"
    :icon="isIconButton"
    :rounded="vuetifyRounded"
    :size="vuetifySize"
    :variant="vuetifyVariant"
    v-bind="mappedAttrs"
  >
    <template v-for="(_, name) in $slots" #[name]="slotData">
      <slot :name="name" v-bind="slotData || {}" />
    </template>
  </v-btn>
</template>
