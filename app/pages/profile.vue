<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { useZodForm } from '~/composables/useZodForm'
  import { profileFormSchema, type ProfileFormInput } from '~/schemas/forms/profile'
  import { changePasswordSchema, type ChangePasswordInput } from '~/schemas/forms/auth'
  import UiFileInput from '~/components/ui/UiFileInput.vue'

  useHead({ title: 'Meu Perfil' })

  // Proteção básica: apenas usuários logados
  definePageMeta({
    icon: 'userProfile',
    middleware: [
      function () {
        const { user } = useAuth()
        if (!user.value) return navigateTo('/login')
      },
    ],
  })

  const { user, changePassword } = useAuth()
  const { profile, updateProfile, uploadAvatar, removeAvatar } = useProfile()
  const { logAction } = useLogger()

  const { isSaving, error: saveError, run: runSave } = useSaveState()
  const saveMessage = ref('')

  // Estado do formulário de alteração de senha
  const {
    isSaving: isSavingPassword,
    error: passwordSaveError,
    run: runPasswordSave,
  } = useSaveState()
  const passwordSaveMessage = ref('')
  const showCurrentPassword = ref(false)
  const showNewPassword = ref(false)
  const showConfirmPassword = ref(false)

  const {
    errors: passwordErrors,
    defineField: definePasswordField,
    handleSubmit: handlePasswordSubmit,
    resetForm: resetPasswordForm,
  } = useZodForm(changePasswordSchema, {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [currentPassword, currentPasswordProps] = definePasswordField('currentPassword')
  const [newPassword, newPasswordProps] = definePasswordField('newPassword')
  const [confirmPassword, confirmPasswordProps] = definePasswordField('confirmPassword')

  const saveNewPassword = handlePasswordSubmit(async (values: ChangePasswordInput) => {
    passwordSaveMessage.value = ''
    await runPasswordSave(
      async () => {
        const { error } = await changePassword(values.currentPassword, values.newPassword)
        if (error) {
          throw error
        }
        resetPasswordForm()
        passwordSaveMessage.value = 'Senha alterada com sucesso!'
      },
      {
        formatError: (error) =>
          error instanceof Error ? error.message : 'Erro ao alterar a senha.',
      },
    )
  })

  // Avatar local file state
  const {
    file: selectedFile,
    previewUrl,
    select: selectPreviewFile,
    clear: clearPreviewFile,
  } = useFilePreview()
  const fileError = ref('')
  const isPhotoRemoved = ref(false)

  // Campos do formulário clonados do perfil
  const { errors, defineField, handleSubmit, resetForm } = useZodForm(profileFormSchema, {
    name: '',
    avatar_url: '',
  })
  const [name, nameProps] = defineField('name')
  const [avatarUrl] = defineField('avatar_url')

  watch(
    () => profile.value,
    (newProfile) => {
      if (newProfile) {
        resetForm({
          values: { name: newProfile.name || '', avatar_url: newProfile.avatar_url || '' },
        })
        isPhotoRemoved.value = false
        clearPreviewFile()
      }
    },
    { immediate: true },
  )

  const effectiveAvatarUrl = computed(() => {
    if (isPhotoRemoved.value) return ''
    if (previewUrl.value) return previewUrl.value
    return avatarUrl.value || ''
  })

  const onFileSelected = (val: File | File[] | null) => {
    const file = Array.isArray(val) ? val[0] : val
    fileError.value = ''

    if (file instanceof File) {
      const MAX_SIZE = 5 * 1024 * 1024
      if (file.size > MAX_SIZE) {
        fileError.value = 'A imagem selecionada deve ter no máximo 5MB.'
        return
      }

      const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']
      if (!allowedTypes.includes(file.type)) {
        fileError.value = 'Formato inválido. Use imagens PNG, JPG, WEBP ou GIF.'
        return
      }

      selectPreviewFile(file)
      isPhotoRemoved.value = false
    } else {
      clearPreviewFile()
    }
  }

  const handleClearPhoto = () => {
    clearPreviewFile()
    isPhotoRemoved.value = true
    avatarUrl.value = ''
  }

  const saveProfile = handleSubmit(async (values: ProfileFormInput) => {
    if (!profile.value) return
    saveMessage.value = ''
    await runSave(
      async () => {
        let finalAvatarUrl: string | null = values.avatar_url || null

        if (selectedFile.value) {
          finalAvatarUrl = await uploadAvatar(selectedFile.value)
        } else if (isPhotoRemoved.value) {
          await removeAvatar()
          finalAvatarUrl = null
        }

        await updateProfile({
          name: values.name,
          avatar_url: finalAvatarUrl,
        })

        clearPreviewFile()
        isPhotoRemoved.value = false

        saveMessage.value = 'Perfil atualizado com sucesso!'
        await logAction(
          'UPDATE_PROFILE',
          'O usuário atualizou seus dados de perfil.',
          user.value?.id,
        )
      },
      {
        formatError: (error) =>
          'Erro ao salvar o perfil: ' + (error instanceof Error ? error.message : String(error)),
      },
    )
  })

  const roleLabel: Record<string, string> = {
    admin: 'Administrador',
    uge: 'UGE',
    iirgd: 'IIRGD',
    user: 'Usuário',
    'admin-election': 'Administrador de Eleições',
    'manager-election': 'Gestor de Eleições',
    'user-election': 'Eleitor',
  }

  const userInitial = computed(() => {
    const nameStr = name.value || profile.value?.name || user.value?.email || 'U'
    return nameStr.charAt(0).toUpperCase()
  })
</script>

<template>
  <div>
    <UiPageHeader subtitle="Gerencie suas informações de conta" title="Meu Perfil" />

    <UiRow justify="center">
      <UiCol cols="12" lg="6" md="8">
        <UiCard>
          <template #header>
            <UiIcon class="mr-2" color="primary" name="userProfile" />
            Informações Pessoais
          </template>

          <UiAlert v-if="saveMessage" class="mb-5" closable type="success" variant="soft">
            {{ saveMessage }}
          </UiAlert>

          <UiAlert v-if="saveError" class="mb-5" closable type="error" variant="soft">
            {{ saveError }}
          </UiAlert>

          <!-- Avatar + Info do usuário com Ações de Foto -->
          <div
            class="d-flex flex-column flex-sm-row align-center ga-5 mb-6 pa-5 rounded-xl bg-surface-variant border"
          >
            <div class="position-relative">
              <UiAvatar color="primary" size="96" variant="soft">
                <UiImg
                  v-if="effectiveAvatarUrl"
                  :alt="profile?.name || 'Foto do perfil'"
                  class="rounded-circle"
                  cover
                  :src="effectiveAvatarUrl"
                />
                <span v-else class="text-h4 font-weight-bold">{{ userInitial }}</span>
              </UiAvatar>
            </div>

            <div class="flex-grow-1 text-center text-sm-left min-width-0">
              <div class="text-subtitle-1 font-weight-bold text-truncate">
                {{ profile?.name || 'Sem nome definido' }}
              </div>
              <div class="text-body-2 text-medium-emphasis text-truncate">{{ user?.email }}</div>
              <div class="d-flex align-center justify-center justify-sm-start ga-2 mt-2 flex-wrap">
                <UiChip v-if="profile?.role" color="primary" label size="xs" variant="soft">
                  {{ roleLabel[profile.role] || profile.role.toUpperCase() }}
                </UiChip>
                <UiChip v-if="selectedFile" color="success" label size="xs" variant="soft">
                  <UiIcon class="mr-1" name="check" size="12" />
                  Nova foto selecionada
                </UiChip>
                <UiChip v-else-if="isPhotoRemoved" color="warning" label size="xs" variant="soft">
                  Foto será removida
                </UiChip>
              </div>

              <!-- Ação de Limpeza da Foto -->
              <div
                v-if="effectiveAvatarUrl"
                class="d-flex align-center justify-center justify-sm-start ga-2 mt-3"
              >
                <UiButton
                  color="error"
                  prepend-icon="delete"
                  size="xs"
                  type="button"
                  variant="tonal"
                  @click="handleClearPhoto"
                >
                  Remover Foto
                </UiButton>
              </div>
            </div>
          </div>

          <UiForm @submit.prevent="saveProfile">
            <!-- Upload de Foto de Perfil (Supabase Storage) -->
            <div class="mb-4">
              <UiFileInput
                accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
                clearable
                :error-messages="fileError ? [fileError] : []"
                label="Alterar Foto de Perfil (Upload)"
                :model-value="selectedFile"
                placeholder="Selecione uma imagem do computador..."
                prepend-icon="upload"
                variant="outline"
                @update:model-value="onFileSelected"
              />
              <div class="text-caption text-medium-emphasis mt-1">
                Formatos aceitos: PNG, JPG, WEBP, GIF (Máx: 5MB). Armazenado de forma privada no
                Supabase Storage.
              </div>
            </div>

            <!-- Campos Editáveis -->
            <UiInput
              v-model="name"
              v-bind="nameProps"
              :error-messages="errors.name"
              label="Nome Completo"
              prepend-inner-icon="userOutline"
            />

            <!-- Campos Somente Leitura -->
            <UiDivider class="my-5" />
            <div class="text-caption text-medium-emphasis font-weight-bold text-uppercase mb-3">
              Informações da Conta (somente leitura)
            </div>

            <UiInput
              disabled
              label="E-mail"
              :model-value="user?.email"
              prepend-inner-icon="emailAlt"
              readonly
            />

            <UiRow>
              <UiCol cols="12" sm="6">
                <UiInput
                  disabled
                  label="Cargo (Role)"
                  :model-value="
                    profile?.role ? roleLabel[profile.role] || profile.role.toUpperCase() : ''
                  "
                  prepend-inner-icon="shieldUser"
                  readonly
                />
              </UiCol>
              <UiCol cols="12" sm="6">
                <UiInput
                  disabled
                  label="Membro Desde"
                  :model-value="
                    profile?.created_at
                      ? new Date(profile.created_at).toLocaleDateString('pt-BR')
                      : ''
                  "
                  prepend-inner-icon="calendarOutline"
                  readonly
                />
              </UiCol>
            </UiRow>

            <div class="d-flex justify-end mt-2">
              <UiButton
                color="primary"
                :loading="isSaving"
                prepend-icon="save"
                size="lg"
                type="submit"
                variant="solid"
              >
                Salvar Alterações
              </UiButton>
            </div>
          </UiForm>
        </UiCard>

        <!-- Alterar Senha -->
        <UiCard class="mt-6">
          <template #header>
            <UiIcon class="mr-2" color="primary" name="lockReset" />
            Alterar Senha
          </template>

          <UiAlert v-if="passwordSaveMessage" class="mb-5" closable type="success" variant="soft">
            {{ passwordSaveMessage }}
          </UiAlert>

          <UiAlert v-if="passwordSaveError" class="mb-5" closable type="error" variant="soft">
            {{ passwordSaveError }}
          </UiAlert>

          <UiForm data-testid="change-password-form" @submit.prevent="saveNewPassword">
            <UiInput
              v-model="currentPassword"
              v-bind="currentPasswordProps"
              :append-inner-icon="showCurrentPassword ? 'eyeOff' : 'eye'"
              :error-messages="passwordErrors.currentPassword"
              label="Senha atual"
              prepend-inner-icon="lock"
              :type="showCurrentPassword ? 'text' : 'password'"
              @click:append-inner="showCurrentPassword = !showCurrentPassword"
            />

            <UiInput
              v-model="newPassword"
              v-bind="newPasswordProps"
              :append-inner-icon="showNewPassword ? 'eyeOff' : 'eye'"
              :error-messages="passwordErrors.newPassword"
              hint="Mínimo de 6 caracteres"
              label="Nova senha"
              prepend-inner-icon="lock"
              :type="showNewPassword ? 'text' : 'password'"
              @click:append-inner="showNewPassword = !showNewPassword"
            />

            <UiInput
              v-model="confirmPassword"
              v-bind="confirmPasswordProps"
              :append-inner-icon="showConfirmPassword ? 'eyeOff' : 'eye'"
              :error-messages="passwordErrors.confirmPassword"
              label="Confirmar nova senha"
              prepend-inner-icon="lock"
              :type="showConfirmPassword ? 'text' : 'password'"
              @click:append-inner="showConfirmPassword = !showConfirmPassword"
            />

            <div class="d-flex justify-end mt-2">
              <UiButton
                color="primary"
                :loading="isSavingPassword"
                prepend-icon="lock"
                size="lg"
                type="submit"
                variant="solid"
              >
                Alterar Senha
              </UiButton>
            </div>
          </UiForm>
        </UiCard>
      </UiCol>
    </UiRow>
  </div>
</template>
