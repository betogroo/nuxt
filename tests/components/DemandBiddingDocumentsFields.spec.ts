import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import DemandBiddingDocumentsFields from '~/components/demands/DemandBiddingDocumentsFields.vue'

describe('DemandBiddingDocumentsFields', () => {
  const stubs = {
    UiRow: { template: '<div class="ui-row"><slot /></div>' },
    UiCol: { template: '<div class="ui-col"><slot /></div>' },
    UiInput: {
      props: ['modelValue', 'label', 'errorMessages', 'hint', 'placeholder'],
      emits: ['update:modelValue'],
      template: `
        <div class="ui-input-wrapper">
          <label>{{ label }}</label>
          <input
            :value="modelValue"
            :placeholder="placeholder"
            @input="$emit('update:modelValue', $event.target.value)"
          />
          <span v-if="errorMessages" class="error-msg">{{ errorMessages }}</span>
        </div>
      `,
    },
  }

  it('renders all 5 bidding document inputs and emits updates', async () => {
    const wrapper = mount(DemandBiddingDocumentsFields, {
      props: {
        dfdNumber: '00012/2026',
        reserveNoteNumber: '2026NR00045',
        etpNumber: '00008/2026',
        trNumber: '00015/2026',
        riskMatrixNumber: '00003/2026',
      },
      global: { stubs },
    })

    const inputs = wrapper.findAll('input')
    expect(inputs).toHaveLength(5)

    await inputs[0]!.setValue('00099/2026')
    await inputs[1]!.setValue('2026NR00088')
    await inputs[2]!.setValue('00007/2026')
    await inputs[3]!.setValue('00016/2026')
    await inputs[4]!.setValue('00004/2026')

    expect(wrapper.emitted('update:dfdNumber')?.[0]).toEqual(['00099/2026'])
    expect(wrapper.emitted('update:reserveNoteNumber')?.[0]).toEqual(['2026NR00088'])
    expect(wrapper.emitted('update:etpNumber')?.[0]).toEqual(['00007/2026'])
    expect(wrapper.emitted('update:trNumber')?.[0]).toEqual(['00016/2026'])
    expect(wrapper.emitted('update:riskMatrixNumber')?.[0]).toEqual(['00004/2026'])
  })

  it('displays validation error messages for fields', () => {
    const wrapper = mount(DemandBiddingDocumentsFields, {
      props: {
        errors: {
          dfd_number: 'DFD inválido',
          reserve_note_number: 'Nota de Reserva inválida',
        },
      },
      global: { stubs },
    })

    const text = wrapper.text()
    expect(text).toContain('DFD inválido')
    expect(text).toContain('Nota de Reserva inválida')
  })
})
