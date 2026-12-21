<script setup lang="ts">
  import { useToast } from '~/composables/useToast'
  import { formatDate, formatCnpj } from '~/utils/formatters'
  import {
    getCnpjEstablishmentInfo,
    buildCnpjRootCountMap,
    getCnpjRoot,
    formatCnpjRoot,
  } from '~/utils/cnpj'
  import { parseSupplierEmails, getFirstSupplierEmail } from '~/utils/supplierEmail'
  import SupplierFormModal from '~/components/suppliers/SupplierFormModal.vue'
  import SupplierBatchAddModal from '~/components/suppliers/SupplierBatchAddModal.vue'
  const toast = useToast()

  definePageMeta({
    icon: 'delivery',
    middleware: ['uge'],
    navLabel: 'Fornecedores',
    navSubtitle: 'Cadastro e gestão de fornecedores',
    navColor: 'secondary',
    navGroup: 'management',
    navOrder: 30,
    roles: ['admin', 'uge'],
    showIn: ['drawer', 'home'],
  })

  useHead({ title: 'Fornecedores' })

  const { fetchSuppliers, toggleSupplierStatus } = useSuppliers()

  // Pagination State
  const { currentPage, itemsPerPage, totalItems, totalPages, resetPage } = usePagination()
  const searchQuery = ref('')

  // Fetch Suppliers with Pagination and Filter
  const {
    data: suppliers,
    pending,
    refresh,
  } = useAsyncData(
    'suppliers-list',
    async () => {
      const { data, count } = await fetchSuppliers({
        page: currentPage.value,
        itemsPerPage: itemsPerPage.value,
        searchQuery: searchQuery.value,
      })
      totalItems.value = count
      return data
    },
    {
      watch: [currentPage, searchQuery],
    },
  )

  // When search changes, reset page to 1
  watch(searchQuery, () => {
    resetPage()
  })

  const activeSuppliers = computed(() => suppliers.value?.filter((s) => s.is_active) || [])
  const inactiveSuppliers = computed(() => suppliers.value?.filter((s) => !s.is_active) || [])

  const cnpjRootCountMap = computed(() => buildCnpjRootCountMap(suppliers.value || []))
  const hasSameRootSiblings = (cnpj: string | null | undefined) => {
    const root = getCnpjRoot(cnpj)
    if (!root) return false
    return (cnpjRootCountMap.value.get(root)?.length || 0) > 1
  }

  // Modal State
  const isModalOpen = ref(false)
  const isBatchModalOpen = ref(false)
  const selectedSupplier = ref<SupplierRow | null>(null)

  const openAddModal = () => {
    selectedSupplier.value = null
    isModalOpen.value = true
  }

  const openEditModal = (supplier: SupplierRow) => {
    selectedSupplier.value = supplier
    isModalOpen.value = true
  }

  const onSupplierSaved = async () => {
    await refresh()
  }

  const toggleStatus = async (supplier: SupplierRow) => {
    try {
      await toggleSupplierStatus(supplier)
      await refresh()
    } catch (err: unknown) {
      const e = err as Error
      toast.error(`Erro ao alterar status: ${e.message}`)
    }
  }
</script>

