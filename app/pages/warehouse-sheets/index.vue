<script setup lang="ts">
  import {
    collectExpenseNatureIdsFromDemands,
    type PastDemandExpenseNatureSummary,
    type WarehouseSheetPopulateMode,
    type WarehouseSheetWithSummary,
  } from '~/composables/useWarehouseSheets'
  import type { ExpenseNatureRow } from '~/composables/useExpenseNatures'
  import {
    warehouseSheetEditSchema,
    warehouseSheetFormSchema,
  } from '~/schemas/forms/warehouse-sheet'
  import { formatDate } from '~/utils/formatters'

  definePageMeta({
    icon: 'table',
    middleware: ['uge'],
    navLabel: 'Planilhas Almoxarifado',
    navSubtitle: 'Levantamento anual de compras para o almoxarifado',
    navColor: 'indigo',
    navGroup: 'management',
    navOrder: 13,
    roles: ['admin', 'uge'],
    showIn: ['drawer', 'home'],
  })

  useHead({ title: 'Planilhas para Almoxarifado' })

  const router = useRouter()
  const toast = useToast()
  const {
    fetchSheets,
    fetchPastDemandsWithExpenseNatures,
    createSheet,
    updateSheetMetadata,
    deleteSheet,
    fetchSheetById,
  } = useWarehouseSheets()
  const { fetchExpenseNatures } = useExpenseNatures()
  const { printWarehouseSheet } = useWarehouseSheetReports()

  const searchQuery = ref('')
  const selectedTargetYear = ref<number | null>(null)
  const createModal = useFormModal()
  const editModal = useFormModal<WarehouseSheetWithSummary>()
  const deleteModal = useFormModal<WarehouseSheetWithSummary>()

  const editTitle = ref('')
  const editDescription = ref('')

  const currentYear = new Date().getFullYear()
  const formTitle = ref(`Levantamento Almoxarifado — Compras ${currentYear + 1}`)
  const formReferenceYear = ref<number>(currentYear)
  const formSourceMode = ref<'natures' | 'demands'>('natures')
  const formExpenseNatureIds = ref<string[]>([])
  const formSelectedDemandIds = ref<string[]>([])
  const formDescription = ref('')
  const formPopulateMode = ref<WarehouseSheetPopulateMode>('all_active')

  const populateModeOptions: Array<{ title: string; value: WarehouseSheetPopulateMode }> = [
    {
      title: 'Carregar todos os produtos ativos das naturezas selecionadas (Recomendado)',
      value: 'all_active',
    },
    {
      title: 'Carregar apenas produtos com compra registrada no ano base',
      value: 'purchased_only',
    },
    {
      title: 'Começar planilha vazia (adicionar produtos manualmente)',
      value: 'empty',
    },
  ]

  const {
    data: loadedData,
    pending,
    refresh,
  } = useAsyncData('warehouse-sheets-list', async () => {
    const [sheets, naturesRes, pastDemands] = await Promise.all([
      fetchSheets(),
      fetchExpenseNatures(1, 500),
      fetchPastDemandsWithExpenseNatures(),
    ])
    return {
      sheets,
      natures: (naturesRes.data || []) as ExpenseNatureRow[],
      pastDemands,
    }
  })

  const sheets = computed<WarehouseSheetWithSummary[]>(() => loadedData.value?.sheets || [])
  const natures = computed<ExpenseNatureRow[]>(() =>
    (loadedData.value?.natures || []).filter((n) => n.is_active),
  )
  const pastDemands = computed<PastDemandExpenseNatureSummary[]>(
    () => loadedData.value?.pastDemands || [],
  )

  const natureMap = computed<Map<string, ExpenseNatureRow>>(() => {
    const map = new Map<string, ExpenseNatureRow>()
    for (const n of loadedData.value?.natures || []) {
      map.set(n.id, n)
    }
    return map
  })

  const natureOptions = computed(() =>
    natures.value.map((n) => ({
      title: `${n.id} — ${n.name}`,
      value: n.id,
    })),
  )

  const pastDemandOptions = computed(() =>
    pastDemands.value.map((d) => {
      const natureCount = d.expense_nature_ids.length
      const natureLabel = `${natureCount} ${natureCount === 1 ? 'natureza' : 'naturezas'}`
      const identifier = d.internal_process_number ? `${d.internal_process_number} — ` : ''
      return {
        title: `${d.year} • ${identifier}${d.name} (${natureLabel})`,
        value: d.id,
      }
    }),
  )

  const resolvedDemandNatureIds = computed<string[]>(() =>
    collectExpenseNatureIdsFromDemands(pastDemands.value, formSelectedDemandIds.value),
  )

  const targetYearOptions = computed(() => {
    const years = Array.from(new Set(sheets.value.map((s) => s.target_year))).sort((a, b) => b - a)
    return years.map((yr) => ({ title: `Compras ${yr}`, value: yr }))
  })

  const filteredSheets = computed<WarehouseSheetWithSummary[]>(() => {
    const q = searchQuery.value.trim().toLowerCase()
    return sheets.value.filter((sheet) => {
      if (selectedTargetYear.value && sheet.target_year !== selectedTargetYear.value) {
        return false
      }
      if (!q) return true
      const natureNames = sheet.expense_nature_ids
        .map((id) => `${id} ${natureMap.value.get(id)?.name || ''}`)
        .join(' ')
        .toLowerCase()
      return (
        sheet.title.toLowerCase().includes(q) ||
        (sheet.description || '').toLowerCase().includes(q) ||
        String(sheet.reference_year).includes(q) ||
        String(sheet.target_year).includes(q) ||
        natureNames.includes(q)
      )
    })
  })

  const computedTargetYear = computed<number>(() => {
    const parsed = Number(formReferenceYear.value)
    return Number.isInteger(parsed) ? parsed + 1 : currentYear + 1
  })

  watch(formReferenceYear, (newYear, oldYear) => {
    const prevAutoTitle = `Levantamento Almoxarifado — Compras ${Number(oldYear) + 1}`
    if (!formTitle.value.trim() || formTitle.value === prevAutoTitle) {
      formTitle.value = `Levantamento Almoxarifado — Compras ${Number(newYear) + 1}`
    }
  })

  const openCreateModal = () => {
    formReferenceYear.value = currentYear
    formTitle.value = `Levantamento Almoxarifado — Compras ${currentYear + 1}`
    formSourceMode.value = 'natures'
    formExpenseNatureIds.value = []
    formSelectedDemandIds.value = []
    formDescription.value = ''
    formPopulateMode.value = 'all_active'
    createModal.openAdd()
  }

  const handleCreateSheet = async () => {
    let effectiveExpenseNatureIds = formExpenseNatureIds.value
    let sourceDemandLabels: string[] | undefined

    if (formSourceMode.value === 'demands') {
      if (formSelectedDemandIds.value.length === 0) {
        createModal.error.value = 'Selecione pelo menos uma demanda passada.'
        return
      }
      effectiveExpenseNatureIds = resolvedDemandNatureIds.value
      const selectedSet = new Set(formSelectedDemandIds.value)
      sourceDemandLabels = pastDemands.value
        .filter((d) => selectedSet.has(d.id))
        .map((d) => d.internal_process_number || d.name)
    }

    const parsed = warehouseSheetFormSchema.safeParse({
      title: formTitle.value,
      reference_year: formReferenceYear.value,
      expense_nature_ids: effectiveExpenseNatureIds,
      description: formDescription.value,
    })

    if (!parsed.success) {
      createModal.error.value =
        parsed.error.issues[0]?.message || 'Verifique os campos obrigatórios.'
      return
    }

    await createModal.executeSave(async () => {
      const created = await createSheet({
        title: parsed.data.title,
        reference_year: parsed.data.reference_year,
        expense_nature_ids: parsed.data.expense_nature_ids,
        description: parsed.data.description,
        populateMode: formPopulateMode.value,
        sourceDemandLabels,
      })
      createModal.close()
      toast.success('Planilha criada com sucesso!')
      await router.push(APP_ROUTES.warehouseSheets.detail(created.id))
    })
  }

  const getSheetStats = (sheet: WarehouseSheetWithSummary) => {
    const items = sheet.warehouse_sheet_items || []
    const total = items.length
    const filled = items.filter((i) => Number(i.requested_quantity) > 0).length
    const transferred = items.filter((i) => Boolean(i.transferred_demand_id)).length
    return { total, filled, transferred }
  }

  const handleQuickPrint = async (sheet: WarehouseSheetWithSummary) => {
    try {
      const fullSheet = await fetchSheetById(sheet.id)
      if (!fullSheet) {
        toast.error('Planilha não encontrada.')
        return
      }
      const labels = fullSheet.expense_nature_ids.map((id) => {
        const n = natureMap.value.get(id)
        return n ? `${n.id} - ${n.name}` : id
      })
      await printWarehouseSheet(fullSheet, { expenseNatureLabels: labels })
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Erro ao imprimir planilha.')
    }
  }

  const openEditModal = (sheet: WarehouseSheetWithSummary) => {
    editTitle.value = sheet.title
    editDescription.value = sheet.description || ''
    editModal.openForTarget(sheet)
  }

  const handleSaveEdit = async () => {
    const target = editModal.target.value
    if (!target) return

    const parsed = warehouseSheetEditSchema.safeParse({
      title: editTitle.value,
      description: editDescription.value,
    })

    if (!parsed.success) {
      editModal.error.value = parsed.error.issues[0]?.message || 'Verifique os campos obrigatórios.'
      return
    }

    await editModal.executeSave(async () => {
      await updateSheetMetadata(target.id, {
        title: parsed.data.title,
        description: parsed.data.description,
      })
      editModal.close()
      toast.success('Levantamento atualizado com sucesso!')
      await refresh()
    })
  }

  const handleConfirmDelete = async () => {
    const target = deleteModal.target.value
    if (!target) return

    await deleteModal.executeSave(async () => {
      await deleteSheet(target.id)
      deleteModal.close()
      toast.success('Planilha excluída com sucesso.')
      await refresh()
    })
  }
