<script setup lang="ts">
  import { padAndFormatRg, formatCpf, formatCitizenName } from '~/utils/formatters'
  import {
    IIRGD_STATUS_LABELS,
    IIRGD_STATUS_COLORS,
    getAllowedIirgdStatusSelectOptions,
    type IirgdDemandStatus,
  } from '~/constants/iirgd-status'
  import { IIRGD_STATION_CODES } from '~/constants/iirgd-stations'
  import { iirgdStatusChangeFormSchema } from '~/schemas/forms/iirgd-status-change'
  import type { IirgdDemand } from '~/composables/useIirgdDemands'
  import {
    findPotentialDuplicateDemands,
    type IirgdDemandComparison,
  } from '~/utils/iirgdDuplicates'
  const stationCodes = IIRGD_STATION_CODES
  const { canManageIirgd, canMarkIirgdOtherPending, canDeleteIirgdDemand } = usePermissions()
  const toast = useToast()

  definePageMeta({ middleware: ['iirgd'] })
  const route = useRoute()
  const router = useRouter()

  const {
    fetchDemandById,
    updateDemand,
    deleteDemand,
    dismissDuplicatePair,
    fetchCitizenHistory,
    fetchDemandStatusHistory,
    fetchOlderUnconcludedDemand,
  } = useIirgdDemands()
  const { refreshPendingIirgdDuplicates } = usePendingTasks()
  const { fetchAllActiveDocumentTypes, createPendingDocumentType } = useIirgdDocumentTypes()

  const demandId = route.params.id as string

  // Fetch active document types for the combobox
  const { data: activeDocumentTypes } = useAsyncData('active-iirgd-doc-types', () =>
    fetchAllActiveDocumentTypes(),
  )

  const { fetchSettings, computePriority } = useIirgdSettings()
  const { data: slaSettings } = useAsyncData('iirgd-settings', fetchSettings)

  const {
    data: demandRaw,
    pending,
    refresh: refreshDemand,
  } = useAsyncData(`iirgd-demand-${demandId}`, async () => {
    try {
      return await fetchDemandById(demandId)
    } catch (e) {
      console.error(e)
      return null
    }
  })

  const demand = computed(() => {
    if (!demandRaw.value) return null
    return {
      ...demandRaw.value,
      priority: computePriority(demandRaw.value, slaSettings.value || null),
    }
  })

  const { data: history, refresh: refreshHistory } = useAsyncData(
    `iirgd-history-${demandId}`,
    async () => {
      if (demand.value?.citizen_id) {
        return await fetchCitizenHistory(demand.value.citizen_id)
      }
      return []
    },
    { watch: [demand] },
  )

  const { data: statusHistory, refresh: refreshStatusHistory } = useAsyncData(
    `iirgd-status-history-${demandId}`,
    async () => {
      return await fetchDemandStatusHistory(demandId)
    },
  )

  const { data: olderUnconcludedDemand, refresh: refreshOlderDemand } = useAsyncData(
    `iirgd-older-demand-${demandId}`,
    async () => {
      if (!demand.value?.citizen_id) return null
      return await fetchOlderUnconcludedDemand(
        demandId,
        demand.value.citizen_id,
        demand.value.created_at,
      )
    },
    { watch: [demand] },
  )

  const isStatusBlocked = computed(() => Boolean(olderUnconcludedDemand.value))

  const duplicateComparisons = computed<IirgdDemandComparison[]>(() =>
    findPotentialDuplicateDemands(
      demand.value as IirgdDemand | null,
      (history.value || []) as IirgdDemand[],
    ),
  )

  const duplicateComparisonById = computed<Map<string, IirgdDemandComparison>>(() => {
    const map = new Map<string, IirgdDemandComparison>()
    for (const comp of duplicateComparisons.value) {
      if (comp.otherDemand.id) {
        map.set(comp.otherDemand.id, comp)
      }
    }
    return map
  })

  const topSuspiciousDuplicate = computed<IirgdDemandComparison | null>(() => {
    return (
      duplicateComparisons.value.find(
        (c) =>
          (c.likelihood === 'high' || c.likelihood === 'medium') &&
          !(demand.value?.duplicate_reviewed_at && c.otherDemand.duplicate_reviewed_at),
      ) || null
    )
  })

  // Compare Modal state
  const isCompareModalOpen = ref(false)
  const selectedComparison = ref<IirgdDemandComparison | null>(null)
  const isDismissingDuplicate = ref(false)

  const openCompareModal = (comparison: IirgdDemandComparison) => {
    selectedComparison.value = comparison
    isCompareModalOpen.value = true
  }

  const handleDismissDuplicate = async (demandIds: string[]) => {
    isDismissingDuplicate.value = true
    try {
      await dismissDuplicatePair(demandIds)
      isCompareModalOpen.value = false
      toast.success('Solicitações confirmadas como distintas.')
      await Promise.all([refresh(), refreshPendingIirgdDuplicates()])
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao dispensar alerta de duplicidade.')
    } finally {
      isDismissingDuplicate.value = false
    }
  }

  // Delete Modal state (admin only)
  const deleteModal = useFormModal<IirgdDemand>()

  const openDeleteModal = (target: IirgdDemand) => {
    isCompareModalOpen.value = false
    deleteModal.openForTarget(target)
  }

  const handleConfirmDelete = async (reason: string) => {
    const target = deleteModal.target.value
    if (!target?.id) return

    const deletingCurrent = target.id === demandId
    const citizenIdForRedirect = demand.value?.citizen_id
    const remainingOtherId =
      duplicateComparisons.value.find((c) => c.otherDemand.id && c.otherDemand.id !== target.id)
        ?.otherDemand.id || null

    await deleteModal.executeSave(async () => {
      await deleteDemand(target.id!, reason)
      deleteModal.close()
      toast.success('Demanda excluída definitivamente com sucesso.')
      await refreshPendingIirgdDuplicates()

      if (deletingCurrent) {
        if (remainingOtherId) {
          await router.push(APP_ROUTES.iirgd.detail(remainingOtherId))
        } else if (citizenIdForRedirect) {
          await router.push(APP_ROUTES.iirgd.citizenDetail(citizenIdForRedirect))
        } else {
          await router.push(APP_ROUTES.iirgd.index)
        }
      } else {
        await refresh()
      }
    })
  }

  const refresh = async () => {
    await Promise.all([
      refreshDemand(),
      refreshHistory(),
      refreshStatusHistory(),
      refreshOlderDemand(),
    ])
  }

  // Modal State para Editar Observação/Status
  const canEditStatus = computed(() => {
    return canManageIirgd.value || canMarkIirgdOtherPending(demand.value?.status)
  })

  const canEditData = computed(() => {
    return canManageIirgd.value || demand.value?.status === 'new'
  })

  const isEditing = ref(false)
  const isSaving = ref(false)
  const editError = ref('')

  const { errors, defineField, resetForm, handleSubmit } = useZodForm(iirgdStatusChangeFormSchema, {
    status: 'new',
    observation: '',
    station_code: '',
    document_type_id: '',
  })
  const [status] = defineField('status')
  const [observation] = defineField('observation')
  const [stationCode] = defineField('station_code')
  const [documentTypeId] = defineField('document_type_id')

  // Achatar os grupos para o UiSelect formatando com o nome do grupo
  const statusOptions = computed(() =>
    getAllowedIirgdStatusSelectOptions(
      canManageIirgd.value,
      (demand.value?.status as IirgdDemandStatus) || null,
    ),
  )

  const openEditModal = () => {
    if (demand.value) {
      resetForm({
        values: {
          status: (demand.value.status as IirgdDemandStatus) || 'new',
          observation: demand.value.observation || '',
          station_code: demand.value.station_code || '',
          document_type_id: demand.value.document_type_id || '',
        },
      })
      editError.value = ''
      isEditing.value = true
    }
  }

  const closeEditModal = () => {
    isEditing.value = false
  }

  const saveEdit = handleSubmit(async (formValues) => {
    try {
      isSaving.value = true
      editError.value = ''

      let finalDocumentTypeId = formValues.document_type_id
      if (
        finalDocumentTypeId &&
        !/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
          finalDocumentTypeId,
        )
      ) {
        const newType = await createPendingDocumentType(finalDocumentTypeId)
        finalDocumentTypeId = newType.id
      }

      await updateDemand(demandId, {
        status: isStatusBlocked.value
          ? (demand.value?.status as IirgdDemandStatus)
          : formValues.status,
        observation: formValues.observation,
        station_code: formValues.station_code,
        document_type_id: finalDocumentTypeId || undefined,
      })

      await refresh()
      closeEditModal()
    } catch (e: unknown) {
      editError.value = e instanceof Error ? e.message : 'Ocorreu um erro ao atualizar.'
    } finally {
      isSaving.value = false
    }
  })

  useHead({
    title: computed(() =>
      demand.value
        ? `Demanda IIRGD: ${formatCitizenName(demand.value.iirgd_citizens?.name)}`
        : 'Detalhes IIRGD',
    ),
  })