<template>
  <div>
    <UiPageHeader subtitle="Gerenciamento de Fornecedores do Sistema" title="Fornecedores" />

    <UiRow>
      <UiCol cols="12">
        <UiCard>
          <template #header>
            <span class="text-subtitle-1 font-weight-bold">Lista de Fornecedores</span>
            <UiSpacer />
            <div class="d-flex align-center gap-3">
              <UiActionButton
                action="refresh"
                :loading="pending"
                tooltip="Atualizar lista"
                variant="soft"
                @click="refresh"
              />
              <UiButton
                color="secondary"
                prepend-icon="playlistAdd"
                size="sm"
                variant="soft"
                @click="isBatchModalOpen = true"
              >
                Cadastro em Lote
              </UiButton>
              <UiButton color="primary" prepend-icon="add" size="sm" @click="openAddModal">
                Novo Fornecedor
              </UiButton>
            </div>
          </template>

          <!-- Barra de Pesquisa -->
          <div class="bg-grey-lighten-4 py-3 px-4 border-bottom">
            <UiRow align="center" no-gutters>
              <UiCol cols="12" md="6" sm="8">
                <UiInput
                  v-model="searchQuery"
                  class="mb-0"
                  clearable
                  hide-details
                  label="Pesquisar por CNPJ, Nome ou E-mail"
                  prepend-inner-icon="search"
                />
              </UiCol>
            </UiRow>
          </div>

          <UiDivider />

          <UiTable
            :headers="[
              { text: 'CNPJ', value: 'cnpj' },
              { text: 'Empresa', value: 'company_name' },
              { text: 'E-mail', value: 'email' },
              { text: 'Optante Simples', value: 'is_simples_optant' },
              { text: 'Status', value: 'is_active', align: 'center' },
              { text: 'Ações', value: 'actions', align: 'right' },
            ]"
            :items="activeSuppliers"
          >
            <template v-if="!activeSuppliers?.length && !pending" #empty>
              Nenhum fornecedor encontrado.
            </template>

            <template #item-cnpj="{ item }">
              <div class="d-flex align-center flex-wrap ga-1">
                <span class="text-no-wrap">{{ formatCnpj(item.cnpj) }}</span>
                <UiCopyButton
                  v-if="item.cnpj"
                  clean-digits-only
                  color="secondary"
                  size="xs"
                  success-message="CNPJ copiado!"
                  tooltip="Copiar CNPJ (apenas números)"
                  :value="item.cnpj"
                />
                <UiChip
                  v-if="getCnpjEstablishmentInfo(item.cnpj)"
                  :color="getCnpjEstablishmentInfo(item.cnpj)?.isHeadquarters ? 'info' : 'warning'"
                  size="xs"
                  variant="soft"
                >
                  {{ getCnpjEstablishmentInfo(item.cnpj)?.badgeLabel }}
                </UiChip>
                <UiChip
                  v-if="hasSameRootSiblings(item.cnpj)"
                  color="warning"
                  prepend-icon="building"
                  size="xs"
                  :title="`Múltiplos estabelecimentos com a raiz ${formatCnpjRoot(item.cnpj)}`"
                  variant="outline"
                >
                  Matriz/Filial
                </UiChip>
              </div>
            </template>

            <template #item-company_name="{ item }">
              <div class="d-flex flex-column py-1">
                <NuxtLink
                  class="text-primary font-weight-medium text-decoration-none"
                  :to="APP_ROUTES.suppliers.detail(item.id)"
                >
                  {{ item.company_name }}
                </NuxtLink>
                <span
                  v-if="item.former_company_names && item.former_company_names.length > 0"
                  class="text-caption text-medium-emphasis"
                >
                  Anteriormente: {{ item.former_company_names.join(' • ') }}
                </span>
              </div>
            </template>

            <template #item-email="{ item }">
              <template v-if="item.email">
                <div class="d-flex align-center ga-1 flex-wrap">
                  <span>{{ getFirstSupplierEmail(item.email) }}</span>
                  <UiChip
                    v-if="parseSupplierEmails(item.email).length > 1"
                    color="secondary"
                    size="xs"
                    :title="parseSupplierEmails(item.email).join('\n')"
                    variant="soft"
                  >
                    +{{ parseSupplierEmails(item.email).length - 1 }}
                  </UiChip>
                </div>
              </template>
              <span v-else class="text-grey">-</span>
            </template>

            <template #item-is_simples_optant="{ item }">
              <div class="d-flex flex-column">
                <span
                  :class="item.is_simples_optant ? 'text-success font-weight-bold' : 'text-grey'"
                >
                  {{ item.is_simples_optant ? 'Sim' : 'Não' }}
                </span>
                <span v-if="item.simples_optant_verified_at" class="text-caption text-grey">
                  Verif: {{ formatDate(item.simples_optant_verified_at) }}
                </span>
              </div>
            </template>

            <template #item-is_active="{ item }">
              <UiChip
                class="cursor-pointer"
                :color="item.is_active ? 'success' : 'error'"
                size="sm"
                variant="solid"
                @click="toggleStatus(item)"
              >
                {{ item.is_active ? 'ATIVO' : 'INATIVO' }}
              </UiChip>
            </template>

            <template #item-actions="{ item }">
              <div class="d-flex justify-end gap-2">
                <UiActionButton
                  action="view"
                  icon="recordsList"
                  :to="APP_ROUTES.suppliers.detail(item.id)"
                  tooltip="Ver Detalhes"
                />
                <UiActionButton
                  action="edit"
                  icon="edit"
                  tooltip="Editar"
                  @click="openEditModal(item)"
                />
              </div>
            </template>
          </UiTable>

          <!-- Paginação -->
          <div v-if="totalPages > 1" class="d-flex justify-center py-4 w-100">
            <UiPagination v-model="currentPage" :length="totalPages" size="md" :total-visible="7" />
          </div>
        </UiCard>
      </UiCol>

      <UiCol v-if="inactiveSuppliers.length > 0" cols="12">
        <UiCard>
          <template #header>
            <span class="text-subtitle-1 font-weight-bold text-grey">Fornecedores Desativados</span>
          </template>

          <UiTable
            :headers="[
              { text: 'CNPJ', value: 'cnpj' },
              { text: 'Empresa', value: 'company_name' },
              { text: 'E-mail', value: 'email' },
              { text: 'Optante Simples', value: 'is_simples_optant' },
              { text: 'Status', value: 'is_active', align: 'center' },
              { text: 'Ações', value: 'actions', align: 'right' },
            ]"
            :items="inactiveSuppliers"
            :loading="pending"
          >
            <template #item-cnpj="{ item }">
              <div class="d-flex align-center flex-wrap ga-1">
                <span class="text-no-wrap">{{ formatCnpj(item.cnpj) }}</span>
                <UiCopyButton
                  v-if="item.cnpj"
                  clean-digits-only
                  color="secondary"
                  size="xs"
                  success-message="CNPJ copiado!"
                  tooltip="Copiar CNPJ (apenas números)"
                  :value="item.cnpj"
                />
                <UiChip
                  v-if="getCnpjEstablishmentInfo(item.cnpj)"
                  :color="getCnpjEstablishmentInfo(item.cnpj)?.isHeadquarters ? 'info' : 'warning'"
                  size="xs"
                  variant="soft"
                >
                  {{ getCnpjEstablishmentInfo(item.cnpj)?.badgeLabel }}
                </UiChip>
                <UiChip
                  v-if="hasSameRootSiblings(item.cnpj)"
                  color="warning"
                  prepend-icon="building"
                  size="xs"
                  :title="`Múltiplos estabelecimentos com a raiz ${formatCnpjRoot(item.cnpj)}`"
                  variant="outline"
                >
                  Matriz/Filial
                </UiChip>
              </div>
            </template>

            <template #item-company_name="{ item }">
              <div class="d-flex flex-column py-1">
                <NuxtLink
                  class="text-primary font-weight-medium text-decoration-none"
                  :to="APP_ROUTES.suppliers.detail(item.id)"
                >
                  {{ item.company_name }}
                </NuxtLink>
                <span
                  v-if="item.former_company_names && item.former_company_names.length > 0"
                  class="text-caption text-medium-emphasis"
                >
                  Anteriormente: {{ item.former_company_names.join(' • ') }}
                </span>
              </div>
            </template>

            <template #item-email="{ item }">
              <template v-if="item.email">
                <div class="d-flex align-center ga-1 flex-wrap">
                  <span>{{ getFirstSupplierEmail(item.email) }}</span>
                  <UiChip
                    v-if="parseSupplierEmails(item.email).length > 1"
                    color="secondary"
                    size="xs"
                    :title="parseSupplierEmails(item.email).join('\n')"
                    variant="soft"
                  >
                    +{{ parseSupplierEmails(item.email).length - 1 }}
                  </UiChip>
                </div>
              </template>
              <span v-else class="text-grey">-</span>
            </template>

            <template #item-is_simples_optant="{ item }">
              <div class="d-flex flex-column">
                <span
                  :class="item.is_simples_optant ? 'text-success font-weight-bold' : 'text-grey'"
                >
                  {{ item.is_simples_optant ? 'Sim' : 'Não' }}
                </span>
                <span v-if="item.simples_optant_verified_at" class="text-caption text-grey">
                  Verif: {{ formatDate(item.simples_optant_verified_at) }}
                </span>
              </div>
            </template>

            <template #item-is_active="{ item }">
              <UiChip
                class="cursor-pointer"
                :color="item.is_active ? 'success' : 'error'"
                size="sm"
                variant="solid"
                @click="toggleStatus(item)"
              >
                {{ item.is_active ? 'ATIVO' : 'INATIVO' }}
              </UiChip>
            </template>

            <template #item-actions="{ item }">
              <div class="d-flex justify-end gap-2">
                <UiActionButton
                  action="view"
                  icon="recordsList"
                  :to="APP_ROUTES.suppliers.detail(item.id)"
                  tooltip="Ver Detalhes"
                />
                <UiActionButton
                  action="edit"
                  icon="edit"
                  tooltip="Editar"
                  @click="openEditModal(item)"
                />
              </div>
            </template>
          </UiTable>
        </UiCard>
      </UiCol>
    </UiRow>

    <!-- Modal Form -->
    <SupplierFormModal
      v-model="isModalOpen"
      :supplier="selectedSupplier"
      @saved="onSupplierSaved"
    />

    <!-- Modal de Cadastro em Lote -->
    <SupplierBatchAddModal v-model="isBatchModalOpen" @saved="refresh" />
  </div>
</template>
