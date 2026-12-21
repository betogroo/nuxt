<script setup lang="ts">
  import { useZodForm } from '~/composables/useZodForm'
  import { resetPasswordSchema } from '~/schemas/forms/auth'
  import { APP_ROUTES } from '~/utils/routes'

  definePageMeta({ layout: 'auth' })
  useHead({ title: 'Redefinir Senha' })

  const route = useRoute()
  const { updatePassword, waitForRecoverySession } = useAuth()

  const isCheckingSession = ref(true)
  const isInvalidLink = ref(false)
  const isPasswordReset = ref(false)
  const isSaving = ref(false)
  const errorMessage = ref('')

  const showPassword = ref(false)
  const showConfirmPassword = ref(false)

  const { errors, defineField, handleSubmit, resetForm } = useZodForm(resetPasswordSchema, {
    password: '',
    confirmPassword: '',
  })
  const [password, passwordProps] = defineField('password')
  const [confirmPassword, confirmPasswordProps] = defineField('confirmPassword')

  const hasUrlError = (): boolean => {
    if (route.query.error || route.query.error_code) {
      return true
    }
    if (import.meta.client && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      if (hashParams.get('error') || hashParams.get('error_code')) {
        return true
      }
    }
    return false
  }

  onMounted(async () => {
    if (hasUrlError()) {
      isInvalidLink.value = true
      isCheckingSession.value = false
      return
    }

    const hasSession = await waitForRecoverySession()
    isInvalidLink.value = !hasSession
    isCheckingSession.value = false
  })

  const handleResetPassword = handleSubmit(async (values) => {
    isSaving.value = true
    errorMessage.value = ''

    const { error } = await updatePassword(values.password, {
      action: 'RESET_PASSWORD',
      description: 'O usuário redefiniu sua senha via link de recuperação.',
    })

    if (error) {
      errorMessage.value = error.message
    } else {
      resetForm()
      isPasswordReset.value = true
    }

    isSaving.value = false
  })

  const goToHome = async () => {
    await navigateTo(APP_ROUTES.home, { replace: true })
  }
</script>

<template>
  <UiCard class="w-100" rounded="xl">
    <template #header>
      <UiIcon class="mr-2" color="primary" name="lockReset" />
      <span class="text-subtitle-1 font-weight-bold">Redefinir senha</span>
    </template>

    <!-- Validando sessão de recuperação -->
    <div v-if="isCheckingSession" class="d-flex flex-column align-center py-6">
      <UiProgressCircular class="mb-3" color="primary" indeterminate />
      <p class="text-body-2 text-medium-emphasis mb-0">Validando link de recuperação...</p>
    </div>

    <!-- Link inválido ou expirado -->
    <template v-else-if="isInvalidLink">
      <UiAlert class="mb-5" type="error" variant="soft">
        Este link de recuperação é inválido ou expirou. Solicite um novo link para redefinir sua
        senha.
      </UiAlert>

      <UiButton
        block
        color="primary"
        rounded="lg"
        size="lg"
        :to="APP_ROUTES.forgotPassword"
        variant="solid"
      >
        Solicitar novo link
      </UiButton>

      <p class="text-center text-body-2 text-medium-emphasis mt-5 mb-0">
        <NuxtLink
          class="text-primary font-weight-medium text-decoration-none"
          :to="APP_ROUTES.login"
        >
          Voltar para o login
        </NuxtLink>
      </p>
    </template>

    <!-- Senha redefinida com sucesso -->
    <template v-else-if="isPasswordReset">
      <UiAlert class="mb-5" type="success" variant="soft">
        Sua senha foi redefinida com sucesso! Você já pode acessar o sistema com sua nova senha.
      </UiAlert>

      <UiButton block color="primary" rounded="lg" size="lg" variant="solid" @click="goToHome">
        Acessar o sistema
      </UiButton>
    </template>

    <!-- Formulário de nova senha -->
    <template v-else>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Digite sua nova senha abaixo. Ela deve conter no mínimo 6 caracteres.
      </p>

      <UiAlert v-if="errorMessage" class="mb-4" type="error" variant="soft">
        {{ errorMessage }}
      </UiAlert>

      <UiForm @submit.prevent="handleResetPassword">
        <UiInput
          v-model="password"
          v-bind="passwordProps"
          :append-inner-icon="showPassword ? 'eyeOff' : 'eye'"
          :error-messages="errors.password"
          label="Nova senha"
          prepend-inner-icon="lock"
          :type="showPassword ? 'text' : 'password'"
          @click:append-inner="showPassword = !showPassword"
        />

        <UiInput
          v-model="confirmPassword"
          v-bind="confirmPasswordProps"
          :append-inner-icon="showConfirmPassword ? 'eyeOff' : 'eye'"
          :error-messages="errors.confirmPassword"
          label="Confirmar nova senha"
          prepend-inner-icon="lock"
          :type="showConfirmPassword ? 'text' : 'password'"
          @click:append-inner="showConfirmPassword = !showConfirmPassword"
        />

        <UiButton
          block
          color="primary"
          :loading="isSaving"
          rounded="lg"
          size="lg"
          type="submit"
          variant="solid"
        >
          Salvar nova senha
        </UiButton>
      </UiForm>
    </template>
  </UiCard>
</template>
