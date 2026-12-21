<script setup lang="ts">
  import { useZodForm } from '~/composables/useZodForm'
  import { forgotPasswordSchema } from '~/schemas/forms/auth'
  import { APP_ROUTES } from '~/utils/routes'

  definePageMeta({ layout: 'auth' })
  useHead({ title: 'Esqueceu a senha?' })

  const route = useRoute()
  const { resetPasswordForEmail } = useAuth()

  const initialEmail = typeof route.query.email === 'string' ? route.query.email : ''

  const loading = ref(false)
  const errorMessage = ref('')
  const isEmailSent = ref(false)

  const { errors, defineField, handleSubmit } = useZodForm(forgotPasswordSchema, {
    email: initialEmail,
  })
  const [email, emailProps] = defineField('email')

  const handleRequestReset = handleSubmit(async (values) => {
    loading.value = true
    errorMessage.value = ''

    const requestUrl = useRequestURL()
    const { error } = await resetPasswordForEmail(
      values.email,
      `${requestUrl.origin}${APP_ROUTES.resetPassword}`,
    )

    if (error) {
      errorMessage.value = error.message
    } else {
      isEmailSent.value = true
    }

    loading.value = false
  })
</script>

<template>
  <UiCard class="w-100" rounded="xl">
    <template #header>
      <UiIcon class="mr-2" color="primary" name="lockReset" />
      <span class="text-subtitle-1 font-weight-bold">Recuperar senha</span>
    </template>

    <UiAlert v-if="errorMessage" class="mb-4" type="error" variant="soft">
      {{ errorMessage }}
    </UiAlert>

    <template v-if="!isEmailSent">
      <p class="text-body-2 text-medium-emphasis mb-5">
        Informe o e-mail cadastrado na sua conta. Enviaremos um link para você criar uma nova senha.
      </p>

      <UiForm @submit.prevent="handleRequestReset">
        <UiInput
          v-model="email"
          v-bind="emailProps"
          :error-messages="errors.email"
          label="E-mail"
          prepend-inner-icon="emailAlt"
          type="email"
        />

        <UiButton
          block
          color="primary"
          :loading="loading"
          rounded="lg"
          size="lg"
          type="submit"
          variant="solid"
        >
          Enviar link de recuperação
        </UiButton>
      </UiForm>
    </template>

    <template v-else>
      <UiAlert class="mb-5" type="success" variant="soft">
        Se o e-mail informado estiver cadastrado, você receberá um link para redefinir sua senha em
        instantes. Verifique sua caixa de entrada e a pasta de spam.
      </UiAlert>

      <UiButton
        block
        color="primary"
        rounded="lg"
        size="lg"
        variant="outline"
        @click="isEmailSent = false"
      >
        Enviar para outro e-mail
      </UiButton>
    </template>

    <p class="text-center text-body-2 text-medium-emphasis mt-5 mb-0">
      Lembrou sua senha?
      <NuxtLink class="text-primary font-weight-medium text-decoration-none" :to="APP_ROUTES.login">
        Voltar para o login
      </NuxtLink>
    </p>
  </UiCard>
</template>
