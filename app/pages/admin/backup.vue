<script setup lang="ts">
  import { ref, computed, onMounted } from 'vue'
  import { useBackup } from '~/composables/useBackup'
  import {
    BACKUP_CATEGORIES,
    type BackupCategoryMeta,
    type BackupTableMeta,
  } from '~/constants/backup-categories'
  import type { BackupInspection, BackupSummary, RestoreResult } from '~/types/backup'

  definePageMeta({
    middleware: ['admin'],
    layout: 'default',
    icon: 'database',
    navLabel: 'Backup & Restauração',
    navSubtitle: 'Exportar e restaurar registros do sistema',
    navColor: 'indigo',
    navGroup: 'admin',
    navSubgroup: 'system',
    navOrder: 20,
    roles: ['admin'],
    showIn: ['drawer', 'admin-shortcuts'],
  })

  useHead({ title: 'Backup & Restauração - Admin' })

  const {
    isGenerating,
    isRestoring,
    isFetchingCounts,
    fetchCurrentCounts,
    generateBackup,
    inspectBackupFile,
    restoreBackup,
  } = useBackup()

  const toast = useToast()
  const currentCounts = ref<BackupSummary | null>(null)
  const inspection = ref<BackupInspection | null>(null)
  const isConfirmModalOpen = ref(false)
  const restoreResult = ref<RestoreResult | null>(null)
  const fileInputRef = ref<HTMLInputElement | null>(null)
  const isDragOver = ref(false)
  const searchQuery = ref('')
  const hideEmptyTables = ref(false)

  const totalTablesCount = computed(() =>
    BACKUP_CATEGORIES.reduce((acc, cat) => acc + cat.tables.length, 0),
  )

  const totalCurrentRecords = computed(() => {
    if (!currentCounts.value) return 0
    return Object.values(currentCounts.value).reduce((acc, val) => acc + (Number(val) || 0), 0)
  })

  const totalInspectionRecords = computed(() => {
    if (!inspection.value?.counts) return 0
    return Object.values(inspection.value.counts).reduce((acc, val) => acc + (Number(val) || 0), 0)
  })

  const totalRestoredRecords = computed(() => {
    if (!restoreResult.value?.counts) return 0
    return Object.values(restoreResult.value.counts).reduce(
      (acc, val) => acc + (Number(val) || 0),
      0,
    )
  })

  const isComparingBackup = computed(() => Boolean(inspection.value?.isValid))

  const getCurrentTableCount = (key: keyof BackupSummary): number => {
    return Number(currentCounts.value?.[key] ?? 0)
  }

  const getBackupTableCount = (key: keyof BackupSummary): number => {
    return Number(inspection.value?.counts?.[key] ?? 0)
  }

  const getCategoryTotal = (
    cat: BackupCategoryMeta,
    source: 'current' | 'backup' = 'current',
  ): number => {
    return cat.tables.reduce((acc, tbl) => {
      const val = source === 'backup' ? getBackupTableCount(tbl.key) : getCurrentTableCount(tbl.key)
      return acc + val
    }, 0)
  }

  const filteredCategories = computed<BackupCategoryMeta[]>(() => {
    const query = searchQuery.value.trim().toLowerCase()
    const result: BackupCategoryMeta[] = []

    for (const cat of BACKUP_CATEGORIES) {
      const categoryMatches = query.length > 0 && cat.title.toLowerCase().includes(query)
      const matchingTables = cat.tables.filter((tbl: BackupTableMeta) => {
        const textMatch =
          !query ||
          categoryMatches ||
          tbl.label.toLowerCase().includes(query) ||
          tbl.key.toLowerCase().includes(query)
        if (!textMatch) return false

        if (hideEmptyTables.value) {
          const curr = getCurrentTableCount(tbl.key)
          const bkp = isComparingBackup.value ? getBackupTableCount(tbl.key) : 0
          return curr > 0 || bkp > 0
        }

        return true
      })

      if (matchingTables.length > 0) {
        result.push({
          ...cat,
          tables: matchingTables,
        })
      }
    }

    return result
  })

  const visibleTablesCount = computed(() =>
    filteredCategories.value.reduce((acc, cat) => acc + cat.tables.length, 0),
  )

  const formatNumber = (value: number): string => value.toLocaleString('pt-BR')

  const loadCounts = async () => {
    try {
      currentCounts.value = await fetchCurrentCounts()
    } catch (e: unknown) {
      console.error(e)
      toast.error('Erro ao carregar totais do banco de dados.')
    }
  }

  onMounted(() => {
    loadCounts()
  })

  const handleGenerateBackup = async () => {
    try {
      await generateBackup()
      toast.success('Arquivo de backup gerado e baixado com sucesso!')
      await loadCounts()
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Falha ao gerar backup.'
      toast.error(msg)
    }
  }

  const triggerFileInput = () => {
    fileInputRef.value?.click()
  }

  const processSelectedFile = async (file: File) => {
    restoreResult.value = null
    inspection.value = await inspectBackupFile(file)

    if (!inspection.value.isValid) {
      toast.error(inspection.value.errorMessage || 'Arquivo inválido.')
    } else {
      toast.info('Arquivo analisado! Confira o comparativo abaixo antes de confirmar.')
    }
  }

  const onFileChange = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    await processSelectedFile(file)
  }

  const onDragOver = () => {
    isDragOver.value = true
  }

  const onDragLeave = () => {
    isDragOver.value = false
  }

  const onDropFile = async (event: DragEvent) => {
    isDragOver.value = false
    const file = event.dataTransfer?.files?.[0]
    if (!file) return
    await processSelectedFile(file)
  }

  const handleRestoreConfirm = async () => {
    if (!inspection.value?.payload) return

    try {
      isConfirmModalOpen.value = false
      const result = await restoreBackup(inspection.value.payload)
      restoreResult.value = result
      toast.success('Restauração concluída com sucesso!')
      await loadCounts()
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Falha ao restaurar dados.'
      toast.error(msg)
    }
  }

  const resetRestore = () => {
    inspection.value = null
    restoreResult.value = null
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  }
</script>