</script>

<template>
  <div>
    <UiPageHeader
      subtitle="Gere planilhas por natureza de despesa com histórico do ano base para o almoxarifado definir quantidades de compra"
      title="Planilhas para Almoxarifado"
    >
      <template #actions>
        <UiButton
          color="primary"
          prepend-icon="add"
          rounded="lg"
          size="sm"
          variant="solid"
          @click="openCreateModal"
        >
          Nova Planilha
        </UiButton>
      </template>
    </UiPageHeader>

    <UiContainer>
      <!-- Filtros -->
      <UiCard border class="mb-5" elevation="0" rounded="xl">
        <UiRow align="center" density="compact">
          <UiCol cols="12" md="7">
            <UiInput
              v-model="searchQuery"
              clearable
              density="compact"
              hide-details
              label="Buscar planilha..."
              placeholder="Título, ano ou natureza de despesa..."
              prepend-inner-icon="search"
              size="sm"
            />
          </UiCol>
          <UiCol cols="12" md="3">
            <UiSelect
              v-model="selectedTargetYear"
              clearable
              density="compact"
              hide-details
              item-title="title"
              item-value="value"
              :items="targetYearOptions"
              label="Ano de Compra"
              size="sm"
            />
          </UiCol>
          <UiCol class="d-flex justify-end" cols="12" md="2">
            <UiButton
              color="default"
              :loading="pending"
              prepend-icon="refresh"
              size="sm"
              variant="outline"
              @click="refresh"
            >
              Atualizar
            </UiButton>
          </UiCol>
        </UiRow>
      </UiCard>

      <!-- Carregando -->
      <div v-if="pending && sheets.length === 0" class="d-flex justify-center py-12">
        <UiProgressCircular color="primary" indeterminate size="40" width="3" />
      </div>

      <!-- Estado Vazio -->
      <UiCard v-else-if="filteredSheets.length === 0" border elevation="0" rounded="xl">
        <div class="text-center py-12">
          <UiAvatar class="mb-3" color="indigo" rounded="circle" size="56" variant="soft">
            <UiIcon name="table" size="28" />
          </UiAvatar>
          <div class="text-subtitle-1 font-weight-bold mb-1">Nenhuma planilha encontrada</div>
          <div class="text-body-2 text-medium-emphasis mb-4">
            Crie uma planilha escolhendo o ano base de compras e uma ou mais naturezas de despesa.
          </div>
          <UiButton color="primary" prepend-icon="add" variant="solid" @click="openCreateModal">
            Criar Primeira Planilha
          </UiButton>
        </div>
      </UiCard>

      <!-- Lista de Planilhas -->
      <UiRow v-else>
        <UiCol v-for="sheet in filteredSheets" :key="sheet.id" cols="12" lg="6">
          <UiCard border class="h-100 d-flex flex-column" elevation="0" rounded="xl">
            <template #header>
              <div class="d-flex align-center justify-space-between w-100 gap-2 flex-wrap">
                <div class="d-flex align-center gap-2 min-w-0">
                  <UiAvatar color="indigo" rounded="lg" size="36" variant="soft">
                    <UiIcon name="table" size="18" />
                  </UiAvatar>
                  <div class="min-w-0">
                    <div class="text-subtitle-2 font-weight-bold text-truncate">
                      {{ sheet.title }}
                    </div>
                    <div class="text-caption text-medium-emphasis">
                      Criada em {{ formatDate(sheet.created_at) }}
                      <span v-if="sheet.profiles?.name"> por {{ sheet.profiles.name }}</span>
                    </div>
                  </div>
                </div>
                <UiChip color="primary" label size="xs" variant="soft">
                  Base {{ sheet.reference_year }} → Compras {{ sheet.target_year }}
                </UiChip>
              </div>
            </template>

            <div class="d-flex flex-column gap-3 flex-grow-1">
              <!-- Naturezas de Despesa -->
              <div class="d-flex flex-wrap gap-1">
                <UiChip
                  v-for="natId in sheet.expense_nature_ids"
                  :key="natId"
                  color="default"
                  label
                  size="xs"
                  variant="soft"
                >
                  {{ natId }}
                  <span v-if="natureMap.get(natId)"> — {{ natureMap.get(natId)?.name }}</span>
                </UiChip>
              </div>

              <div v-if="sheet.description" class="text-caption text-medium-emphasis">
                {{ sheet.description }}
              </div>

              <!-- Resumo de Itens -->
              <div class="d-flex flex-wrap gap-2 mt-auto pt-2">
                <UiChip color="default" label size="xs" variant="outline">
                  {{ getSheetStats(sheet).total }} item(ns)
                </UiChip>
                <UiChip color="info" label size="xs" variant="soft">
                  {{ getSheetStats(sheet).filled }} preenchido(s)
                </UiChip>
                <UiChip
                  :color="getSheetStats(sheet).transferred > 0 ? 'success' : 'default'"
                  label
                  size="xs"
                  variant="soft"
                >
                  {{ getSheetStats(sheet).transferred }} transportado(s)
                </UiChip>
              </div>
            </div>

            <template #actions>
              <UiButton
                color="default"
                prepend-icon="edit"
                size="xs"
                variant="ghost"
                @click="openEditModal(sheet)"
              >
                Editar
              </UiButton>
              <UiButton
                color="default"
                prepend-icon="printer"
                size="xs"
                variant="ghost"
                @click="handleQuickPrint(sheet)"
              >
                Imprimir
              </UiButton>
              <UiButton
                v-if="getSheetStats(sheet).transferred === 0"
                color="error"
                prepend-icon="deleteOutline"
                size="xs"
                variant="ghost"
                @click="deleteModal.openForTarget(sheet)"
              >
                Excluir
              </UiButton>
              <UiSpacer />
              <UiButton
                color="primary"
                prepend-icon="next"
                size="sm"
                :to="APP_ROUTES.warehouseSheets.detail(sheet.id)"
                variant="soft"
              >
                Abrir Planilha
              </UiButton>
            </template>
          </UiCard>
        </UiCol>
      </UiRow>
    </UiContainer>

    <!-- Modal: Nova Planilha -->
    <UiModal
      v-model="createModal.isOpen.value"
      max-width="600px"
      :persistent="createModal.isSaving.value"
      title="Nova Planilha para Almoxarifado"
    >
      <div class="d-flex flex-column gap-4">
        <UiAlert
          v-if="createModal.error.value"
          color="error"
          icon="alert"
          rounded="lg"
          size="sm"
          variant="soft"
        >
          {{ createModal.error.value }}
        </UiAlert>

        <UiRow density="compact">
          <UiCol cols="12" sm="5">
            <UiInput
              v-model.number="formReferenceYear"
              label="Ano Base (Compras Efetuadas)"
              max="2100"
              min="1990"
              type="number"
            />
          </UiCol>
          <UiCol class="d-flex align-center" cols="12" sm="7">
            <UiAlert
              class="w-100"
              color="primary"
              icon="calendar"
              rounded="lg"
              size="sm"
              variant="soft"
            >
              Ano de compras a planejar: <strong>{{ computedTargetYear }}</strong>
            </UiAlert>
          </UiCol>
        </UiRow>

        <UiInput
          v-model="formTitle"
          label="Título da Planilha"
          placeholder="Ex: Levantamento Material de Consumo — Compras 2027"
        />

        <UiTabs v-model="formSourceMode" color="primary" density="comfortable">
          <UiTab value="natures">
            <div class="d-flex align-center gap-2">
              <UiIcon name="categories" size="18" />
              <span>Por Natureza de Despesa</span>
            </div>
          </UiTab>
          <UiTab value="demands">
            <div class="d-flex align-center gap-2">
              <UiIcon name="history" size="18" />
              <span>A partir de Demandas Passadas</span>
            </div>
          </UiTab>
        </UiTabs>

        <UiAutocomplete
          v-if="formSourceMode === 'natures'"
          v-model="formExpenseNatureIds"
          chips
          closable-chips
          item-title="title"
          item-value="value"
          :items="natureOptions"
          label="Natureza(s) de Despesa"
          multiple
          placeholder="Selecione uma ou mais naturezas de despesa..."
        />

        <div v-else class="d-flex flex-column gap-3">
          <UiAlert
            v-if="pastDemands.length === 0"
            color="info"
            icon="info"
            rounded="lg"
            size="sm"
            variant="soft"
          >
            Nenhuma demanda com produtos vinculados foi encontrada para extrair naturezas de
            despesa.
          </UiAlert>
          <template v-else>
            <UiAutocomplete
              v-model="formSelectedDemandIds"
              chips
              closable-chips
              item-title="title"
              item-value="value"
              :items="pastDemandOptions"
              label="Demanda(s) Passada(s)"
              multiple
              placeholder="Busque por ano, número interno ou nome da demanda..."
            />

            <div
              v-if="resolvedDemandNatureIds.length > 0"
              class="rounded-lg border pa-3 bg-surface"
            >
              <div class="text-caption font-weight-bold text-medium-emphasis mb-2">
                Naturezas de despesa identificadas ({{ resolvedDemandNatureIds.length }})
              </div>
              <div class="d-flex flex-wrap gap-1">
                <UiChip
                  v-for="natId in resolvedDemandNatureIds"
                  :key="natId"
                  color="primary"
                  label
                  size="xs"
                  variant="soft"
                >
                  {{ natId }}
                  <span v-if="natureMap.get(natId)"> — {{ natureMap.get(natId)?.name }}</span>
                </UiChip>
              </div>
            </div>
          </template>
        </div>

        <UiSelect
          v-model="formPopulateMode"
          item-title="title"
          item-value="value"
          :items="populateModeOptions"
          label="Preenchimento inicial de produtos"
        />

        <UiTextarea
          v-model="formDescription"
          label="Instruções para o Almoxarifado (Opcional)"
          placeholder="Ex: Considerar estoque atual e previsão de consumo trimestral..."
          rows="2"
        />
      </div>

      <template #actions>
        <UiSpacer />
        <UiButton
          color="default"
          :disabled="createModal.isSaving.value"
          variant="ghost"
          @click="createModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="primary"
          :loading="createModal.isSaving.value"
          prepend-icon="check"
          variant="solid"
          @click="handleCreateSheet"
        >
          Criar Planilha
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal: Editar Levantamento -->
    <UiModal
      v-model="editModal.isOpen.value"
      max-width="520px"
      :persistent="editModal.isSaving.value"
      title="Editar Levantamento"
    >
      <div class="d-flex flex-column gap-4">
        <UiAlert
          v-if="editModal.error.value"
          color="error"
          icon="alert"
          rounded="lg"
          size="sm"
          variant="soft"
        >
          {{ editModal.error.value }}
        </UiAlert>

        <UiInput
          v-model="editTitle"
          label="Nome / Título do Levantamento"
          placeholder="Ex: Levantamento Material de Consumo — Compras 2027"
        />

        <UiTextarea
          v-model="editDescription"
          label="Instruções para o Almoxarifado (Opcional)"
          placeholder="Ex: Considerar estoque atual e previsão de consumo..."
          rows="2"
        />
      </div>

      <template #actions>
        <UiSpacer />
        <UiButton
          color="default"
          :disabled="editModal.isSaving.value"
          variant="ghost"
          @click="editModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="primary"
          :loading="editModal.isSaving.value"
          prepend-icon="save"
          variant="solid"
          @click="handleSaveEdit"
        >
          Salvar Alterações
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal: Confirmar Exclusão -->
    <UiModal v-model="deleteModal.isOpen.value" max-width="440px" title="Excluir Planilha">
      <div class="d-flex flex-column gap-3">
        <UiAlert v-if="deleteModal.error.value" color="error" rounded="lg" size="sm" variant="soft">
          {{ deleteModal.error.value }}
        </UiAlert>
        <div class="text-body-2">
          Deseja excluir a planilha
          <strong>{{ deleteModal.target.value?.title }}</strong
          >? Esta ação não pode ser desfeita.
        </div>
      </div>

      <template #actions>
        <UiSpacer />
        <UiButton
          color="default"
          :disabled="deleteModal.isSaving.value"
          variant="ghost"
          @click="deleteModal.close()"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="error"
          :loading="deleteModal.isSaving.value"
          variant="solid"
          @click="handleConfirmDelete"
        >
          Excluir
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
