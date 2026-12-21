<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import EtpDocumentPreview from '~/components/etps/EtpDocumentPreview.vue'
  import { useDemandReports, type DemandWithClassProductsRow } from '~/composables/useDemandReports'
  import { useEtps } from '~/composables/useEtps'
  import { useFormModal } from '~/composables/useFormModal'
  import { usePermissions } from '~/composables/usePermissions'
  import { useSystemSettings } from '~/composables/useSystemSettings'
  import { useToast } from '~/composables/useToast'
  import { useZodForm } from '~/composables/useZodForm'
  import type { EtpSectionSourceType } from '~/constants/etp-sections'
  import {
    etpUpdateSchema,
    type EtpDocumentStatus,
    type EtpSectionsData,
  } from '~/schemas/forms/etp'
  import { buildDemandClassBalanceRows } from '~/utils/demandClassBalanceTable'
  import type { DemandTermsItem } from '~/utils/demandTermsOfReferenceTable'
  import { resolveDemandYear } from '~/utils/demandYear'
  import { formatDemandStatus, getDemandStatusColor } from '~/utils/demandStatus'
  import {
    buildResolvedEtpSections,
    calculateEtpCompletion,
    generateEtpDocumentHtml,
    generateEtpPlainText,
    parseEtpSectionsData,
  } from '~/utils/etpDocument'
  import { exportEtpPdf } from '~/utils/etpPdf'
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
  const { fetchEtpById, updateEtp, saveEtpSections, deleteEtp } = useEtps()
  const { fetchDemandsForClassSpending } = useDemandReports()
  const { fetchProductClassAnnualCeilings, getCeilingForYear, fetchEtpDefaultTemplate } =
    useSystemSettings()

  const etpId = computed(() => String(route.params.id || '').trim())

  const {
    data: detail,
    pending,
    error: fetchError,
    refresh,
  } = useAsyncData(
    () => `etp-detail-${etpId.value}`,
    () => fetchEtpById(etpId.value),
    {
      watch: [etpId],
    },
  )

  const { data: spendingData } = useAsyncData(
    () => `etp-spending-${etpId.value}`,
    async () => {
      const [allDemands, ceilingsMap, customTemplates] = await Promise.all([
        fetchDemandsForClassSpending(),
        fetchProductClassAnnualCeilings(),
        fetchEtpDefaultTemplate(),
      ])
      return { allDemands, ceilingsMap, customTemplates }
    },
  )

  const etp = computed(() => detail.value?.etp || null)
  const demandProducts = computed(() => detail.value?.products || [])

  useHead(() => ({
    title: etp.value ? `ETP ${etp.value.etp_number}` : 'Estudo Técnico Preliminar',
  }))

  const canEdit = computed(() => canEditDemand(etp.value?.demands || null))
  const canDelete = computed(() => canDeleteDemand(etp.value?.demands || null))

  // --- Estado das 16 Seções ---
  const activeTab = ref<'editor' | 'preview'>('editor')
  const { isSaving: isSavingSections, run: runSaveSections } = useSaveState()
  const isExportingPdf = ref(false)
  const editingOverrideKey = ref<string | null>(null)

  const sectionsForm = ref<EtpSectionsData>({
    information_number: '',
    pca_publication_date: '',
    responsibles_text: '',
    overrides: {},
  })

  watch(
    () => etp.value,
    (val) => {
      if (!val) return
      sectionsForm.value = parseEtpSectionsData(val.sections_data)
    },
    { immediate: true },
  )

  const classBalanceRows = computed(() => {
    if (!etp.value?.demands) return []
    const demandsList = (spendingData.value?.allDemands || []) as DemandWithClassProductsRow[]
    const yr = resolveDemandYear({ created_at: etp.value.created_at })
    const ceilingInfo = getCeilingForYear(spendingData.value?.ceilingsMap || {}, yr)
    return buildDemandClassBalanceRows({
      currentDemandId: etp.value.demand_id,
      year: yr,
      ceilingAmount: ceilingInfo.amount,
      currentItems: demandProducts.value as unknown as DemandTermsItem[],
      allDemands: demandsList,
    })
  })

  const resolvedSections = computed(() =>
    buildResolvedEtpSections({
      etpNumber: etp.value?.etp_number || '',
      sectionsData: sectionsForm.value,
      customTemplates: spendingData.value?.customTemplates || null,
      demand: etp.value?.demands || null,
      products: demandProducts.value,
      classBalanceRows: classBalanceRows.value,
    }),
  )

  const completion = computed(() => calculateEtpCompletion(resolvedSections.value))

  const handleSaveSections = async (status: EtpDocumentStatus) => {
    if (!etp.value) return
    if (status === 'completed' && !completion.value.isReadyToFinalize) {
      toast.error('Preencha todos os campos obrigatórios das 16 seções antes de finalizar o ETP.')
      return
    }
    const etpId = etp.value.id
    await runSaveSections(
      async () => {
        await saveEtpSections(etpId, sectionsForm.value, status)
        await refresh()
        toast.success(
          status === 'completed'
            ? 'ETP finalizado e salvo com sucesso!'
            : 'Rascunho das 16 seções salvo com sucesso!',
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

  // --- Exportações (Imprimir / PDF / Copiar SEI) ---
  const handlePrint = async () => {
    if (!etp.value) return
    const html = generateEtpDocumentHtml(
      etp.value.etp_number,
      etp.value.demands?.name || '',
      resolvedSections.value,
    )
    await printHtmlViaIframe(html)
  }

  const handleExportPdf = async () => {
    if (!etp.value) return
    isExportingPdf.value = true
    try {
      await exportEtpPdf(
        etp.value.etp_number,
        etp.value.demands?.name || '',
        resolvedSections.value,
      )
      toast.success('PDF do ETP gerado com sucesso!')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      toast.error(`Erro ao gerar PDF: ${msg}`)
    } finally {
      isExportingPdf.value = false
    }
  }

  const handleCopyPlainText = async () => {
    if (!etp.value) return
    const text = generateEtpPlainText(etp.value.etp_number, resolvedSections.value)
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Texto completo do ETP copiado para a área de transferência!')
    } catch {
      toast.error('Não foi possível copiar para a área de transferência.')
    }
  }

  const getSourceBadge = (type: EtpSectionSourceType) => {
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

  // --- Edição dos Metadados do ETP ---
  const editModal = useFormModal()
  const { errors, handleSubmit, resetForm, defineField } = useZodForm(etpUpdateSchema, {
    etp_number: '',
    issue_date: getTodayDateString(),
    justification: '',
    observation: '',
  })

  const [etpNumberField] = defineField('etp_number')
  const [issueDateField] = defineField('issue_date')
  const [justificationField] = defineField('justification')
  const [observationField] = defineField('observation')

  const openEditModal = () => {
    if (!etp.value) return
    resetForm({
      values: {
        etp_number: etp.value.etp_number,
        issue_date: etp.value.issue_date || getTodayDateString(),
        justification: etp.value.justification || '',
        observation: etp.value.observation || '',
      },
    })
    editModal.openEdit()
  }

  const saveEdit = handleSubmit(
    async (values) => {
      if (!etp.value) return
      await editModal.executeSave(async () => {
        await updateEtp(etp.value!.id, values)
        await refresh()
        toast.success('Dados do ETP atualizados com sucesso!')
      })
    },
    ({ errors: validationErrors }) => {
      const firstError = Object.values(validationErrors).find(Boolean)
      if (firstError) {
        toast.error(firstError)
      }
    },
  )

  // --- Exclusão do ETP ---
  const deleteModal = useFormModal()
  const handleDelete = async () => {
    if (!etp.value) return
    await deleteModal.executeSave(async () => {
      await deleteEtp(etp.value!.id, etp.value!.etp_number)
      toast.success(`ETP ${etp.value!.etp_number} excluído com sucesso!`)
      await router.push(APP_ROUTES.demands.detail(etp.value!.demand_id))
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
          :to="etp ? APP_ROUTES.demands.detail(etp.demand_id) : APP_ROUTES.etps.index"
          variant="ghost"
        />
        <div>
          <div class="d-flex align-center ga-2 flex-wrap">
            <h1 class="text-h4 font-weight-bold" data-testid="etp-title">
              {{ etp ? `ETP ${etp.etp_number}` : 'Estudo Técnico Preliminar' }}
            </h1>
            <UiChip
              v-if="etp"
              :color="etp.status === 'completed' ? 'success' : 'warning'"
              data-testid="etp-doc-status"
              size="sm"
            >
              {{ etp.status === 'completed' ? 'Finalizado' : 'Rascunho' }}
            </UiChip>
            <UiChip v-if="etp?.demands" :color="getDemandStatusColor(etp.demands.status)" size="sm">
              {{ formatDemandStatus(etp.demands.status) }}
            </UiChip>
          </div>
          <p v-if="etp?.demands" class="text-body-2 text-grey mt-1">
            Demanda:
            <NuxtLink
              class="text-primary text-decoration-none font-weight-medium"
              :to="APP_ROUTES.demands.detail(etp.demands.id)"
            >
              {{ etp.demands.name }}
            </NuxtLink>
            <span v-if="etp.demands.internal_process_number">
              — Proc. {{ etp.demands.internal_process_number }}
            </span>
            <span v-if="etp.issue_date"> • Emissão: {{ formatDate(etp.issue_date) }}</span>
          </p>
        </div>
      </div>

      <div v-if="etp" class="d-flex ga-2 flex-wrap">
        <UiButton color="secondary" size="sm" :to="APP_ROUTES.etps.index" variant="outline">
          Todos os ETPs
        </UiButton>
        <UiButton
          v-if="canEdit"
          color="primary"
          data-testid="btn-edit-etp"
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
          data-testid="btn-delete-etp"
          prepend-icon="delete"
          size="sm"
          variant="outline"
          @click="deleteModal.openForTarget(etp)"
        >
          Excluir
        </UiButton>
      </div>
    </div>

    <div v-if="pending" class="py-12 text-center">
      <UiProgressCircular indeterminate />
    </div>

    <UiAlert v-else-if="fetchError" class="mb-4" type="error" variant="soft">
      Erro ao carregar o ETP: {{ fetchError.message || fetchError }}
    </UiAlert>

    <UiCard v-else-if="!etp" class="pa-8 text-center" elevation="1" variant="outline">
      <div class="text-h6 mb-2">Estudo Técnico Preliminar não encontrado</div>
      <UiButton color="primary" :to="APP_ROUTES.etps.index">Voltar para lista de ETPs</UiButton>
    </UiCard>

    <template v-else>
      <!-- Progresso e Abas -->
      <UiCard class="pa-4 mb-4" elevation="1" variant="outline">
        <div class="d-flex align-center justify-space-between flex-wrap ga-3">
          <div>
            <div class="text-subtitle-2 font-weight-bold">
              Gerador de Documento (16 Seções) — {{ completion.completedCount }}/{{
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
              data-testid="btn-save-etp-draft"
              :loading="isSavingSections"
              size="sm"
              variant="outline"
              @click="handleSaveSections('draft')"
            >
              Salvar Rascunho
            </UiButton>
            <UiButton
              color="success"
              data-testid="btn-finalize-etp"
              :disabled="!completion.isReadyToFinalize"
              :loading="isSavingSections"
              prepend-icon="check"
              size="sm"
              @click="handleSaveSections('completed')"
            >
              Finalizar ETP
            </UiButton>
          </div>
        </div>
      </UiCard>

      <UiTabs v-model="activeTab" class="mb-4">
        <UiTab value="editor">Preenchimento das 16 Seções</UiTab>
        <UiTab value="preview">Pré-visualização e Exportação</UiTab>
      </UiTabs>

      <!-- Aba 1: Editor -->
      <div v-if="activeTab === 'editor'">
        <UiCard class="pa-5 mb-6" elevation="1" variant="outline">
          <div class="text-subtitle-1 font-weight-bold mb-1">Dados Solicitados ao Usuário</div>
          <div class="text-caption text-grey mb-4">
            Estes campos alimentam automaticamente as seções 02, 07, 11 e 16 do ETP.
          </div>

          <UiRow>
            <UiCol cols="12" md="6">
              <UiInput
                v-model="sectionsForm.information_number"
                data-testid="input-etp-information-number"
                :disabled="!canEdit"
                hint="Usado nas seções 02 (Necessidade) e 07 (Memória de Cálculo)"
                label="Informação nº (Unidade Requisitante) *"
                placeholder="Ex: 012/2026"
              />
            </UiCol>
            <UiCol cols="12" md="6">
              <UiInput
                v-model="sectionsForm.pca_publication_date"
                data-testid="input-etp-pca-date"
                :disabled="!canEdit"
                hint="Usada na seção 11 (Alinhamento com o Planejamento)"
                label="Data de publicação do PCA no PNCP *"
                placeholder="Ex: 15/01/2026"
              />
            </UiCol>
            <UiCol cols="12">
              <UiTextarea
                v-model="sectionsForm.responsibles_text"
                data-testid="input-etp-responsibles"
                :disabled="!canEdit"
                hint="Usado na seção 16 (Responsáveis)"
                label="Responsáveis pelo Estudo Técnico Preliminar *"
                placeholder="Ex: João da Silva – Agente Administrativo / Equipe de Planejamento"
                rows="3"
              />
            </UiCol>
          </UiRow>
        </UiCard>

        <div class="d-flex flex-column ga-3">
          <UiCard
            v-for="sec in resolvedSections"
            :key="sec.key"
            class="pa-4"
            :data-testid="`etp-editor-section-${sec.number}`"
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
                style="text-align: justify"
              >
                {{ p }}
              </p>
              <div v-if="sec.table" class="text-caption text-primary mt-2">
                [{{ sec.table.caption }}: {{ sec.table.rows.length }} linha(s) gerada(s)
                automaticamente]
              </div>
              <div v-if="sec.secondTable" class="text-caption text-primary mt-1">
                [{{ sec.secondTable.caption }}: {{ sec.secondTable.rows.length }} linha(s) gerada(s)
                automaticamente]
              </div>
            </div>
          </UiCard>
        </div>
      </div>

      <!-- Aba 2: Pré-visualização -->
      <EtpDocumentPreview
        v-else
        :demand-name="etp.demands?.name || ''"
        :etp-number="etp.etp_number"
        :is-exporting-pdf="isExportingPdf"
        :sections="resolvedSections"
        @copy-text="handleCopyPlainText"
        @export-pdf="handleExportPdf"
        @print="handlePrint"
      />
    </template>

    <!-- Modal: Editar Metadados do ETP -->
    <UiModal
      v-model="editModal.isOpen.value"
      max-width="640px"
      title="Editar Dados Gerais do ETP"
      transparent-header
    >
      <UiAlert v-if="editModal.error.value" class="mb-4" type="error" variant="soft">
        {{ editModal.error.value }}
      </UiAlert>

      <UiRow>
        <UiCol cols="12" sm="6">
          <UiInput
            v-model="etpNumberField"
            data-testid="edit-etp-number"
            :error-messages="errors.etp_number"
            hint="Formato: 00000/YYYY"
            label="Número do ETP *"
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
            v-model="justificationField"
            :error-messages="errors.justification"
            label="Justificativa / Objeto (Opcional)"
            rows="3"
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
        <UiButton
          color="primary"
          data-testid="btn-save-etp-edit"
          :loading="editModal.isSaving.value"
          @click="saveEdit"
        >
          Salvar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal: Confirmar Exclusão -->
    <UiModal
      v-model="deleteModal.isOpen.value"
      max-width="460px"
      title="Excluir ETP"
      transparent-header
    >
      <UiAlert v-if="deleteModal.error.value" class="mb-3" type="error" variant="soft">
        {{ deleteModal.error.value }}
      </UiAlert>
      <p class="text-body-2">
        Tem certeza que deseja excluir o ETP <strong>{{ etp?.etp_number }}</strong
        >? Os produtos da demanda não serão removidos, apenas o documento ETP.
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
          Excluir ETP
        </UiButton>
      </template>
    </UiModal>
  </UiContainer>
</template>