</script>

<template>
  <div>
    <div class="mb-6">
      <UiButton
        color="default"
        prepend-icon="arrowLeft"
        variant="ghost"
        @click="router.push(APP_ROUTES.iirgd.index)"
      >
        Voltar para Demandas IIRGD
      </UiButton>
    </div>

    <!-- Loading state -->
    <div v-if="pending" class="d-flex justify-center my-16">
      <UiProgressCircular color="primary" indeterminate size="48" width="3" />
    </div>

    <div v-else-if="demand">
      <UiRow justify="center">
        <UiCol cols="12" lg="10" xl="9">
          <UiAlert v-if="topSuspiciousDuplicate" class="mb-6" type="info" variant="soft">
            <div class="d-flex align-center justify-space-between flex-wrap ga-3">
              <div>
                <strong>Possível duplicidade detectada:</strong> Este cidadão possui outra
                solicitação semelhante ({{ topSuspiciousDuplicate.reasons.join(' · ') }}).
              </div>
              <UiButton
                color="primary"
                prepend-icon="searchDocument"
                size="sm"
                variant="solid"
                @click="openCompareModal(topSuspiciousDuplicate)"
              >
                Comparar Solicitações
              </UiButton>
            </div>
          </UiAlert>

          <UiAlert v-if="isStatusBlocked" class="mb-6" type="warning" variant="soft">
            <strong>Atenção:</strong> Este cidadão possui uma solicitação anterior (cadastrada em
            {{
              olderUnconcludedDemand?.created_at
                ? new Date(olderUnconcludedDemand.created_at).toLocaleDateString('pt-BR')
                : ''
            }}) ainda não concluída. O status desta demanda não poderá ser alterado até a conclusão
            da solicitação anterior.
          </UiAlert>

          <!-- Cabeçalho Principal -->
          <div class="d-flex align-center flex-wrap ga-4 mb-8">
            <UiIcon color="primary" name="userBadge" size="40" />
            <div>
              <div class="text-h5 font-weight-bold">
                {{ formatCitizenName(demand.iirgd_citizens?.name) }}
              </div>
              <div class="text-subtitle-2 text-medium-emphasis">
                Atendimento IIRGD · Posto {{ demand.station_code }}
              </div>
            </div>
            <UiSpacer />
            <UiChip
              :color="IIRGD_STATUS_COLORS[demand.status as IirgdDemandStatus] || 'default'"
              label
              size="default"
              variant="soft"
            >
              {{
                IIRGD_STATUS_LABELS[demand.status as IirgdDemandStatus] ||
                demand.status ||
                'Não informado'
              }}
            </UiChip>
            <UiChip
              v-if="demand.priority === 'delay'"
              color="error"
              label
              size="default"
              variant="solid"
            >
              Atraso
            </UiChip>
            <UiChip
              v-else-if="demand.priority === 'alert'"
              color="warning"
              label
              size="default"
              variant="solid"
            >
              Alerta
            </UiChip>
            <UiButton
              v-if="canEditData"
              color="primary"
              prepend-icon="edit"
              variant="solid"
              @click="openEditModal"
            >
              Atualizar
            </UiButton>
            <UiButton
              v-if="canDeleteIirgdDemand"
              color="error"
              prepend-icon="deleteOutline"
              variant="soft"
              @click="openDeleteModal(demand)"
            >
              Excluir
            </UiButton>
          </div>

          <UiRow>
            <!-- Cidadão -->
            <UiCol cols="12" md="5">
              <UiCard class="h-100">
                <template #header>
                  <UiIcon color="primary" name="contactDetails" />
                  <span>Cidadão</span>
                </template>

                <div class="d-flex flex-column ga-6">
                  <div>
                    <div class="text-overline text-medium-emphasis">Nome completo</div>
                    <NuxtLink
                      class="text-body-1 font-weight-medium text-decoration-none text-primary"
                      :to="APP_ROUTES.iirgd.citizenDetail(demand.citizen_id)"
                    >
                      {{ formatCitizenName(demand.iirgd_citizens?.name) }}
                    </NuxtLink>
                  </div>

                  <div v-if="demand.iirgd_citizens?.rg">
                    <div class="text-overline text-medium-emphasis">RG (SP)</div>
                    <div class="text-body-1 font-weight-medium">
                      {{ padAndFormatRg(demand.iirgd_citizens.rg, true) }}
                    </div>
                  </div>

                  <div v-if="demand.iirgd_citizens?.other_document">
                    <div class="text-overline text-medium-emphasis">Documento de Outro Estado</div>
                    <div class="text-body-1 font-weight-medium d-flex align-center ga-2">
                      <span>{{ demand.iirgd_citizens.other_document }}</span>
                      <UiChip color="orange" label size="xs" variant="soft">Outro Estado</UiChip>
                    </div>
                  </div>

                  <div v-if="!demand.iirgd_citizens?.rg && !demand.iirgd_citizens?.other_document">
                    <div class="text-overline text-medium-emphasis">RG</div>
                    <div class="text-body-1 font-weight-medium">-</div>
                  </div>

                  <div>
                    <div class="text-overline text-medium-emphasis">CPF</div>
                    <div class="text-body-1 font-weight-medium">
                      {{ demand.iirgd_citizens?.cpf ? formatCpf(demand.iirgd_citizens.cpf) : '-' }}
                    </div>
                  </div>
                </div>
              </UiCard>
            </UiCol>

            <!-- Atendimento -->
            <UiCol cols="12" md="7">
              <UiCard class="h-100">
                <template #header>
                  <UiIcon color="primary" name="document" />
                  <span>Atendimento</span>
                </template>

                <div class="d-flex flex-column ga-6">
                  <UiRow>
                    <UiCol cols="12" sm="6">
                      <div class="text-overline text-medium-emphasis">Código do posto</div>
                      <div class="mt-1">
                        <UiChip color="blue-grey" label size="sm" variant="soft">
                          {{ demand.station_code }}
                        </UiChip>
                      </div>
                    </UiCol>
                    <UiCol cols="12" sm="6">
                      <div class="text-overline text-medium-emphasis">Tipo do documento</div>
                      <div class="text-body-1 font-weight-medium">
                        {{ demand.iirgd_document_types?.name || '-' }}
                      </div>
                    </UiCol>
                  </UiRow>

                  <div>
                    <div class="text-overline text-medium-emphasis">Observações gerais</div>
                    <div
                      v-if="demand.observation"
                      class="bg-surface-variant rounded-lg pa-3 mt-1 text-body-2"
                      style="white-space: pre-wrap"
                    >
                      {{ demand.observation }}
                    </div>
                    <div v-else class="text-body-2 text-medium-emphasis">
                      Nenhuma observação registrada.
                    </div>
                  </div>

                  <UiDivider />

                  <UiRow>
                    <UiCol cols="12" sm="4">
                      <div class="text-overline text-medium-emphasis">Criado em</div>
                      <div class="text-body-2">
                        {{ new Date(demand.created_at).toLocaleString('pt-BR') }}
                      </div>
                    </UiCol>
                    <UiCol cols="12" sm="4">
                      <div class="text-overline text-medium-emphasis">Cadastrado por</div>
                      <div class="text-body-2">{{ demand.profiles?.name || 'Sistema' }}</div>
                    </UiCol>
                    <UiCol cols="12" sm="4">
                      <div class="text-overline text-medium-emphasis">Última atualização</div>
                      <div class="text-body-2">
                        {{
                          demand.updated_at
                            ? new Date(demand.updated_at).toLocaleString('pt-BR')
                            : '-'
                        }}
                      </div>
                    </UiCol>
                  </UiRow>
                </div>
              </UiCard>
            </UiCol>
          </UiRow>

          <!-- Histórico de acompanhamento -->
          <UiCard class="mt-6">
            <template #header>
              <UiIcon color="primary" name="document" />
              <span>Histórico de acompanhamento</span>
            </template>

            <div class="text-body-2 text-medium-emphasis mb-6">
              Acompanhe a situação do atendimento e as observações registradas a cada mudança.
            </div>

            <UiTimeline v-if="statusHistory && statusHistory.length" align="start" side="end">
              <UiTimelineItem
                v-for="item in statusHistory"
                :key="item.id"
                :dot-color="IIRGD_STATUS_COLORS[item.status as IirgdDemandStatus] || 'default'"
                size="small"
              >
                <div class="d-flex flex-column pb-4">
                  <div class="d-flex align-center flex-wrap ga-2 mb-1">
                    <strong>{{
                      IIRGD_STATUS_LABELS[item.status as IirgdDemandStatus] || item.status
                    }}</strong>
                    <UiSpacer />
                    <span class="text-caption text-medium-emphasis">
                      {{ new Date(item.created_at).toLocaleString('pt-BR') }}
                    </span>
                  </div>
                  <div class="text-body-2 text-medium-emphasis">
                    por {{ item.profiles?.name || 'Sistema' }}
                  </div>
                  <div
                    v-if="item.observation"
                    class="bg-surface-variant rounded-lg pa-3 mt-2 text-body-2"
                    style="white-space: pre-wrap"
                  >
                    {{ item.observation }}
                  </div>
                </div>
              </UiTimelineItem>
            </UiTimeline>

            <div v-else class="text-center pa-4 text-medium-emphasis">
              Nenhum histórico registrado.
            </div>
          </UiCard>

          <!-- Histórico de solicitações do cidadão -->
          <UiCard class="mt-6" title="Histórico de Solicitações do Cidadão" variant="outline">
            <UiTable
              :headers="[
                { text: 'Posto', value: 'station_code' },
                { text: 'Tipo Doc.', value: 'document_type' },
                { text: 'Status', value: 'status', align: 'center' },
                { text: 'Cadastrado por', value: 'author' },
                { text: 'Observações', value: 'observation' },
                { text: 'Data', value: 'created_at', align: 'right' },
                { text: '', value: 'actions', align: 'right' },
              ]"
              :items="history || []"
            >
              <template #empty>
                <div class="pa-4 text-center text-medium-emphasis">
                  Nenhum histórico encontrado.
                </div>
              </template>
              <template #item-station_code="{ item }">
                <UiChip color="blue-grey" label size="sm" variant="soft">
                  {{ item.station_code }}
                </UiChip>
              </template>
              <template #item-document_type="{ item }">
                <div class="d-flex align-center ga-1 flex-wrap">
                  <span class="text-caption">{{ item.iirgd_document_types?.name || '-' }}</span>
                  <UiChip
                    v-if="
                      item.id !== demandId &&
                      duplicateComparisonById.get(item.id)?.likelihood === 'high'
                    "
                    color="error"
                    size="xs"
                    variant="soft"
                  >
                    Provável duplicidade
                  </UiChip>
                  <UiChip
                    v-else-if="
                      item.id !== demandId &&
                      duplicateComparisonById.get(item.id)?.likelihood === 'medium'
                    "
                    color="warning"
                    size="xs"
                    variant="soft"
                  >
                    Possível duplicidade
                  </UiChip>
                </div>
              </template>
              <template #item-status="{ item }">
                <UiChip
                  :color="IIRGD_STATUS_COLORS[item.status as IirgdDemandStatus] || 'default'"
                  label
                  size="sm"
                  variant="soft"
                >
                  {{
                    IIRGD_STATUS_LABELS[item.status as IirgdDemandStatus] ||
                    item.status ||
                    'Não informado'
                  }}
                </UiChip>
              </template>
              <template #item-author="{ item }">
                <span class="text-caption text-medium-emphasis">
                  {{ item.profiles?.name || 'Sistema' }}
                </span>
              </template>
              <template #item-observation="{ item }">
                <span
                  class="text-caption"
                  style="
                    display: block;
                    max-width: 220px;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                  "
                >
                  {{ item.observation || '-' }}
                </span>
              </template>
              <template #item-created_at="{ item }">
                <span class="text-caption text-medium-emphasis">
                  {{ new Date(item.created_at).toLocaleString('pt-BR') }}
                </span>
              </template>
              <template #item-actions="{ item }">
                <div v-if="item.id !== demandId" class="d-flex align-center justify-end ga-1">
                  <UiButton
                    v-if="duplicateComparisonById.get(item.id)"
                    color="primary"
                    prepend-icon="searchDocument"
                    size="xs"
                    variant="soft"
                    @click="openCompareModal(duplicateComparisonById.get(item.id)!)"
                  >
                    Comparar
                  </UiButton>
                  <UiActionButton
                    action="view"
                    icon="externalLink"
                    :to="APP_ROUTES.iirgd.detail(item.id)"
                    tooltip="Acessar"
                  />
                </div>
                <UiChip v-else color="primary" size="sm" variant="solid">Atual</UiChip>
              </template>
            </UiTable>
          </UiCard>
        </UiCol>
      </UiRow>
    </div>

    <div v-else>
      <UiAlert type="error" variant="soft">Demanda IIRGD não encontrada.</UiAlert>
    </div>

    <!-- Modal de Edição -->
    <UiModal v-model="isEditing" max-width="500px" title="Atualizar Demanda IIRGD">
      <UiAlert v-if="editError" class="mb-4" size="sm" type="error" variant="soft">
        {{ editError }}
      </UiAlert>

      <UiRow density="compact">
        <UiCol cols="12">
          <UiCombobox
            v-if="canEditData"
            v-model="documentTypeId"
            :error-messages="errors.document_type_id"
            item-title="name"
            item-value="id"
            :items="activeDocumentTypes || []"
            label="Tipo do Documento"
            placeholder="Selecione ou digite um novo tipo..."
          />
        </UiCol>
        <UiCol v-if="isStatusBlocked" cols="12">
          <UiAlert class="mb-2" size="sm" type="warning" variant="soft">
            Alteração de status bloqueada: este cidadão possui uma solicitação anterior ainda não
            concluída.
          </UiAlert>
        </UiCol>
        <UiCol cols="12">
          <UiSelect
            v-if="canEditStatus"
            v-model="status"
            :disabled="isStatusBlocked"
            :error-messages="errors.status"
            item-title="title"
            item-value="value"
            :items="statusOptions"
            label="Status do Atendimento"
          />
        </UiCol>
        <UiCol cols="12">
          <UiSelect
            v-model="stationCode"
            :error-messages="errors.station_code"
            :items="[...stationCodes]"
            label="Código do Posto"
            placeholder="Selecione"
          />
        </UiCol>
        <UiCol cols="12">
          <IirgdOtherPendingObservationField
            v-model="observation"
            :error-messages="errors.observation"
            :is-other-pending="status === 'other_pending'"
            label="Observações Gerais"
            :reset-key="isEditing"
            :rows="4"
          />
        </UiCol>
      </UiRow>

      <template #actions>
        <UiButton variant="ghost" @click="closeEditModal">Cancelar</UiButton>
        <UiButton color="primary" :loading="isSaving" variant="solid" @click="saveEdit">
          Salvar
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal de Comparação de Solicitações -->
    <IirgdDemandCompareModal
      v-model="isCompareModalOpen"
      :can-delete="canDeleteIirgdDemand"
      :comparison="selectedComparison"
      :current-demand="demand"
      :dismissing="isDismissingDuplicate"
      @dismiss-duplicate="handleDismissDuplicate"
      @request-delete="openDeleteModal"
    />

    <!-- Modal de Exclusão Definitiva (Admin) -->
    <IirgdDemandDeleteModal
      v-model="deleteModal.isOpen.value"
      :citizen-name="demand?.iirgd_citizens?.name"
      :demand="deleteModal.target.value"
      :error="deleteModal.error.value"
      :loading="deleteModal.isSaving.value"
      @confirm="handleConfirmDelete"
    />
  </div>
</template>