<template>
  <div>
    <UiPageHeader
      :back-to="APP_ROUTES.admin.index"
      subtitle="Exporte cópias de segurança completas e restaure registros com segurança"
      title="Backup & Restauração"
    >
      <template #actions>
        <UiButton
          color="secondary"
          :loading="isFetchingCounts"
          prepend-icon="refresh"
          size="sm"
          variant="soft"
          @click="loadCounts"
        >
          Atualizar Totais
        </UiButton>
      </template>
    </UiPageHeader>

    <UiContainer>
      <!-- Faixa 1: Ações Principais (Acima da Dobra) -->
      <UiRow class="mb-6">
        <!-- Card Esquerdo: Exportar Backup -->
        <UiCol cols="12" md="6">
          <UiCard class="h-100 d-flex flex-column" variant="outline">
            <template #header>
              <div class="d-flex align-center justify-space-between w-100 ga-2">
                <div class="d-flex align-center ga-2">
                  <UiIcon color="primary" name="backup" size="22" />
                  <span class="font-weight-bold text-subtitle-1">Exportar Backup</span>
                </div>
                <UiChip color="primary" size="xs" variant="soft">JSON Completo</UiChip>
              </div>
            </template>

            <p class="text-body-2 text-medium-emphasis mb-4">
              Gera um arquivo <code>.json</code> com todas as demandas, ETPs, TRs, empenhos,
              catálogo, IIRGD, eleições, escola, usuários e logs de auditoria.
            </p>

            <!-- KPIs Compactos -->
            <div class="backup-kpi-grid mb-4">
              <div class="backup-kpi-tile">
                <span class="text-caption text-medium-emphasis">Tabelas Monitoradas</span>
                <span class="text-h6 font-weight-bold tabular-nums text-primary">
                  {{ totalTablesCount }}
                </span>
              </div>
              <div class="backup-kpi-tile">
                <span class="text-caption text-medium-emphasis">Registros no Banco</span>
                <span
                  v-if="isFetchingCounts && !currentCounts"
                  class="d-inline-flex align-center mt-1"
                >
                  <UiProgressCircular color="primary" indeterminate size="18" width="2" />
                </span>
                <span v-else class="text-h6 font-weight-bold tabular-nums">
                  {{ formatNumber(totalCurrentRecords) }}
                </span>
              </div>
            </div>

            <template #actions>
              <UiButton
                block
                color="primary"
                data-testid="btn-generate-backup"
                :loading="isGenerating"
                prepend-icon="download"
                variant="solid"
                @click="handleGenerateBackup"
              >
                Gerar e Baixar Backup (.json)
              </UiButton>
            </template>
          </UiCard>
        </UiCol>

        <!-- Card Direito: Restaurar Backup -->
        <UiCol cols="12" md="6">
          <UiCard class="h-100 d-flex flex-column" variant="outline">
            <template #header>
              <div class="d-flex align-center justify-space-between w-100 ga-2">
                <div class="d-flex align-center ga-2">
                  <UiIcon color="warning" name="restore" size="22" />
                  <span class="font-weight-bold text-subtitle-1">Restaurar Backup</span>
                </div>
                <UiButton
                  v-if="inspection"
                  color="default"
                  size="xs"
                  variant="ghost"
                  @click="resetRestore"
                >
                  Limpar seleção
                </UiButton>
              </div>
            </template>

            <!-- Input oculto de arquivo -->
            <input
              ref="fileInputRef"
              accept=".json,application/json"
              style="display: none"
              type="file"
              @change="onFileChange"
            />

            <!-- Dropzone Drag & Drop -->
            <div
              v-if="!inspection"
              class="backup-dropzone rounded-lg text-center pa-5"
              :class="{ 'backup-dropzone--active': isDragOver }"
              data-testid="backup-dropzone"
              @click="triggerFileInput"
              @dragleave.prevent="onDragLeave"
              @dragover.prevent="onDragOver"
              @drop.prevent="onDropFile"
            >
              <UiIcon
                class="mb-2"
                :color="isDragOver ? 'primary' : 'secondary'"
                name="upload"
                size="32"
              />
              <div class="text-body-2 font-weight-medium mb-1">
                Arraste um arquivo <code>.json</code> aqui ou clique para selecionar
              </div>
              <div class="text-caption text-medium-emphasis mb-3">
                A restauração mescla os dados no banco (upsert) preservando integridade.
              </div>
              <UiButton
                color="primary"
                prepend-icon="upload"
                size="sm"
                variant="soft"
                @click.stop="triggerFileInput"
              >
                Selecionar Arquivo (.json)
              </UiButton>
            </div>

            <!-- Arquivo Válido Carregado -->
            <div v-else-if="inspection.isValid" class="d-flex flex-column ga-3">
              <div class="backup-meta-box rounded-lg pa-3">
                <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-2">
                  <div class="d-flex align-center ga-2">
                    <UiIcon color="success" name="checkCircle" size="18" />
                    <span class="text-body-2 font-weight-bold">Backup pronto para restauração</span>
                  </div>
                  <UiChip color="warning" size="xs" variant="soft">
                    {{ formatNumber(totalInspectionRecords) }} registros
                  </UiChip>
                </div>

                <div class="backup-meta-grid text-caption text-medium-emphasis">
                  <div>
                    <strong>Gerado em:</strong>
                    {{
                      inspection.timestamp
                        ? new Date(inspection.timestamp).toLocaleString('pt-BR')
                        : '-'
                    }}
                  </div>
                  <div><strong>Responsável:</strong> {{ inspection.generatedBy || 'Sistema' }}</div>
                  <div><strong>Schema:</strong> v{{ inspection.version || '1.0' }}</div>
                </div>
              </div>

              <UiAlert color="warning" size="sm" variant="soft">
                Confira a comparação <strong>Banco Atual → Backup</strong> nos módulos abaixo antes
                de confirmar.
              </UiAlert>
            </div>

            <!-- Arquivo Inválido -->
            <div v-else class="d-flex flex-column ga-3">
              <UiAlert color="error" size="sm" variant="soft">
                {{ inspection.errorMessage }}
              </UiAlert>
              <div class="text-center">
                <UiButton color="primary" size="sm" variant="soft" @click="triggerFileInput">
                  Selecionar outro arquivo
                </UiButton>
              </div>
            </div>

            <!-- Resultado de restauração -->
            <UiAlert
              v-if="restoreResult"
              class="mt-3"
              color="success"
              data-testid="alert-restore-success"
              size="sm"
              variant="soft"
            >
              <div class="font-weight-bold">Restauração concluída com sucesso!</div>
              <div class="text-caption">
                {{ formatNumber(totalRestoredRecords) }} registros processados em
                {{ totalTablesCount }} tabelas do sistema.
              </div>
            </UiAlert>

            <template v-if="inspection && inspection.isValid" #actions>
              <div class="d-flex ga-2 w-100">
                <UiButton color="secondary" size="sm" variant="soft" @click="triggerFileInput">
                  Trocar arquivo
                </UiButton>
                <UiButton
                  class="flex-grow-1"
                  color="warning"
                  data-testid="btn-confirm-restore"
                  :loading="isRestoring"
                  prepend-icon="restore"
                  variant="solid"
                  @click="isConfirmModalOpen = true"
                >
                  Confirmar Restauração
                </UiButton>
              </div>
            </template>
          </UiCard>
        </UiCol>
      </UiRow>

      <!-- Faixa 2: Inventário Unificado das 39 Tabelas por Módulo -->
      <UiCard variant="outline">
        <template #header>
          <div class="d-flex flex-wrap align-center justify-space-between w-100 ga-3">
            <div class="d-flex align-center flex-wrap ga-2">
              <UiIcon color="primary" name="database" size="20" />
              <span class="font-weight-bold text-subtitle-1">Inventário do Banco de Dados</span>
              <UiChip color="primary" size="xs" variant="soft">
                {{ visibleTablesCount }}/{{ totalTablesCount }} tabelas
              </UiChip>
              <UiChip v-if="isComparingBackup" color="warning" size="xs" variant="soft">
                Modo Comparação: Banco Atual → Backup
              </UiChip>
            </div>

            <div class="d-flex align-center flex-wrap ga-3">
              <div class="backup-search-field">
                <UiInput
                  v-model="searchQuery"
                  clearable
                  data-testid="input-search-tables"
                  density="compact"
                  hide-details
                  placeholder="Filtrar tabela ou módulo..."
                  prepend-inner-icon="search"
                />
              </div>
              <UiSwitch
                v-model="hideEmptyTables"
                color="primary"
                data-testid="switch-hide-empty"
                hide-details
                label="Ocultar vazias"
              />
            </div>
          </div>
        </template>

        <div v-if="isFetchingCounts && !currentCounts" class="d-flex justify-center py-8">
          <UiProgressCircular color="primary" indeterminate size="32" width="3" />
        </div>

        <div
          v-else-if="filteredCategories.length === 0"
          class="text-center py-8 text-medium-emphasis"
        >
          <UiIcon class="mb-2" name="search" size="28" />
          <div class="text-body-2">Nenhuma tabela encontrada com os filtros atuais.</div>
        </div>

        <UiRow v-else>
          <UiCol v-for="cat in filteredCategories" :key="cat.title" cols="12" lg="4" md="6">
            <div class="backup-module-card rounded-lg h-100 d-flex flex-column">
              <!-- Cabeçalho do Módulo -->
              <div
                class="backup-module-card__header pa-3 d-flex align-center justify-space-between ga-2"
              >
                <div class="d-flex align-center ga-2 min-width-0">
                  <UiIcon :color="cat.color" :name="cat.icon" size="18" />
                  <span class="font-weight-bold text-body-2 text-truncate">{{ cat.title }}</span>
                </div>
                <div class="d-flex align-center ga-1 flex-shrink-0">
                  <UiChip :color="cat.color" size="xs" variant="soft">
                    {{ formatNumber(getCategoryTotal(cat, 'current')) }}
                    <template v-if="isComparingBackup">
                      → {{ formatNumber(getCategoryTotal(cat, 'backup')) }}
                    </template>
                  </UiChip>
                </div>
              </div>

              <!-- Lista de Tabelas do Módulo -->
              <div class="backup-module-card__body pa-2 flex-grow-1">
                <div
                  v-for="tbl in cat.tables"
                  :key="tbl.key"
                  class="backup-table-row d-flex align-center justify-space-between ga-2 px-2 py-1"
                  :class="{
                    'backup-table-row--diff':
                      isComparingBackup &&
                      getBackupTableCount(tbl.key) !== getCurrentTableCount(tbl.key),
                  }"
                >
                  <span class="text-caption text-truncate" :title="tbl.label">
                    {{ tbl.label }}
                  </span>

                  <div class="d-flex align-center ga-1 flex-shrink-0 tabular-nums">
                    <span
                      class="backup-count-pill"
                      :class="{ 'backup-count-pill--zero': getCurrentTableCount(tbl.key) === 0 }"
                    >
                      {{ formatNumber(getCurrentTableCount(tbl.key)) }}
                    </span>

                    <template v-if="isComparingBackup">
                      <UiIcon color="grey" name="chevronRight" size="12" />
                      <span
                        class="backup-count-pill backup-count-pill--backup"
                        :class="{
                          'backup-count-pill--changed':
                            getBackupTableCount(tbl.key) !== getCurrentTableCount(tbl.key),
                        }"
                      >
                        {{ formatNumber(getBackupTableCount(tbl.key)) }}
                      </span>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </UiCol>
        </UiRow>
      </UiCard>
    </UiContainer>

    <!-- Modal de Confirmação de Restauração -->
    <UiModal v-model="isConfirmModalOpen" max-width="500px" title="Confirmar Restauração">
      <div class="pa-2">
        <UiAlert class="mb-4" color="warning" size="sm" variant="soft">
          Você tem certeza de que deseja restaurar os dados deste arquivo? Os dados existentes serão
          mesclados e atualizados conforme o conteúdo do backup.
        </UiAlert>
        <p class="text-body-2 text-medium-emphasis">
          Esta operação processará
          <strong>{{ formatNumber(totalInspectionRecords) }} registros</strong> em até
          <strong>{{ totalTablesCount }} tabelas</strong> e não pode ser desfeita após a
          confirmação.
        </p>
      </div>

      <template #actions>
        <UiButton variant="ghost" @click="isConfirmModalOpen = false">Cancelar</UiButton>
        <UiButton
          color="warning"
          :loading="isRestoring"
          variant="solid"
          @click="handleRestoreConfirm"
        >
          Sim, Restaurar Dados
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>

