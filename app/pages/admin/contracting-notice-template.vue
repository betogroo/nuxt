<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue'
  import { useFormModal } from '~/composables/useFormModal'
  import { useSystemSettings } from '~/composables/useSystemSettings'
  import { useToast } from '~/composables/useToast'
  import {
    CONTRACTING_NOTICE_TEMPLATE_VARIABLES,
    DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES,
  } from '~/constants/contracting-notice-default-template'
  import { CONTRACTING_NOTICE_SECTIONS } from '~/constants/contracting-notice-sections'
  import { APP_ROUTES } from '~/utils/routes'

  definePageMeta({
    middleware: ['admin'],
  })

  useHead({ title: 'Minuta Padrão do Aviso de Contratação Direta' })

  const toast = useToast()
  const {
    fetchContractingNoticeDefaultTemplate,
    saveContractingNoticeDefaultTemplate,
    resetContractingNoticeDefaultTemplate,
  } = useSystemSettings()

  const isLoading = ref(true)
  const { isSaving, run: runSave } = useSaveState()
  const draftTemplates = ref<Record<string, string>>({})

  const syncDraftFromSaved = (saved: Record<string, string>) => {
    const next: Record<string, string> = {}
    for (const sec of CONTRACTING_NOTICE_SECTIONS) {
      next[sec.key] = saved[sec.key] || DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[sec.key] || ''
      const afterKey = `${sec.key}__after_table`
      if (DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[afterKey]) {
        next[afterKey] =
          saved[afterKey] || DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[afterKey] || ''
      }
    }
    draftTemplates.value = next
  }

  onMounted(async () => {
    isLoading.value = true
    try {
      const loaded = await fetchContractingNoticeDefaultTemplate()
      syncDraftFromSaved(loaded)
    } finally {
      isLoading.value = false
    }
  })

  const isSectionCustomized = (key: string) => {
    const current = (draftTemplates.value[key] || '').trim()
    const builtin = (DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[key] || '').trim()
    return current !== builtin
  }

  const customizedCount = computed(() => {
    return Object.keys(DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES).filter((k) =>
      isSectionCustomized(k),
    ).length
  })

  const buildTemplatesPayload = (): Record<string, string> => {
    const payload: Record<string, string> = {}
    for (const [key, builtin] of Object.entries(DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES)) {
      const val = (draftTemplates.value[key] || '').trim()
      if (val && val !== builtin.trim()) {
        payload[key] = val
      }
    }
    return payload
  }

  const handleSave = async () => {
    await runSave(
      async () => {
        const saved = await saveContractingNoticeDefaultTemplate(buildTemplatesPayload())
        syncDraftFromSaved(saved)
        toast.success('Minuta padrão do Aviso de Contratação salva com sucesso!')
      },
      {
        formatError: (err) => (err instanceof Error ? err.message : String(err)),
        onError: (_err, msg) => toast.error(`Erro ao salvar minuta: ${msg}`),
      },
    )
  }

  const restoreSection = (key: string) => {
    draftTemplates.value[key] = DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[key] || ''
    const afterKey = `${key}__after_table`
    if (DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[afterKey]) {
      draftTemplates.value[afterKey] = DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[afterKey] || ''
    }
  }

  const resetAllModal = useFormModal()
  const handleResetAll = async () => {
    await resetAllModal.executeSave(async () => {
      const reset = await resetContractingNoticeDefaultTemplate()
      syncDraftFromSaved(reset)
      toast.success('Minuta padrão do Aviso de Contratação restaurada para o texto original!')
    })
  }

  const copyVariable = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token)
      toast.success(`Variável ${token} copiada!`)
    } catch {
      toast.info(`Use a variável ${token} no texto da seção.`)
    }
  }
</script>

