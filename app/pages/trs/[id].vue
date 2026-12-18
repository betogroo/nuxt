<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import TrDocumentPreview from '~/components/trs/TrDocumentPreview.vue'
  import { useFormModal } from '~/composables/useFormModal'
  import { usePermissions } from '~/composables/usePermissions'
  import { useSystemSettings } from '~/composables/useSystemSettings'
  import { useToast } from '~/composables/useToast'
  import { useTrs } from '~/composables/useTrs'
  import { useZodForm } from '~/composables/useZodForm'
  import type { TrSectionSourceType } from '~/constants/tr-sections'
  import { trUpdateSchema, type TrDocumentStatus, type TrSectionsData } from '~/schemas/forms/tr'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'
  import { formatDate, getTodayDateString } from '~/utils/formatters'
  import { printHtmlViaIframe } from '~/utils/reportHtml'
  import { APP_ROUTES } from '~/utils/routes'
  import {
    buildResolvedTrSections,
    calculateTrCompletion,
    generateTrDocumentHtml,
    generateTrPlainText,
    parseTrSectionsData,
  } from '~/utils/trDocument'
  import { exportTrPdf } from '~/utils/trPdf'

  definePageMeta({
    middleware: ['uge'],
  })

  const route = useRoute()
  const router = useRouter()
  const toast = useToast()
  const { canEditDemand, canDeleteDemand } = usePermissions()
  const { fetchTrById, updateTr, saveTrSections, deleteTr } = useTrs()
  const { fetchTrDefaultTemplate } = useSystemSettings()

  const trId = computed(() => String(route.params.id || '').trim())

  const {
    data: detail,
    pending,
    error: fetchError,
    refresh,
  } = useAsyncData(
    () => `tr-detail-${trId.value}`,
    () => fetchTrById(trId.value),
    {
      watch: [trId],
    },
  )

  const { data: customTemplates } = useAsyncData('tr-default-template', () =>
    fetchTrDefaultTemplate(),
  )

  const tr = computed(() => detail.value?.tr || null)
  const demandProducts = computed(() => detail.value?.products || [])

  useHead(() => ({
    title: tr.value ? `TR ${tr.value.tr_number}` : 'Termo de Referência',
  }))

  const canEdit = computed(() => canEditDemand(tr.value?.demands || null))
  const canDelete = computed(() => canDeleteDemand(tr.value?.demands || null))

  const activeTab = ref<'editor' | 'preview'>('editor')
  const { isSaving: isSavingSections, run: runSaveSections } = useSaveState()
  const isExportingPdf = ref(false)
  const editingOverrideKey = ref<string | null>(null)

  const sectionsForm = ref<TrSectionsData>(parseTrSectionsData({}))

  watch(
    () => detail.value,
    (val) => {
      if (!val?.tr) return
      const parsed = parseTrSectionsData(val.tr.sections_data)
      if (!parsed.pca_publication_date && val.etpPcaPublicationDate) {
        parsed.pca_publication_date = val.etpPcaPublicationDate
      }
      sectionsForm.value = parsed
    },
    { immediate: true },
  )

  const resolvedSections = computed(() =>
    buildResolvedTrSections({
      trNumber: tr.value?.tr_number || '',
      issueDate: tr.value?.issue_date || null,
      sectionsData: sectionsForm.value,
      customTemplates: customTemplates.value || null,
      demand: tr.value?.demands || null,
      products: demandProducts.value,
    }),
  )

  const completion = computed(() => calculateTrCompletion(resolvedSections.value))

  const handleSaveSections = async (status: TrDocumentStatus) => {
    if (!tr.value) return
    if (status === 'completed' && !completion.value.isReadyToFinalize) {
      toast.error('Preencha todos os campos obrigatórios antes de finalizar o Termo de Referência.')
      return
    }
    const trId = tr.value.id
    await runSaveSections(
      async () => {
        await saveTrSections(trId, sectionsForm.value, status)
        await refresh()
        toast.success(
          status === 'completed'
            ? 'Termo de Referência finalizado e salvo com sucesso!'
            : 'Rascunho do Termo de Referência salvo com sucesso!',
        )
      },
      {
        formatError: (err) => (err instanceof Error ? err.message : String(err)),
        onError: (_err, msg) => toast.error(msg),
      },
    )
  }

  const resetSectionOverride = (key: string) => {
    sectionsForm.value.overrides = Object.fromEntries(
      Object.entries(sectionsForm.value.overrides).filter(([k]) => k !== key),
    )
    if (editingOverrideKey.value === key) {
      editingOverrideKey.value = null
    }
  }

  const handlePrint = async () => {
    if (!tr.value) return
    const html = generateTrDocumentHtml(
      tr.value.tr_number,
      tr.value.demands,
      resolvedSections.value,
    )
    await printHtmlViaIframe(html)
  }

  const handleExportPdf = async () => {
    if (!tr.value) return
    isExportingPdf.value = true
    try {
      await exportTrPdf(tr.value.tr_number, tr.value.demands, resolvedSections.value)
      toast.success('PDF do Termo de Referência gerado com sucesso!')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      toast.error(`Erro ao gerar PDF: ${msg}`)
    } finally {
      isExportingPdf.value = false
    }
  }

  const handleCopyPlainText = async () => {
    if (!tr.value) return
    const text = generateTrPlainText(tr.value.tr_number, tr.value.demands, resolvedSections.value)
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Texto completo do TR copiado para a área de transferência!')
    } catch {
      toast.error('Não foi possível copiar para a área de transferência.')
    }
  }

  const getSourceBadge = (type: TrSectionSourceType) => {
    switch (type) {
      case 'static':
        return { label: 'Estática', color: 'default' }
      case 'demand_data':
        return { label: 'Dados da Demanda', color: 'info' }
      case 'user_input':
        return { label: 'Ação do Usuário', color: 'warning' }
      case 'hybrid':
        return { label: 'Híbrida (Demanda + Usuário)', color: 'primary' }
    }
  }

  // --- Metadados ---
  const editModal = useFormModal()
  const { errors, handleSubmit, resetForm, defineField } = useZodForm(trUpdateSchema, {
    tr_number: '',
    issue_date: getTodayDateString(),
    observation: '',
  })

  const [trNumberField] = defineField('tr_number')
  const [issueDateField] = defineField('issue_date')
  const [observationField] = defineField('observation')

  const openEditModal = () => {
    if (!tr.value) return
    resetForm({
      values: {
        tr_number: tr.value.tr_number,
        issue_date: tr.value.issue_date || getTodayDateString(),
        observation: tr.value.observation || '',
      },
    })
    editModal.openEdit()
  }

  const saveEdit = handleSubmit(
    async (values) => {
      if (!tr.value) return
      await editModal.executeSave(async () => {
        await updateTr(tr.value!.id, values)
        await refresh()
        toast.success('Dados do Termo de Referência atualizados com sucesso!')
      })
    },
    ({ errors: validationErrors }) => {
      const firstError = Object.values(validationErrors).find(Boolean)
      if (firstError) toast.error(firstError)
    },
  )

  const deleteModal = useFormModal()
  const handleDelete = async () => {
    if (!tr.value) return
    await deleteModal.executeSave(async () => {
      await deleteTr(tr.value!.id, tr.value!.tr_number)
      toast.success(`TR ${tr.value!.tr_number} excluído com sucesso!`)
      await router.push(APP_ROUTES.demands.detail(tr.value!.demand_id))
    })
  }