<style scoped>
  .tabular-nums {
    font-variant-numeric: tabular-nums;
  }

  .backup-kpi-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .backup-kpi-tile {
    display: flex;
    flex-direction: column;
    padding: 10px 14px;
    border-radius: 8px;
    background-color: rgba(var(--v-theme-on-surface), 0.03);
    border: 1px solid rgba(var(--v-border-color), 0.14);
  }

  .backup-dropzone {
    border: 2px dashed rgba(var(--v-border-color), 0.3);
    background-color: rgba(var(--v-theme-on-surface), 0.02);
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;
  }

  .backup-dropzone:hover,
  .backup-dropzone--active {
    border-color: rgb(var(--v-theme-primary));
    background-color: rgba(var(--v-theme-primary), 0.06);
  }

  .backup-meta-box {
    background-color: rgba(var(--v-theme-on-surface), 0.03);
    border: 1px solid rgba(var(--v-border-color), 0.14);
  }

  .backup-meta-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 4px 12px;
  }

  .backup-search-field {
    width: 240px;
    max-width: 100%;
  }

  .backup-module-card {
    border: 1px solid rgba(var(--v-border-color), 0.16);
    background-color: rgb(var(--v-theme-surface));
    overflow: hidden;
  }

  .backup-module-card__header {
    background-color: rgba(var(--v-theme-on-surface), 0.03);
    border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
  }

  .backup-table-row {
    border-radius: 6px;
    transition: background-color 0.12s ease;
  }

  .backup-table-row:hover {
    background-color: rgba(var(--v-theme-on-surface), 0.035);
  }

  .backup-table-row--diff {
    background-color: rgba(var(--v-theme-warning), 0.08);
  }

  .backup-count-pill {
    display: inline-block;
    min-width: 28px;
    padding: 1px 7px;
    border-radius: 9999px;
    text-align: right;
    font-size: 0.72rem;
    font-weight: 600;
    background-color: rgba(var(--v-theme-on-surface), 0.06);
  }

  .backup-count-pill--zero {
    opacity: 0.45;
  }

  .backup-count-pill--backup {
    background-color: rgba(var(--v-theme-primary), 0.12);
    color: rgb(var(--v-theme-primary));
  }

  .backup-count-pill--changed {
    background-color: rgba(var(--v-theme-warning), 0.22);
    color: rgb(var(--v-theme-warning));
    font-weight: 700;
  }
</style>
