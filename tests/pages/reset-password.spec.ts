import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref, computed } from 'vue'
import ResetPasswordPage from '~/pages/reset-password.vue'

const { updatePasswordMock, waitForRecoverySessionMock, navigateToMock, routeRef } = vi.hoisted(
  () => ({
    updatePasswordMock: vi.fn(),
    waitForRecoverySessionMock: vi.fn(),
    navigateToMock: vi.fn(),
    routeRef: { query: {} as Record<string, string> },
  }),
)

const formValues = ref<Record<string, string>>({
  password: '',
  confirmPassword: '',
})

mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useHead', () => vi.fn())
mockNuxtImport('useRoute', () => () => routeRef)
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useAuth', () => () => ({
  updatePassword: updatePasswordMock,
  waitForRecoverySession: waitForRecoverySessionMock,
}))
mockNuxtImport('useZodForm', () => {
  return (_schema: unknown, initialValues?: Record<string, string>) => {
    formValues.value = { password: '', confirmPassword: '', ...initialValues }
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
      resetForm: () => {
        formValues.value = { password: '', confirmPassword: '' }
      },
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
  UiProgressCircular: { template: '<div class="spinner" />' },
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
  UiButton: {
    emits: ['click'],
    template: '<button @click="$emit(\'click\', $event)"><slot /></button>',
  },
  NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
}

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routeRef.query = {}
    formValues.value = { password: '', confirmPassword: '' }
  })

  it('displays invalid link state when recovery session is not available', async () => {
    waitForRecoverySessionMock.mockResolvedValueOnce(false)

    const wrapper = mount(ResetPasswordPage, { global: { stubs } })
    await flushPromises()

    expect(wrapper.text()).toContain('Este link de recuperação é inválido ou expirou')
    expect(wrapper.text()).toContain('Solicitar novo link')
    wrapper.unmount()
  })

  it('displays invalid link state immediately when URL has error query param', async () => {
    routeRef.query = { error: 'access_denied', error_code: 'otp_expired' }

    const wrapper = mount(ResetPasswordPage, { global: { stubs } })
    await flushPromises()

    expect(waitForRecoverySessionMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Este link de recuperação é inválido ou expirou')
    wrapper.unmount()
  })

  it('updates password and shows success confirmation when recovery session is valid', async () => {
    waitForRecoverySessionMock.mockResolvedValueOnce(true)
    updatePasswordMock.mockResolvedValueOnce({ data: { user: { id: 'u1' } }, error: null })

    const wrapper = mount(ResetPasswordPage, { global: { stubs } })
    await flushPromises()

    formValues.value.password = 'novaSenha123'
    formValues.value.confirmPassword = 'novaSenha123'

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(updatePasswordMock).toHaveBeenCalledWith('novaSenha123', {
      action: 'RESET_PASSWORD',
      description: 'O usuário redefiniu sua senha via link de recuperação.',
    })
    expect(wrapper.text()).toContain('Sua senha foi redefinida com sucesso!')
    wrapper.unmount()
  })

  it('shows error alert when updatePassword fails', async () => {
    waitForRecoverySessionMock.mockResolvedValueOnce(true)
    updatePasswordMock.mockResolvedValueOnce({
      data: null,
      error: { message: 'A nova senha deve ser diferente da anterior.' },
    })

    const wrapper = mount(ResetPasswordPage, { global: { stubs } })
    await flushPromises()

    formValues.value.password = 'novaSenha123'
    formValues.value.confirmPassword = 'novaSenha123'

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('A nova senha deve ser diferente da anterior.')
    wrapper.unmount()
  })
})