</script>

<template>
  <UiContainer class="py-6">
    <div class="d-flex align-center justify-space-between flex-wrap ga-3 mb-4">
      <div class="d-flex align-center ga-3">
        <UiButton
          icon="arrowLeft"
          size="sm"
          :to="tr ? APP_ROUTES.demands.detail(tr.demand_id) : APP_ROUTES.trs.index"
          variant="ghost"
        />
        <div>
          <div class="d-flex align-center ga-2 flex-wrap">
            <h1 class="text-h4 font-weight-bold" data-testid="tr-title">
              {{ tr ? `TR ${tr.tr_number}` : 'Termo de Referência' }}
            </h1>
            <UiChip v-if="tr" :color="tr.status === 'completed' ? 'success' : 'warning'" size="sm">
              {{ tr.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
            </UiChip>
            <UiChip v-if="tr?.demands" :color="getDemandStatusColor(tr.demands.status)" size="sm">
              {{ formatDemandStatus(tr.demands.status) }}
            </UiChip>
          </div>
          <p v-if="tr?.demands" class="text-body-2 text-grey mt-1">
            Demanda:
            <NuxtLink
              class="text-primary text-decoration-none font-weight-medium"
              :to="APP_ROUTES.demands.detail(tr.demands.id)"
            >
              {{ tr.demands.name }}
            </NuxtLink>
            <span v-if="tr.demands.internal_process_number">
              — Proc. {{ tr.demands.internal_process_number }}
            </span>
            <span v-if="tr.issue_date"> • Emissão: {{ formatDate(tr.issue_date) }}</span>
          </p>
        </div>
      </div>

      <div v-if="tr" class="d-flex ga-2 flex-wrap">
        <UiButton color="secondary" size="sm" :to="APP_ROUTES.trs.index" variant="outline">
          Todos os TRs
        </UiButton>
        <UiButton
          v-if="canEdit"
          color="primary"
          prepend-icon="pencil"
          size="sm"
          variant="outline"
          @click="openEditModal"
        >
          Dados Gerais
        </UiButton>
        <UiButton
          v-if="canDelete"
          color="error"
          prepend-icon="delete"
          size="sm"
          variant="outline"
          @click="deleteModal.openForTarget(tr)"
        >
          Excluir
        </UiButton>
      </div>
    </div>

    <div v-if="pending" class="py-12 text-center">
      <UiProgressCircular indeterminate />
    </div>

    <UiAlert v-else-if="fetchError" class="mb-4" type="error" variant="soft">
      Erro ao carregar o Termo de Referência: {{ fetchError.message || fetchError }}
    </UiAlert>

    <UiCard v-else-if="!tr" class="pa-8 text-center" elevation="1" variant="outline">
      <div class="text-h6 mb-2">Termo de Referência não encontrado</div>
      <UiButton color="primary" :to="APP_ROUTES.trs.index">Voltar para lista de TRs</UiButton>
    </UiCard>

    <template v-else>
      <UiCard class="pa-4 mb-4" elevation="1" variant="outline">
        <div class="d-flex align-center justify-space-between flex-wrap ga-3">
          <div>
            <div class="text-subtitle-2 font-weight-bold">
              Gerador de Termo de Referência — {{ completion.completedCount }}/{{
                completion.totalCount
              }}
              seções completas ({{ completion.percentage }}%)
            </div>
            <div class="text-caption text-grey">
              Preencha os campos de ação do usuário e revise os dados recuperados da demanda antes
              de exportar.
            </div>
          </div>
          <div v-if="canEdit" class="d-flex ga-2 flex-wrap">
            <UiButton
              color="primary"
              data-testid="btn-save-tr-draft"
              :loading="isSavingSections"
              size="sm"
              variant="outline"
              @click="handleSaveSections('draft')"
            >
              Salvar Rascunho
            </UiButton>
            <UiButton
              color="success"
              data-testid="btn-finalize-tr"
              :disabled="!completion.isReadyToFinalize"
              :loading="isSavingSections"
              prepend-icon="check"
              size="sm"
              @click="handleSaveSections('completed')"
            >
              Finalizar TR
            </UiButton>
          </div>
        </div>
      </UiCard>

      <UiTabs v-model="activeTab" class="mb-4">
        <UiTab value="editor">Preenchimento das Seções</UiTab>
        <UiTab value="preview">Pré-visualização e Exportação</UiTab>
      </UiTabs>

      <div v-if="activeTab === 'editor'">
        <UiCard class="pa-5 mb-6" elevation="1" variant="outline">
          <div class="text-subtitle-1 font-weight-bold mb-1">Dados Solicitados ao Usuário</div>
          <div class="text-caption text-grey mb-4">
            Estes campos alimentam automaticamente as seções 1, 2, 10 e Encerramento/Assinaturas.
          </div>

          <UiRow>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.validity_end_date"
                :disabled="!canEdit"
                hint="Padrão: 31/12 do ano do TR"
                label="Vigência até (Seção 1.4)"
                placeholder="31/12/2026"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.pca_publication_date"
                :disabled="!canEdit"
                hint="Pré-preenchida do ETP quando existir"
                label="Data de publicação no PNCP *"
                placeholder="15/01/2026"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.pca_item_id"
                :disabled="!canEdit"
                label="ID do item no PCA (Seção 2.2)"
                placeholder="Ex: 12"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.pca_class_group"
                :disabled="!canEdit"
                hint="Opcional (usa classes dos itens se vazio)"
                label="Classe/Grupo no PCA"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.future_contract_identifier"
                :disabled="!canEdit"
                label="Identificador da Futura Contratação"
                placeholder="Ex: 180297-15/2026"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.funding_source"
                :disabled="!canEdit"
                label="Fonte de Recursos (Seção 10.2)"
                placeholder="150010001"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.internal_plan"
                :disabled="!canEdit"
                label="Plano Interno (Opcional)"
                placeholder="Não aplicável"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.responsible_server_name"
                :disabled="!canEdit"
                label="Servidor Responsável pela Elaboração *"
                placeholder="Nome completo"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.responsible_server_role"
                :disabled="!canEdit"
                label="Cargo / Função do Servidor"
                placeholder="Ex: Agente Administrativo"
              />
            </UiCol>
            <UiCol cols="12" md="6">
              <UiInput
                v-model="sectionsForm.competent_authority_name"
                :disabled="!canEdit"
                label="Nome da Autoridade Competente *"
                placeholder="Delegado Seccional de Polícia"
              />
            </UiCol>
          </UiRow>
        </UiCard>

        <div class="d-flex flex-column ga-3">
          <UiCard
            v-for="sec in resolvedSections"
            :key="sec.key"
            class="pa-4"
            :data-testid="`tr-editor-section-${sec.number}`"
            elevation="1"
            variant="outline"
          >
            <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-2">
              <div class="d-flex align-center ga-2 flex-wrap">
                <UiIcon
                  :color="sec.isComplete ? 'success' : 'warning'"
                  :name="sec.isComplete ? 'check' : 'alert'"
                  size="18"
                />
                <span class="text-subtitle-2 font-weight-bold">{{ sec.title }}</span>
                <UiChip :color="getSourceBadge(sec.sourceType).color" size="xs" variant="soft">
                  {{ getSourceBadge(sec.sourceType).label }}
                </UiChip>
              </div>
              <div v-if="canEdit" class="d-flex ga-2">
                <UiButton
                  v-if="sectionsForm.overrides?.[sec.key]"
                  color="warning"
                  size="xs"
                  variant="ghost"
                  @click="resetSectionOverride(sec.key)"
                >
                  Restaurar Padrão
                </UiButton>
                <UiButton
                  color="primary"
                  size="xs"
                  variant="ghost"
                  @click="editingOverrideKey = editingOverrideKey === sec.key ? null : sec.key"
                >
                  {{ editingOverrideKey === sec.key ? 'Fechar Edição' : 'Personalizar Texto' }}
                </UiButton>
              </div>
            </div>

            <div v-if="editingOverrideKey === sec.key && canEdit" class="mt-2">
              <UiTextarea
                label="Texto personalizado desta seção (separe parágrafos com linha em branco)"
                :model-value="sectionsForm.overrides[sec.key] ?? sec.paragraphs.join('\n\n')"
                rows="5"
                @update:model-value="sectionsForm.overrides[sec.key] = String($event ?? '')"
              />
            </div>

            <div v-else class="text-body-2 text-grey-darken-2">
              <p
                v-for="(p, idx) in sec.paragraphs"
                :key="idx"
                class="mb-1"
                style="text-align: justify; white-space: pre-line"
              >
                {{ p }}
              </p>
              <div v-if="sec.table" class="text-caption text-primary mt-2">
                [Tabela de Itens: {{ sec.table.rows.length }} item(ns) gerado(s) automaticamente]
              </div>
            </div>
          </UiCard>
        </div>
      </div>

      <TrDocumentPreview
        v-else
        :demand="tr.demands"
        :is-exporting-pdf="isExportingPdf"
        :sections="resolvedSections"
        :tr-number="tr.tr_number"
        @copy-text="handleCopyPlainText"
        @export-pdf="handleExportPdf"
        @print="handlePrint"
      />
    </template>

    <!-- Modal: Editar Metadados -->
    <UiModal
      v-model="editModal.isOpen.value"
      max-width="640px"
      title="Editar Dados Gerais do TR"
      transparent-header
    >
      <UiAlert v-if="editModal.error.value" class="mb-4" type="error" variant="soft">
        {{ editModal.error.value }}
      </UiAlert>
      <UiRow>
        <UiCol cols="12" sm="6">
          <UiInput
            v-model="trNumberField"
            :error-messages="errors.tr_number"
            hint="Formato: 00000/YYYY"
            label="Número do TR *"
          />
        </UiCol>
        <UiCol cols="12" sm="6">
          <UiInput
            v-model="issueDateField"
            :error-messages="errors.issue_date"
            label="Data de Emissão *"
            type="date"
          />
        </UiCol>
        <UiCol cols="12">
          <UiTextarea
            v-model="observationField"
            :error-messages="errors.observation"
            label="Observações (Opcional)"
            rows="3"
          />
        </UiCol>
      </UiRow>
      <template #actions>
        <UiButton :disabled="editModal.isSaving.value" variant="ghost" @click="editModal.close()">
          Cancelar
        </UiButton>
        <UiButton color="primary" :loading="editModal.isSaving.value" @click="saveEdit">
          Salvar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal: Confirmar Exclusão -->
    <UiModal
      v-model="deleteModal.isOpen.value"
      max-width="460px"
      title="Excluir Termo de Referência"
      transparent-header
    >
      <UiAlert v-if="deleteModal.error.value" class="mb-3" type="error" variant="soft">
        {{ deleteModal.error.value }}
      </UiAlert>
      <p class="text-body-2">
        Tem certeza que deseja excluir o Termo de Referência <strong>{{ tr?.tr_number }}</strong
        >?
      </p>
      <template #actions>
        <UiButton
          :disabled="deleteModal.isSaving.value"
          variant="ghost"
          @click="deleteModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton color="error" :loading="deleteModal.isSaving.value" @click="handleDelete">
          Excluir TR
        </UiButton>
      </template>
    </UiModal>
  </UiContainer>
</template>
