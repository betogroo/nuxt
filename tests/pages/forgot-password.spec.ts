import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref, computed } from 'vue'
import ForgotPasswordPage from '~/pages/forgot-password.vue'

const { resetPasswordForEmailMock, routeRef } = vi.hoisted(() => ({
  resetPasswordForEmailMock: vi.fn(),
  routeRef: { query: {} as Record<string, string> },
}))

const formValues = ref<Record<string, string>>({ email: '' })

mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('useRoute', () => () => routeRef)
mockNuxtImport('useRequestURL', () => () => new URL('http://127.0.0.1:3000/forgot-password'))
mockNuxtImport('useAuth', () => () => ({
  resetPasswordForEmail: resetPasswordForEmailMock,
}))
mockNuxtImport('useZodForm', () => {
  return (_schema: unknown, initialValues?: Record<string, string>) => {
    formValues.value = { email: '', ...initialValues }
    return {
      errors: ref({}),
      defineField: (field: string) => [
        computed({
          get: () => formValues.value[field] || '',
          set: (val: string) => {
            formValues.value[field] = val
          },
        }),
        {},
      ],
      handleSubmit:
        (fn: (values: Record<string, string>) => Promise<void>) => async (e?: Event) => {
          if (e?.preventDefault) e.preventDefault()
          return await fn({ ...formValues.value })
        },
    }
  }
})

const stubs = {
  UiCard: { template: '<div><slot name="header" /><slot /></div>' },
  UiAlert: { template: '<div class="ui-alert"><slot /></div>' },
  UiIcon: { template: '<span />' },
  UiForm: {
    name: 'UiForm',
    emits: ['submit'],
    template: '<form @submit.prevent="$emit(\'submit\', $event)"><slot /></form>',
  },
  UiInput: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template:
      '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  UiButton: { template: '<button><slot /></button>' },
  NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
}

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routeRef.query = {}
    formValues.value = { email: '' }
  })

  it('pre-fills email from route query and submits reset request', async () => {
    routeRef.query = { email: 'admin@admin.com' }
    resetPasswordForEmailMock.mockResolvedValueOnce({ data: {}, error: null })

    const wrapper = mount(ForgotPasswordPage, { global: { stubs } })
    expect(formValues.value.email).toBe('admin@admin.com')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(resetPasswordForEmailMock).toHaveBeenCalledWith(
      'admin@admin.com',
      'http://127.0.0.1:3000/reset-password',
    )
    expect(wrapper.text()).toContain('Se o e-mail informado estiver cadastrado')
    wrapper.unmount()
  })

  it('shows error alert when resetPasswordForEmail fails', async () => {
    routeRef.query = { email: 'admin@admin.com' }
    resetPasswordForEmailMock.mockResolvedValueOnce({
      data: null,
      error: { message: 'Muitas tentativas. Aguarde um momento.' },
    })

    const wrapper = mount(ForgotPasswordPage, { global: { stubs } })
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Muitas tentativas. Aguarde um momento.')
    wrapper.unmount()
  })
})
