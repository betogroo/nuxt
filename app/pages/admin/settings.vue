<script setup lang="ts">
  import { ref, computed, onMounted } from 'vue'
  import { useZodForm } from '~/composables/useZodForm'
  import {
    becCatalogUrlFormSchema,
    DEFAULT_BEC_CATALOG_URL,
    DEFAULT_CLASS_CEILING_2026,
    DEFAULT_DEMAND_BATCH_SUBFOLDERS,
    DEFAULT_IR_RETENTION_RATE,
    type BecCatalogUrlFormValues,
  } from '~/schemas/forms/system-settings'
  import { formatCurrency } from '~/utils/formatters'

  definePageMeta({
    icon: 'settings',
    middleware: ['admin'],
    layout: 'default',
    navLabel: 'Configurações Gerais',
    navSubtitle: 'Tetos anuais, URLs e parâmetros do sistema',
    navColor: 'primary',
    navGroup: 'admin',
    navSubgroup: 'system',
    navOrder: 15,
    roles: ['admin'],
    showIn: ['drawer', 'admin-shortcuts'],
  })

  useHead({ title: 'Configurações do Sistema' })

  const {
    fetchBecCatalogUrl,
    updateBecCatalogUrl,
    resetBecCatalogUrl,
    fetchIrRetentionRate,
    updateIrRetentionRate,
    resetIrRetentionRate,
    fetchDemandBatchSubfolders,
    updateDemandBatchSubfolders,
    resetDemandBatchSubfolders,
    fetchProductClassAnnualCeilings,
    upsertProductClassAnnualCeiling,
    removeProductClassAnnualCeiling,
  } = useSystemSettings()
  const toast = useToast()

  const pending = ref(true)
  const isSaving = ref(false)
  const sampleBecCode = ref('6460526')

  // Annual Class Ceilings state
  const ceilingsMap = ref<Record<string, number>>({ '2026': DEFAULT_CLASS_CEILING_2026 })
  const ceilingYearInput = ref<string>('2026')
  const ceilingAmountInput = ref<string>(String(DEFAULT_CLASS_CEILING_2026))
  const isSavingCeiling = ref(false)

  // IR Retention Rate state
  const irRetentionRateInput = ref<string>(String(DEFAULT_IR_RETENTION_RATE))
  const isSavingIrRate = ref(false)

  // Demand Batch Subfolders state
  const subfoldersList = ref<string[]>([...DEFAULT_DEMAND_BATCH_SUBFOLDERS])
  const newSubfolderInput = ref('')
  const isSavingSubfolders = ref(false)

  const sortedCeilingEntries = computed(() => {
    return Object.entries(ceilingsMap.value)
      .map(([year, amount]) => ({
        year: Number(year),
        yearKey: year,
        amount: Number(amount),
      }))
      .sort((a, b) => b.year - a.year)
  })

  const { errors, defineField, resetForm, handleSubmit } = useZodForm(becCatalogUrlFormSchema, {
    bec_catalog_url: DEFAULT_BEC_CATALOG_URL,
  })

  const [urlInput, urlInputProps] = defineField('bec_catalog_url')

  onMounted(async () => {
    try {
      const [currentUrl, loadedCeilings, loadedIrRate, loadedSubfolders] = await Promise.all([
        fetchBecCatalogUrl(),
        fetchProductClassAnnualCeilings(),
        fetchIrRetentionRate(),
        fetchDemandBatchSubfolders(),
      ])
      resetForm({
        values: {
          bec_catalog_url: currentUrl || DEFAULT_BEC_CATALOG_URL,
        },
      })
      ceilingsMap.value = { ...loadedCeilings }
      irRetentionRateInput.value = String(loadedIrRate)
      subfoldersList.value = [...loadedSubfolders]
    } catch {
      toast.error('Erro ao carregar configurações.')
    } finally {
      pending.value = false
    }
  })

  const previewUrl = computed(() => {
    const base = urlInput.value?.trim() || ''
    const code = sampleBecCode.value.trim()
    return base ? `${base}${code}` : ''
  })

  const onSave = handleSubmit(async (values: BecCatalogUrlFormValues) => {
    isSaving.value = true
    try {
      await updateBecCatalogUrl(values.bec_catalog_url)
      toast.success('Configuração salva com sucesso!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar configuração.')
    } finally {
      isSaving.value = false
    }
  })

  const onResetDefault = async () => {
    if (!(await toast.confirm('Deseja realmente restaurar a URL base padrão do catálogo BEC?'))) {
      return
    }

    isSaving.value = true
    try {
      await resetBecCatalogUrl()
      resetForm({
        values: {
          bec_catalog_url: DEFAULT_BEC_CATALOG_URL,
        },
      })
      toast.success('URL padrão restaurada com sucesso.')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao restaurar URL padrão.')
    } finally {
      isSaving.value = false
    }
  }

  const onSaveAnnualCeiling = async () => {
    const parsedYear = Number(ceilingYearInput.value)
    const normalizedAmountStr = String(ceilingAmountInput.value).replace(',', '.').trim()
    const parsedAmount = Number(normalizedAmountStr)

    if (!Number.isInteger(parsedYear) || parsedYear < 1990 || parsedYear > 2100) {
      toast.error('Informe um ano válido entre 1990 e 2100 (ex: 2025, 2026).')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Informe um valor numérico positivo para o teto da classe.')
      return
    }

    isSavingCeiling.value = true
    try {
      const updated = await upsertProductClassAnnualCeiling(parsedYear, parsedAmount)
      ceilingsMap.value = { ...updated }
      toast.success(
        `Teto anual para ${parsedYear} salvo em ${formatCurrency(parsedAmount)} com sucesso!`,
      )
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar teto anual.')
    } finally {
      isSavingCeiling.value = false
    }
  }

  const selectYearToEdit = (entry: { year: number; amount: number }) => {
    ceilingYearInput.value = String(entry.year)
    ceilingAmountInput.value = String(entry.amount)
  }

  const onRestore2026Default = async () => {
    isSavingCeiling.value = true
    try {
      const updated = await upsertProductClassAnnualCeiling(2026, DEFAULT_CLASS_CEILING_2026)
      ceilingsMap.value = { ...updated }
      if (ceilingYearInput.value === '2026') {
        ceilingAmountInput.value = String(DEFAULT_CLASS_CEILING_2026)
      }
      toast.success('Teto de 2026 restaurado para R$ 65.492,11.')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao restaurar teto de 2026.')
    } finally {
      isSavingCeiling.value = false
    }
  }

  const onRemoveCeilingYear = async (year: number) => {
    if (
      !(await toast.confirm(
        `Deseja remover a configuração de teto anual para o exercício de ${year}?`,
      ))
    ) {
      return
    }

    isSavingCeiling.value = true
    try {
      const updated = await removeProductClassAnnualCeiling(year)
      ceilingsMap.value = { ...updated }
      toast.success(`Configuração do ano ${year} removida.`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao remover configuração do ano.')
    } finally {
      isSavingCeiling.value = false
    }
  }

  const onSaveIrRate = async () => {
    const parsed = Number(String(irRetentionRateInput.value).replace(',', '.').trim())
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      toast.error('Informe uma alíquota válida entre 0% e 100%.')
      return
    }
    isSavingIrRate.value = true
    try {
      await updateIrRetentionRate(parsed)
      irRetentionRateInput.value = String(parsed)
      toast.success(`Alíquota de retenção de IR atualizada para ${parsed}%.`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar alíquota de IR.')
    } finally {
      isSavingIrRate.value = false
    }
  }

  const onResetIrRateDefault = async () => {
    if (
      !(await toast.confirm(
        `Deseja restaurar a alíquota padrão de retenção de IR para ${DEFAULT_IR_RETENTION_RATE}%?`,
      ))
    ) {
      return
    }
    isSavingIrRate.value = true
    try {
      await resetIrRetentionRate()
      irRetentionRateInput.value = String(DEFAULT_IR_RETENTION_RATE)
      toast.success(`Alíquota de retenção de IR restaurada para ${DEFAULT_IR_RETENTION_RATE}%.`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao restaurar alíquota.')
    } finally {
      isSavingIrRate.value = false
    }
  }

  const onAddSubfolder = () => {
    const trimmed = newSubfolderInput.value.trim().toLowerCase()
    if (!trimmed) return
    if (subfoldersList.value.includes(trimmed)) {
      toast.error(`A subpasta "${trimmed}" já está na lista.`)
      return
    }
    subfoldersList.value.push(trimmed)
    newSubfolderInput.value = ''
  }

  const onRemoveSubfolder = (name: string) => {
    subfoldersList.value = subfoldersList.value.filter((s) => s !== name)
  }

  const onSaveSubfolders = async () => {
    isSavingSubfolders.value = true
    try {
      await updateDemandBatchSubfolders(subfoldersList.value)
      toast.success('Estrutura de pastas da demanda atualizada com sucesso!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar pastas.')
    } finally {
      isSavingSubfolders.value = false
    }
  }

  const onResetSubfoldersDefault = async () => {
    if (
      !(await toast.confirm(
        'Deseja restaurar a estrutura padrão de subpastas (itens, sei, siafem)?',
      ))
    ) {
      return
    }
    isSavingSubfolders.value = true
    try {
      await resetDemandBatchSubfolders()
      subfoldersList.value = [...DEFAULT_DEMAND_BATCH_SUBFOLDERS]
      toast.success('Estrutura de subpastas restaurada para o padrão com sucesso.')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erro ao restaurar subpastas.')
    } finally {
      isSavingSubfolders.value = false
    }
  }
</script>

<template>
  <div>
    <UiPageHeader
      :back-to="APP_ROUTES.admin.index"
      subtitle="Parâmetros globais e URLs de integração do sistema"
      title="Configurações do Sistema"
    />

    <UiContainer>
      <div v-if="pending" class="d-flex justify-center my-16">
        <UiProgressCircular color="primary" indeterminate size="48" width="3" />
      </div>

      <div v-else class="d-flex flex-column ga-6 mx-auto" style="max-width: 800px">
        <!-- Card 1: Tetos por Classe -->
        <UiCard title="Teto Anual por Classe de Produtos">
          <template #header>
            <UiIcon color="primary" name="finances" />
            <span class="ml-2 font-weight-medium">
              Teto Anual por Classe de Produtos (Licitações / Dispensa)
            </span>
            <UiSpacer />
            <UiButton
              color="primary"
              prepend-icon="chart"
              size="sm"
              :to="APP_ROUTES.demands.classSpending"
              variant="soft"
            >
              Ver Relatório de Gastos
            </UiButton>
          </template>

          <UiAlert class="mb-4" size="sm" type="info" variant="soft">
            Defina o limite anual (teto de dispensa/gasto por classe de produtos) para cada
            exercício. Para o ano de <strong>2026</strong>, o valor padrão de referência é
            <strong>R$ 65.492,11</strong>. Você também pode cadastrar tetos para
            <strong>anos anteriores</strong> (ex: 2025, 2024) para apurar demandas já encerradas
            importadas de outros sistemas.
          </UiAlert>

          <UiRow align="center" density="compact">
            <UiCol cols="12" sm="4">
              <UiInput
                v-model="ceilingYearInput"
                hint="Ex: 2026, 2025, 2024"
                label="Ano do Exercício *"
                max="2100"
                min="1990"
                placeholder="2026"
                type="number"
              />
            </UiCol>
            <UiCol cols="12" sm="5">
              <UiInput
                v-model="ceilingAmountInput"
                hint="Ex: 65492.11"
                label="Valor do Teto por Classe (R$) *"
                min="0.01"
                placeholder="65492.11"
                step="0.01"
                type="number"
              />
            </UiCol>
            <UiCol class="d-flex align-start pt-1" cols="12" sm="3">
              <UiButton
                block
                color="primary"
                :loading="isSavingCeiling"
                prepend-icon="save"
                variant="solid"
                @click="onSaveAnnualCeiling"
              >
                Salvar Ano
              </UiButton>
            </UiCol>
          </UiRow>

          <div class="mt-4">
            <div class="text-caption font-weight-bold text-uppercase mb-2 text-medium-emphasis">
              Tetos Cadastrados por Exercício
            </div>
            <UiTable
              density="compact"
              :headers="[
                { text: 'Ano (Exercício)', value: 'year' },
                { text: 'Teto por Classe', value: 'amount', align: 'right' },
                { text: 'Ações', value: 'actions', align: 'right' },
              ]"
              :items="sortedCeilingEntries"
            >
              <template #empty>
                <UiEmptyState
                  compact
                  description="Informe o ano do exercício e o valor acima ou restaure o teto padrão de 2026."
                  icon="finances"
                  title="Nenhum teto anual cadastrado"
                >
                  <UiButton
                    color="primary"
                    :loading="isSavingCeiling"
                    prepend-icon="refresh"
                    size="xs"
                    variant="soft"
                    @click="onRestore2026Default"
                  >
                    Restaurar Teto Padrão 2026
                  </UiButton>
                </UiEmptyState>
              </template>

              <template #item-year="{ item }">
                <div class="d-flex align-center ga-2">
                  <UiChip
                    :color="item.year === 2026 ? 'primary' : 'info'"
                    label
                    size="sm"
                    variant="soft"
                  >
                    {{ item.year }}
                  </UiChip>
                  <span v-if="item.year === 2026" class="text-caption text-medium-emphasis">
                    (Exercício Base)
                  </span>
                </div>
              </template>

              <template #item-amount="{ item }">
                <span class="font-weight-bold text-high-emphasis">
                  {{ formatCurrency(item.amount) }}
                </span>
              </template>

              <template #item-actions="{ item }">
                <div class="d-flex justify-end ga-1">
                  <UiActionButton
                    action="edit"
                    tooltip="Carregar ano para edição"
                    @click="selectYearToEdit(item)"
                  />
                  <UiButton
                    v-if="item.year === 2026 && item.amount !== DEFAULT_CLASS_CEILING_2026"
                    color="warning"
                    :loading="isSavingCeiling"
                    prepend-icon="refresh"
                    size="xs"
                    variant="ghost"
                    @click="onRestore2026Default"
                  >
                    Padrão 2026
                  </UiButton>
                  <UiActionButton
                    v-if="item.year !== 2026"
                    action="delete"
                    :disabled="isSavingCeiling"
                    tooltip="Remover teto deste ano"
                    @click="onRemoveCeilingYear(item.year)"
                  />
                </div>
              </template>
            </UiTable>
          </div>
        </UiCard>

        <!-- Card 2: Retenção de IR -->
        <UiCard title="Retenção de Imposto de Renda (IR)">
          <template #header>
            <UiIcon color="warning" name="receipt" />
            <span class="ml-2 font-weight-medium">Alíquota Padrão de Retenção de IR</span>
          </template>

          <UiAlert class="mb-4" size="sm" type="info" variant="soft">
            Esta alíquota percentual é utilizada para sugerir automaticamente o valor da Nota de
            Liquidação (NL) de Retenção de IR no momento do cadastro para fornecedores não optantes
            pelo Simples Nacional. O valor padrão de referência da Receita Federal / SIAFEM é
            <strong>1,2%</strong>.
          </UiAlert>

          <UiRow align="center" density="compact">
            <UiCol cols="12" sm="6">
              <UiInput
                v-model="irRetentionRateInput"
                hint="Alíquota percentual aplicada sobre o valor do empenho (ex: 1.2)"
                label="Alíquota de Retenção de IR (%) *"
                max="100"
                min="0"
                placeholder="1.2"
                step="0.01"
                type="number"
              />
            </UiCol>
            <UiCol class="d-flex align-start pt-1 ga-2" cols="12" sm="6">
              <UiButton
                color="primary"
                :loading="isSavingIrRate"
                prepend-icon="save"
                variant="solid"
                @click="onSaveIrRate"
              >
                Salvar Alíquota
              </UiButton>
              <UiButton
                v-if="Number(irRetentionRateInput) !== DEFAULT_IR_RETENTION_RATE"
                color="warning"
                :disabled="isSavingIrRate"
                prepend-icon="refresh"
                variant="ghost"
                @click="onResetIrRateDefault"
              >
                Padrão (1,2%)
              </UiButton>
            </UiCol>
          </UiRow>
        </UiCard>

        <!-- Card 3: Estrutura de Pastas da Demanda (.bat) -->
        <UiCard title="Estrutura de Pastas da Demanda (Arquivo Batch)">
          <template #header>
            <UiIcon color="primary" name="folder" />
            <span class="ml-2 font-weight-medium">Estrutura de Pastas da Demanda (.bat)</span>
          </template>

          <UiAlert class="mb-4" size="sm" type="info" variant="soft">
            Configure as subpastas criadas automaticamente pelo arquivo batch (.bat) disponível na
            aba
            <strong>Processo & Planejamento</strong> da demanda. A pasta principal é nomeada com o
            número do processo interno e o nome da demanda.
          </UiAlert>

          <UiRow align="center" density="compact">
            <UiCol cols="12" sm="8">
              <UiInput
                v-model="newSubfolderInput"
                hint="Digite o nome da pasta (ex: documentos, atas, cotações) e pressione Enter ou Adicionar"
                label="Nova Subpasta"
                placeholder="Ex: documentos"
                @keyup.enter="onAddSubfolder"
              />
            </UiCol>
            <UiCol class="d-flex align-start pt-1" cols="12" sm="4">
              <UiButton
                block
                color="primary"
                prepend-icon="add"
                variant="solid"
                @click="onAddSubfolder"
              >
                Adicionar Pasta
              </UiButton>
            </UiCol>
          </UiRow>

          <div class="mt-4">
            <div class="text-caption font-weight-bold text-uppercase mb-2 text-medium-emphasis">
              Pastas Configuradas ({{ subfoldersList.length }})
            </div>
            <div class="d-flex flex-wrap ga-2 align-center pa-3 border rounded-lg bg-surface">
              <div v-if="subfoldersList.length === 0" class="text-caption text-grey">
                Nenhuma subpasta configurada.
              </div>
              <UiChip
                v-for="folder in subfoldersList"
                :key="folder"
                color="primary"
                size="sm"
                variant="soft"
              >
                <UiIcon class="mr-1" name="folder" size="xs" />
                {{ folder }}
                <UiButton
                  class="ml-1"
                  color="error"
                  icon="close"
                  size="xs"
                  variant="ghost"
                  @click="onRemoveSubfolder(folder)"
                />
              </UiChip>
            </div>
          </div>

          <template #actions>
            <UiButton
              :disabled="isSavingSubfolders"
              prepend-icon="refresh"
              variant="ghost"
              @click="onResetSubfoldersDefault"
            >
              Restaurar Padrão (itens, sei, siafem)
            </UiButton>
            <UiSpacer />
            <UiButton
              color="primary"
              :loading="isSavingSubfolders"
              prepend-icon="save"
              variant="solid"
              @click="onSaveSubfolders"
            >
              Salvar Pastas
            </UiButton>
          </template>
        </UiCard>

        <!-- Card 4: Catálogo BEC SP -->
        <UiCard title="Catálogo BEC SP">
          <template #header>
            <UiIcon color="primary" name="settings" />
            <span class="ml-2 font-weight-medium">Catálogo BEC (Bolsa Eletrônica de Compras)</span>
          </template>

          <UiAlert class="mb-4" size="sm" type="info" variant="soft">
            Esta URL é a base utilizada para redirecionar os usuários para os detalhes dos produtos
            na BEC. O código <strong>CATBEC</strong> de cada item é anexado ao final desta URL.
          </UiAlert>

          <UiRow density="compact">
            <UiCol cols="12">
              <UiInput
                v-model="urlInput"
                v-bind="urlInputProps"
                :error-messages="errors.bec_catalog_url"
                hint="Ex: https://www.bec.sp.gov.br/BEC_Catalogo_ui/CatalogDetalheNovo.aspx?chave=&cod_id="
                label="URL Base do Catálogo BEC *"
                placeholder="https://..."
              />
            </UiCol>
          </UiRow>

          <!-- Seção de Pré-visualização e Teste -->
          <div class="mt-4 pa-4 rounded-lg bg-surface-variant border">
            <div class="text-caption font-weight-bold text-uppercase mb-2 text-medium-emphasis">
              Pré-visualização e Teste em Tempo Real
            </div>
            <div class="d-flex align-center flex-wrap ga-2 mb-2">
              <span class="text-caption">Código de Teste:</span>
              <input
                v-model="sampleBecCode"
                class="px-2 py-1 border rounded text-caption bg-surface text-high-emphasis"
                placeholder="Código CATBEC"
                style="width: 120px"
                type="text"
              />
            </div>
            <div v-if="previewUrl" class="text-caption text-truncate d-flex align-center ga-2 mt-2">
              <strong class="text-medium-emphasis">Link Final:</strong>
              <a
                class="text-primary text-decoration-none text-truncate font-weight-medium"
                :href="previewUrl"
                rel="noopener noreferrer"
                target="_blank"
                title="Testar link em nova aba"
              >
                {{ previewUrl }}
              </a>
              <UiActionButton
                action="view"
                color="primary"
                :href="previewUrl"
                icon="externalLink"
                size="xs"
                target="_blank"
                tooltip="Abrir link de teste em nova aba"
              />
            </div>
          </div>

          <template #actions>
            <UiButton
              :disabled="isSaving"
              prepend-icon="refresh"
              variant="ghost"
              @click="onResetDefault"
            >
              Restaurar Padrão
            </UiButton>
            <UiSpacer />
            <UiButton
              color="primary"
              :loading="isSaving"
              prepend-icon="save"
              variant="solid"
              @click="onSave"
            >
              Salvar Configuração
            </UiButton>
          </template>
        </UiCard>
      </div>
    </UiContainer>
  </div>
</template>
