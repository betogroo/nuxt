import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import IirgdOtherPendingObservationField from '~/components/iirgd/IirgdOtherPendingObservationField.vue'
import { IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION } from '~/constants/iirgd-status'

const stubs = {
  UiCheckbox: {
    name: 'UiCheckbox',
    props: ['modelValue', 'label'],
    emits: ['update:modelValue'],
    template:
      '<label><input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />{{ label }}</label>',
  },
  UiTextarea: {
    name: 'UiTextarea',
    props: ['modelValue', 'readonly', 'label', 'hint', 'placeholder', 'errorMessages'],
    emits: ['update:modelValue'],
    template:
      '<textarea :value="modelValue" :readonly="readonly" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
}

describe('IirgdOtherPendingObservationField', () => {
  it('sets default "Aguardando Receita Federal" observation and keeps textarea readonly when isOtherPending is true', async () => {
    const wrapper = mount(IirgdOtherPendingObservationField, {
      props: {
        isOtherPending: true,
        modelValue: '',
      },
      global: { stubs },
    })

    await nextTick()

    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toBeTruthy()
    expect(emitted?.[0]?.[0]).toBe(IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION)
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).readOnly).toBe(true)
  })

  it('clears default text and unlocks textarea when user checks custom observation', async () => {
    const wrapper = mount(IirgdOtherPendingObservationField, {
      props: {
        isOtherPending: true,
        modelValue: IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION,
      },
      global: { stubs },
    })

    await nextTick()
    const checkbox = wrapper.find('input[type="checkbox"]')
    await checkbox.setValue(true)
    await nextTick()

    const emitted = wrapper.emitted('update:modelValue') || []
    expect(emitted[emitted.length - 1]?.[0]).toBe('')
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).readOnly).toBe(false)

    await checkbox.setValue(false)
    await nextTick()
    const emittedAfterUncheck = wrapper.emitted('update:modelValue') || []
    expect(emittedAfterUncheck[emittedAfterUncheck.length - 1]?.[0]).toBe(
      IIRGD_DEFAULT_OTHER_PENDING_OBSERVATION,
    )
  })

  it('preserves existing custom observation and starts with checkbox checked', async () => {
    const wrapper = mount(IirgdOtherPendingObservationField, {
      props: {
        isOtherPending: true,
        modelValue: 'Divergência na certidão de nascimento',
      },
      global: { stubs },
    })

    await nextTick()

    expect((wrapper.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(true)
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).readOnly).toBe(false)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('renders plain textarea without checkbox when isOtherPending is false', () => {
    const wrapper = mount(IirgdOtherPendingObservationField, {
      props: {
        isOtherPending: false,
        modelValue: 'Observação comum',
      },
      global: { stubs },
    })

    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false)
    expect(wrapper.find('textarea').exists()).toBe(true)
  })
})