<template>
  <UiContainer class="py-6">
    <div class="d-flex justify-space-between align-center flex-wrap ga-3 mb-6">
      <div class="d-flex align-center ga-3">
        <UiButton
          icon="arrowLeft"
          size="sm"
          :to="APP_ROUTES.contractingNotices.index"
          tooltip="Voltar"
          variant="ghost"
        />
        <div>
          <h1 class="text-h4 font-weight-bold">Minuta Padrão do Aviso de Contratação Direta</h1>
          <p class="text-body-2 text-grey mt-1">
            Ajuste os textos padrão utilizados na geração de todos os Avisos de Contratação Direta
          </p>
        </div>
      </div>

      <div class="d-flex ga-2 flex-wrap">
        <UiButton
          color="warning"
          data-testid="btn-reset-all-contracting-notice-template"
          :disabled="isSaving || isLoading"
          size="sm"
          variant="outline"
          @click="resetAllModal.openAdd()"
        >
          Restaurar Tudo
        </UiButton>
        <UiButton
          color="primary"
          data-testid="btn-save-contracting-notice-template"
          :loading="isSaving"
          prepend-icon="check"
          size="sm"
          @click="handleSave"
        >
          Salvar Minuta ({{ customizedCount }} customizada(s))
        </UiButton>
      </div>
    </div>

    <UiCard class="pa-4 mb-6" elevation="1" variant="outline">
      <div class="text-subtitle-2 font-weight-bold mb-1">
        Variáveis Dinâmicas Disponíveis (clique para copiar)
      </div>
      <div class="text-caption text-grey mb-3">
        Insira estas tags no texto para preencher automaticamente dados da demanda ou do usuário.
      </div>
      <div class="d-flex flex-wrap ga-2">
        <UiChip
          v-for="item in CONTRACTING_NOTICE_TEMPLATE_VARIABLES"
          :key="item.token"
          class="cursor-pointer"
          color="primary"
          size="sm"
          :title="item.description"
          variant="soft"
          @click="copyVariable(item.token)"
        >
          <strong>{{ item.token }}</strong> — {{ item.label }}
        </UiChip>
      </div>
    </UiCard>

    <div v-if="isLoading" class="py-12 text-center">
      <UiProgressCircular indeterminate />
    </div>

    <div v-else class="d-flex flex-column ga-4">
      <UiCard
        v-for="sec in CONTRACTING_NOTICE_SECTIONS"
        :key="sec.key"
        class="pa-4"
        :data-testid="`contracting-notice-template-section-${sec.number}`"
        elevation="1"
        variant="outline"
      >
        <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-3">
          <div class="d-flex align-center ga-2 flex-wrap">
            <span class="text-subtitle-1 font-weight-bold">{{ sec.title }}</span>
            <UiChip
              :color="
                isSectionCustomized(sec.key) ||
                (DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[`${sec.key}__after_table`] &&
                  isSectionCustomized(`${sec.key}__after_table`))
                  ? 'primary'
                  : 'default'
              "
              size="xs"
              variant="soft"
            >
              {{
                isSectionCustomized(sec.key) ||
                (DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[`${sec.key}__after_table`] &&
                  isSectionCustomized(`${sec.key}__after_table`))
                  ? 'Customizada'
                  : 'Padrão'
              }}
            </UiChip>
          </div>

          <UiButton
            v-if="
              isSectionCustomized(sec.key) ||
              (DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[`${sec.key}__after_table`] &&
                isSectionCustomized(`${sec.key}__after_table`))
            "
            color="warning"
            :data-testid="`btn-restore-contracting-notice-section-${sec.number}`"
            size="xs"
            variant="ghost"
            @click="restoreSection(sec.key)"
          >
            Restaurar Padrão da Seção
          </UiButton>
        </div>

        <UiTextarea
          v-model="draftTemplates[sec.key]"
          :data-testid="`textarea-contracting-notice-template-${sec.key}`"
          hint="Separe parágrafos com uma linha em branco"
          label="Texto da Seção"
          rows="4"
        />

        <UiTextarea
          v-if="
            DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES[`${sec.key}__after_table`] !== undefined
          "
          v-model="draftTemplates[`${sec.key}__after_table`]"
          class="mt-3"
          hint="Texto exibido logo após a tabela desta seção"
          label="Texto Pós-Tabela"
          rows="4"
        />
      </UiCard>
    </div>

    <UiModal
      v-model="resetAllModal.isOpen.value"
      max-width="460px"
      title="Restaurar Minuta Original"
      transparent-header
    >
      <p class="text-body-2">
        Tem certeza que deseja descartar todas as customizações e restaurar a minuta padrão do Aviso
        de Contratação Direta?
      </p>
      <template #actions>
        <UiButton
          :disabled="resetAllModal.isSaving.value"
          variant="ghost"
          @click="resetAllModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton color="warning" :loading="resetAllModal.isSaving.value" @click="handleResetAll">
          Restaurar Tudo
        </UiButton>
      </template>
    </UiModal>
  </UiContainer>
</template>
