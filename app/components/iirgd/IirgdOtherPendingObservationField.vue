<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION } from '~/constants/iirgd-status'

  const props = withDefaults(
    defineProps<{
      isOtherPending: boolean
      label?: string
      hint?: string
      placeholder?: string
      errorMessages?: string | string[]
      rows?: number
      resetKey?: string | number | boolean | null
    }>(),
    {
      label: 'Observação',
      hint: '',
      placeholder: '',
      errorMessages: undefined,
      rows: 3,
      resetKey: null,
    },
  )

  const observation = defineModel<string>({ default: '' })

  const useCustomObservation = ref(false)

  const isDefaultObservation = (value: string): boolean => {
    return value.trim().toLowerCase() === IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION.toLowerCase()
  }

  const syncStateForOtherPending = () => {
    if (!props.isOtherPending) {
      useCustomObservation.value = false
      return
    }

    const current = (observation.value || '').trim()
    if (current.length > 0 && !isDefaultObservation(current)) {
      useCustomObservation.value = true
    } else {
      useCustomObservation.value = false
      observation.value = IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION
    }
  }

  watch([() => props.isOtherPending, () => props.resetKey], syncStateForOtherPending, {
    immediate: true,
  })

  const handleToggleCustom = (checked: boolean) => {
    useCustomObservation.value = checked
    if (checked) {
      if (isDefaultObservation(observation.value || '')) {
        observation.value = ''
      }
    } else {
      observation.value = IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION
    }
  }
</script>

<template>
  <div>
    <template v-if="isOtherPending">
      <UiCheckbox
        class="mb-2"
        hide-details
        label="Não é pendência na Receita Federal (informar observação personalizada)"
        :model-value="useCustomObservation"
        size="sm"
        @update:model-value="handleToggleCustom(Boolean($event))"
      />

      <UiTextarea
        v-model="observation"
        :error-messages="errorMessages"
        :hint="
          useCustomObservation
            ? 'Obrigatório. Descreva o motivo da pendência.'
            : 'Observação padrão aplicada automaticamente. Marque a opção acima caso não seja pendência na Receita Federal.'
        "
        :label="useCustomObservation ? `${label} *` : label"
        persistent-hint
        :placeholder="useCustomObservation ? 'Descreva o motivo da pendência...' : ''"
        :readonly="!useCustomObservation"
        rounded="lg"
        :rows="rows"
        variant="outline"
      />
    </template>

    <UiTextarea
      v-else
      v-model="observation"
      :error-messages="errorMessages"
      :hint="hint || undefined"
      :label="label"
      :persistent-hint="Boolean(hint)"
      :placeholder="placeholder"
      rounded="lg"
      :rows="rows"
      variant="outline"
    />
  </div>
</template>
