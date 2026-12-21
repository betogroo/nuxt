<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import ContractingNoticeDocumentPreview from '~/components/contracting-notices/ContractingNoticeDocumentPreview.vue'
  import { useContractingNotices } from '~/composables/useContractingNotices'
  import { useFormModal } from '~/composables/useFormModal'
  import { usePermissions } from '~/composables/usePermissions'
  import { useSystemSettings } from '~/composables/useSystemSettings'
  import { useToast } from '~/composables/useToast'
  import { useZodForm } from '~/composables/useZodForm'
  import {
    ME_EPP_PREFERENCE_OPTIONS,
    type ContractingNoticeSectionSourceType,
  } from '~/constants/contracting-notice-sections'
  import {
    contractingNoticeUpdateSchema,
    type ContractingNoticeDocumentStatus,
    type ContractingNoticeSectionsData,
  } from '~/schemas/forms/contracting-notice'
  import {
    buildResolvedContractingNoticeSections,
    calculateContractingNoticeCompletion,
    formatIsoDateToBr,
    generateContractingNoticeDocumentHtml,
    generateContractingNoticePlainText,
    parseContractingNoticeSectionsData,
  } from '~/utils/contractingNoticeDocument'
  import { exportContractingNoticePdf } from '~/utils/contractingNoticePdf'
  import { getPendingBidIntervalItems } from '~/utils/demandBidIntervalsTable'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'
  import { formatDate, getTodayDateString } from '~/utils/formatters'
  import { printHtmlViaIframe } from '~/utils/reportHtml'
  import { APP_ROUTES } from '~/utils/routes'

  definePageMeta({
    middleware: ['uge'],
  })

  const route = useRoute()
  const router = useRouter()
  const toast = useToast()
  const { canEditDemand, canDeleteDemand } = usePermissions()
  const {
    fetchContractingNoticeById,
    updateContractingNotice,
    saveContractingNoticeSections,
    deleteContractingNotice,
  } = useContractingNotices()
  const { fetchContractingNoticeDefaultTemplate } = useSystemSettings()

  const noticeId = computed(() => String(route.params.id || '').trim())

  const {
    data: detail,
    pending,
    error: fetchError,
    refresh,
  } = useAsyncData(
    () => `contracting-notice-detail-${noticeId.value}`,
    () => fetchContractingNoticeById(noticeId.value),
    {
      watch: [noticeId],
    },
  )

  const { data: customTemplates } = useAsyncData('contracting-notice-default-template', () =>
    fetchContractingNoticeDefaultTemplate(),
  )

  const notice = computed(() => detail.value?.notice || null)
  const demandProducts = computed(() => detail.value?.products || [])
  const pendingBidIntervalItems = computed(() => getPendingBidIntervalItems(demandProducts.value))

  useHead(() => ({
    title: notice.value
      ? `Aviso de Contratação ${notice.value.notice_number}`
      : 'Aviso de Contratação Direta',
  }))

  const canEdit = computed(() => canEditDemand(notice.value?.demands || null))
  const canDelete = computed(() => canDeleteDemand(notice.value?.demands || null))

  const activeTab = ref<'editor' | 'preview'>('editor')
  const { isSaving: isSavingSections, run: runSaveSections } = useSaveState()
  const isExportingPdf = ref(false)
  const editingOverrideKey = ref<string | null>(null)

  const sectionsForm = ref<ContractingNoticeSectionsData>(parseContractingNoticeSectionsData({}))

  const sampleClauseOptions = [
    { title: 'Não incluir cláusula de amostras (6.10)', value: false },
    { title: 'Incluir cláusula facultativa de amostras (6.10)', value: true },
  ]

  watch(
    () => detail.value,
    (val) => {
      if (!val?.notice) return
      const parsed = parseContractingNoticeSectionsData(val.notice.sections_data)
      if (!parsed.session_date && val.notice.demands?.dispute_date) {
        parsed.session_date = formatIsoDateToBr(val.notice.demands.dispute_date)
      }
      if (!parsed.competent_authority_name && val.trCompetentAuthorityName) {
        parsed.competent_authority_name = val.trCompetentAuthorityName
      }
      sectionsForm.value = parsed
    },
    { immediate: true },
  )

  const resolvedSections = computed(() =>
    buildResolvedContractingNoticeSections({
      noticeNumber: notice.value?.notice_number || '',
      issueDate: notice.value?.issue_date || null,
      sectionsData: sectionsForm.value,
      customTemplates: customTemplates.value || null,
      demand: notice.value?.demands || null,
      products: demandProducts.value,
    }),
  )

  const completion = computed(() => calculateContractingNoticeCompletion(resolvedSections.value))

  const handleSaveSections = async (status: ContractingNoticeDocumentStatus) => {
    if (!notice.value) return
    if (status === 'completed' && !completion.value.isReadyToFinalize) {
      toast.error(
        'Preencha todos os campos obrigatórios antes de finalizar o Aviso de Contratação.',
      )
      return
    }
    const noticeId = notice.value.id
    await runSaveSections(
      async () => {
        await saveContractingNoticeSections(noticeId, sectionsForm.value, status)
        await refresh()
        toast.success(
          status === 'completed'
            ? 'Aviso de Contratação finalizado e salvo com sucesso!'
            : 'Rascunho do Aviso de Contratação salvo com sucesso!',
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
    if (!notice.value) return
    const html = generateContractingNoticeDocumentHtml(
      notice.value.notice_number,
      notice.value.demands,
      resolvedSections.value,
    )
    await printHtmlViaIframe(html)
  }

  const handleExportPdf = async () => {
    if (!notice.value) return
    isExportingPdf.value = true
    try {
      await exportContractingNoticePdf(
        notice.value.notice_number,
        notice.value.demands,
        resolvedSections.value,
      )
      toast.success('PDF do Aviso de Contratação gerado com sucesso!')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      toast.error(`Erro ao gerar PDF: ${msg}`)
    } finally {
      isExportingPdf.value = false
    }
  }

  const handleCopyPlainText = async () => {
    if (!notice.value) return
    const text = generateContractingNoticePlainText(
      notice.value.notice_number,
      notice.value.demands,
      resolvedSections.value,
    )
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Texto completo do Aviso de Contratação copiado para a área de transferência!')
    } catch {
      toast.error('Não foi possível copiar para a área de transferência.')
    }
  }

  const getSourceBadge = (type: ContractingNoticeSectionSourceType) => {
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
  const { errors, handleSubmit, resetForm, defineField } = useZodForm(
    contractingNoticeUpdateSchema,
    {
      notice_number: '',
      issue_date: getTodayDateString(),
      observation: '',
    },
  )

  const [noticeNumberField] = defineField('notice_number')
  const [issueDateField] = defineField('issue_date')
  const [observationField] = defineField('observation')

  const openEditModal = () => {
    if (!notice.value) return
    resetForm({
      values: {
        notice_number: notice.value.notice_number,
        issue_date: notice.value.issue_date || getTodayDateString(),
        observation: notice.value.observation || '',
      },
    })
    editModal.openForTarget(notice.value)
  }

  const saveEdit = handleSubmit(
    async (values) => {
      if (!notice.value) return
      await editModal.executeSave(async () => {
        await updateContractingNotice(notice.value!.id, values)
        await refresh()
        toast.success('Dados do Aviso de Contratação atualizados com sucesso!')
      })
    },
    ({ errors: validationErrors }) => {
      const firstError = Object.values(validationErrors).find(Boolean)
      if (firstError) toast.error(firstError)
    },
  )

  const deleteModal = useFormModal()
  const handleDelete = async () => {
    if (!notice.value) return
    await deleteModal.executeSave(async () => {
      await deleteContractingNotice(notice.value!.id, notice.value!.notice_number)
      toast.success(`Aviso de Contratação ${notice.value!.notice_number} excluído com sucesso!`)
      await router.push(APP_ROUTES.demands.detail(notice.value!.demand_id))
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
          :to="
            notice
              ? APP_ROUTES.demands.detail(notice.demand_id)
              : APP_ROUTES.contractingNotices.index
          "
          variant="ghost"
        />
        <div>
          <div class="d-flex align-center ga-2 flex-wrap">
            <h1 class="text-h4 font-weight-bold" data-testid="contracting-notice-title">
              {{
                notice
                  ? `Aviso de Contratação ${notice.notice_number}`
                  : 'Aviso de Contratação Direta'
              }}
            </h1>
            <UiChip
              v-if="notice"
              :color="notice.status === 'completed' ? 'success' : 'warning'"
              size="sm"
            >
              {{ notice.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
            </UiChip>
            <UiChip
              v-if="notice?.demands"
              :color="getDemandStatusColor(notice.demands.status)"
              size="sm"
            >
              {{ formatDemandStatus(notice.demands.status) }}
            </UiChip>
          </div>
          <p v-if="notice?.demands" class="text-body-2 text-grey mt-1">
            Demanda:
            <NuxtLink
              class="text-primary text-decoration-none font-weight-medium"
              :to="APP_ROUTES.demands.detail(notice.demands.id)"
            >
              {{ notice.demands.name }}
            </NuxtLink>
            <span v-if="notice.demands.internal_process_number">
              — Proc. {{ notice.demands.internal_process_number }}
            </span>
            <span v-if="notice.issue_date"> • Emissão: {{ formatDate(notice.issue_date) }}</span>
          </p>
        </div>
      </div>

      <div v-if="notice" class="d-flex ga-2 flex-wrap">
        <UiButton
          color="secondary"
          size="sm"
          :to="APP_ROUTES.contractingNotices.index"
          variant="outline"
        >
          Todos os Avisos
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
          @click="deleteModal.openForTarget(notice)"
        >
          Excluir
        </UiButton>
      </div>
    </div>

    <div v-if="pending" class="py-12 text-center">
      <UiProgressCircular indeterminate />
    </div>

    <UiAlert v-else-if="fetchError" class="mb-4" type="error" variant="soft">
      Erro ao carregar o Aviso de Contratação: {{ fetchError.message || fetchError }}
    </UiAlert>

    <UiCard v-else-if="!notice" class="pa-8 text-center" elevation="1" variant="outline">
      <div class="text-h6 mb-2">Aviso de Contratação não encontrado</div>
      <UiButton color="primary" :to="APP_ROUTES.contractingNotices.index">
        Voltar para lista de Avisos
      </UiButton>
    </UiCard>

    <template v-else>
      <UiCard class="pa-4 mb-4" elevation="1" variant="outline">
        <div class="d-flex align-center justify-space-between flex-wrap ga-3">
          <div>
            <div class="text-subtitle-2 font-weight-bold">
              Gerador de Aviso de Contratação Direta — {{ completion.completedCount }}/{{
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
              data-testid="btn-save-contracting-notice-draft"
              :loading="isSavingSections"
              size="sm"
              variant="outline"
              @click="handleSaveSections('draft')"
            >
              Salvar Rascunho
            </UiButton>
            <UiButton
              color="success"
              data-testid="btn-finalize-contracting-notice"
              :disabled="!completion.isReadyToFinalize"
              :loading="isSavingSections"
              prepend-icon="check"
              size="sm"
              @click="handleSaveSections('completed')"
            >
              Finalizar Aviso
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
            Estes campos alimentam automaticamente o Quadro Informativo Geral, as seções 3, 6, 7,
            10, 11, 12 e Assinatura. A tabela de intervalos entre lances (Seção 5) é gerada
            automaticamente a partir dos itens da demanda.
          </div>

          <UiRow>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.session_date"
                :disabled="!canEdit"
                hint="Pré-preenchida pela data da disputa quando cadastrada"
                label="Data da Sessão Pública *"
                placeholder="Ex: 20/05/2026"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.bidding_start_time"
                :disabled="!canEdit"
                label="Início da Fase de Lances *"
                placeholder="08h00"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.bidding_end_time"
                :disabled="!canEdit"
                label="Término da Fase de Lances *"
                placeholder="14h00"
              />
            </UiCol>

            <UiCol cols="12" md="6">
              <UiSelect
                v-model="sectionsForm.me_epp_preference"
                :disabled="!canEdit"
                item-title="title"
                item-value="value"
                :items="[...ME_EPP_PREFERENCE_OPTIONS]"
                label="Preferência ME/EPP"
              />
            </UiCol>
            <UiCol cols="12" md="6">
              <UiInput
                v-model="sectionsForm.open_competition_items"
                :disabled="!canEdit"
                hint="Opcional. Preencha apenas se houver itens em ampla concorrência (Seção 3.4)"
                label="Itens em Ampla Concorrência (Opcional)"
                placeholder="Ex: 01, 03 e 05"
              />
            </UiCol>

            <UiCol cols="12" md="6">
              <UiInput
                v-model="sectionsForm.qualification_deadline_hours"
                :disabled="!canEdit"
                hint="Mínimo de 2 horas úteis (Seção 7.3)"
                label="Prazo de Habilitação Complementar (horas) *"
                placeholder="2"
              />
            </UiCol>
            <UiCol cols="12" md="6">
              <UiInput
                v-model="sectionsForm.commitment_withdrawal_days"
                :disabled="!canEdit"
                label="Prazo para Retirada do Empenho (dias úteis) *"
                placeholder="5"
              />
            </UiCol>

            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.late_fine_percent"
                :disabled="!canEdit"
                hint="Ex.: 0,5% a 1,0% por dia útil (Seção 11.2, b)"
                label="Multa Moratória Diária *"
                placeholder="0,5%"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.late_fine_max_days"
                :disabled="!canEdit"
                label="Limite de Dias da Multa Moratória *"
                placeholder="30"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.compensatory_fine_percent"
                :disabled="!canEdit"
                hint="Ex.: 5% a 20% (Seção 11.2, c)"
                label="Multa Compensatória *"
                placeholder="10%"
              />
            </UiCol>

            <UiCol cols="12" md="4">
              <UiSelect
                v-model="sectionsForm.include_sample_clause"
                :disabled="!canEdit"
                item-title="title"
                item-value="value"
                :items="sampleClauseOptions"
                label="Cláusula Facultativa de Amostras (Seção 6.10)"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.contracting_email"
                :disabled="!canEdit"
                label="E-mail do Setor de Contratações (Seção 12.2.2) *"
                placeholder="contratacoes@policiacivil.sp.gov.br"
              />
            </UiCol>
            <UiCol cols="12" md="4">
              <UiInput
                v-model="sectionsForm.competent_authority_name"
                :disabled="!canEdit"
                hint="Pré-preenchido do TR quando existir"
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
            :data-testid="`contracting-notice-editor-section-${sec.number}`"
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
                {{
                  sec.key === 'bidding_phase'
                    ? `[Tabela de Intervalos entre Lances: ${sec.table.rows.length} item(ns) gerado(s) automaticamente]`
                    : `[Quadro Informativo Geral: ${sec.table.rows.length} linha(s) gerada(s) automaticamente]`
                }}
              </div>
              <UiAlert
                v-if="sec.key === 'bidding_phase' && pendingBidIntervalItems.length > 0"
                class="mt-2"
                data-testid="contracting-notice-pending-intervals-alert"
                type="warning"
                variant="soft"
              >
                <div class="text-caption">
                  <strong>
                    {{ pendingBidIntervalItems.length }} item(ns) sem intervalo mínimo de lances
                    configurado:
                  </strong>
                  {{
                    pendingBidIntervalItems
                      .map(
                        (item) =>
                          `Item ${item.sort_order || '-'} (${item.product_name_snapshot || item.product?.name || 'Produto'})`,
                      )
                      .join(', ')
                  }}. Configure o tipo e valor do intervalo na demanda antes de finalizar o Aviso.
                </div>
              </UiAlert>
              <p
                v-for="(p, aIdx) in sec.afterTableParagraphs || []"
                :key="`after-${aIdx}`"
                class="mt-2 mb-1"
                style="text-align: justify; white-space: pre-line"
              >
                {{ p }}
              </p>
            </div>
          </UiCard>
        </div>
      </div>

      <ContractingNoticeDocumentPreview
        v-else
        :demand="notice.demands"
        :is-exporting-pdf="isExportingPdf"
        :notice-number="notice.notice_number"
        :sections="resolvedSections"
        @copy-text="handleCopyPlainText"
        @export-pdf="handleExportPdf"
        @print="handlePrint"
      />
    </template>

    <!-- Modal: Editar Metadados -->
    <UiModal
      v-model="editModal.isOpen.value"
      max-width="640px"
      title="Editar Dados Gerais do Aviso de Contratação"
      transparent-header
    >
      <UiAlert v-if="editModal.error.value" class="mb-4" type="error" variant="soft">
        {{ editModal.error.value }}
      </UiAlert>
      <UiRow>
        <UiCol cols="12" sm="6">
          <UiInput
            v-model="noticeNumberField"
            :error-messages="errors.notice_number"
            hint="Formato: 00000/YYYY"
            label="Número do Aviso *"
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
      title="Excluir Aviso de Contratação"
      transparent-header
    >
      <UiAlert v-if="deleteModal.error.value" class="mb-3" type="error" variant="soft">
        {{ deleteModal.error.value }}
      </UiAlert>
      <p class="text-body-2">
        Tem certeza que deseja excluir o Aviso de Contratação
        <strong>{{ notice?.notice_number }}</strong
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
          Excluir Aviso
        </UiButton>
      </template>
    </UiModal>
  </UiContainer>
</template>
