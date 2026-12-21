<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { useToast } from '~/composables/useToast'
  import { useElectionCommittee } from '~/composables/useElectionCommittee'
  import type { ElectionCommitteeMemberRow } from '~/types/election-committee'
  import type { ElectionStatus } from '~/types/election'

  const props = withDefaults(
    defineProps<{
      electionId: string
      electionStatus: ElectionStatus
      members?: ElectionCommitteeMemberRow[]
      loading?: boolean
      canManage?: boolean
    }>(),
    {
      members: () => [],
      loading: false,
      canManage: false,
    },
  )

  const emit = defineEmits<{
    (e: 'refresh'): void
    (e: 'open-report', type: 'initial' | 'final'): void
  }>()

  const toast = useToast()
  const { addCommitteeMember, updateCommitteeMember, deleteCommitteeMember } =
    useElectionCommittee()

  const addState = useSaveState()
  const editState = useSaveState()
  const deleteState = useSaveState()

  const committeeFormName = ref('')
  const committeeFormRole = ref('')

  const isEditModalOpen = ref(false)
  const editFormName = ref('')
  const editFormRole = ref('')
  const editingMember = ref<ElectionCommitteeMemberRow | null>(null)

  const isDeleteModalOpen = ref(false)
  const memberToDelete = ref<ElectionCommitteeMemberRow | null>(null)

  const canEditCommittee = computed(() => props.canManage && props.electionStatus !== 'finished')

  const committeeTableHeaders = computed(() => {
    const base: Array<{
      text: string
      value: string
      align?: 'left' | 'center' | 'right'
      width?: string | number
    }> = [
      { text: '#', value: 'order', width: 70 },
      { text: 'Nome do Integrante', value: 'name' },
      { text: 'Cargo na Comissão', value: 'role_name' },
    ]
    if (canEditCommittee.value) {
      base.push({ text: 'Ações', value: 'actions', align: 'right', width: 130 })
    }
    return base
  })

  const handleSaveCommitteeMember = async () => {
    const cleanName = committeeFormName.value.trim()
    const cleanRole = committeeFormRole.value.trim()
    if (!cleanName || !cleanRole) {
      toast.warning('Informe o nome e o cargo do membro da comissão.')
      return
    }

    await addState.run(
      async () => {
        await addCommitteeMember({
          election_id: props.electionId,
          name: cleanName,
          role_name: cleanRole,
          sort_order: (props.members?.length || 0) + 1,
        })
        toast.success('Membro adicionado à comissão eleitoral.')
        committeeFormName.value = ''
        committeeFormRole.value = ''
        emit('refresh')
      },
      {
        fallbackMessage: 'Erro ao salvar membro da comissão.',
        onError: (msg) => toast.error(msg),
      },
    )
  }

  const openEditModal = (member: ElectionCommitteeMemberRow) => {
    editingMember.value = member
    editFormName.value = member.name
    editFormRole.value = member.role_name
    isEditModalOpen.value = true
  }

  const closeEditModal = () => {
    if (editState.isSaving.value) return
    isEditModalOpen.value = false
    editingMember.value = null
    editFormName.value = ''
    editFormRole.value = ''
  }

  const handleSaveEditCommitteeMember = async () => {
    if (!editingMember.value) return
    const cleanName = editFormName.value.trim()
    const cleanRole = editFormRole.value.trim()
    if (!cleanName || !cleanRole) {
      toast.warning('Informe o nome e o cargo do membro da comissão.')
      return
    }

    const memberId = editingMember.value.id
    await editState.run(
      async () => {
        await updateCommitteeMember(memberId, {
          name: cleanName,
          role_name: cleanRole,
        })
        toast.success('Membro da comissão atualizado com sucesso.')
        isEditModalOpen.value = false
        editingMember.value = null
        editFormName.value = ''
        editFormRole.value = ''
        emit('refresh')
      },
      {
        fallbackMessage: 'Erro ao atualizar membro da comissão.',
        onError: (msg) => toast.error(msg),
      },
    )
  }

  const openDeleteModal = (member: ElectionCommitteeMemberRow) => {
    memberToDelete.value = member
    isDeleteModalOpen.value = true
  }

  const closeDeleteModal = () => {
    if (deleteState.isSaving.value) return
    isDeleteModalOpen.value = false
    memberToDelete.value = null
  }

  const handleConfirmDeleteCommitteeMember = async () => {
    if (!memberToDelete.value) return
    const targetId = memberToDelete.value.id
    const targetName = memberToDelete.value.name

    await deleteState.run(
      async () => {
        await deleteCommitteeMember(targetId, targetName)
        toast.success(`Membro "${targetName}" removido da comissão.`)
        isDeleteModalOpen.value = false
        memberToDelete.value = null
        emit('refresh')
      },
      {
        fallbackMessage: 'Erro ao remover membro da comissão.',
        onError: (msg) => toast.error(msg),
      },
    )
  }
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between mb-4 ga-3">
      <div>
        <h3 class="text-subtitle-1 font-weight-bold mb-1">Equipe e Comissão Eleitoral</h3>
        <p class="text-caption text-medium-emphasis mb-0">
          Cadastre os nomes e os cargos dos membros da comissão. Todos os integrantes listarão com
          local de assinatura nos relatórios Inicial (Zerésima) e Final.
        </p>
      </div>
      <div class="d-flex align-center ga-2">
        <UiButton
          color="info"
          prepend-icon="printer"
          size="sm"
          variant="soft"
          @click="emit('open-report', 'initial')"
        >
          Emitir Relatório Inicial (Zerésima)
        </UiButton>
      </div>
    </div>

    <!-- Formulário de Adição de Membro da Comissão -->
    <UiCard v-if="canEditCommittee" class="pa-4 mb-5 bg-surface-variant" variant="outline">
      <div class="text-subtitle-2 font-weight-bold mb-3">Adicionar Membro à Comissão Eleitoral</div>
      <UiRow align="center" density="compact">
        <UiCol cols="12" md="5">
          <UiInput
            v-model="committeeFormName"
            data-testid="input-committee-member-name"
            density="compact"
            hide-details
            label="Nome Completo da Pessoa *"
            placeholder="Ex: Maria Aparecida Silva"
            @keyup.enter="handleSaveCommitteeMember"
          />
        </UiCol>
        <UiCol cols="12" md="5">
          <UiInput
            v-model="committeeFormRole"
            data-testid="input-committee-member-role"
            density="compact"
            hide-details
            label="Cargo na Comissão (Texto Livre) *"
            placeholder="Ex: Presidente da Comissão, 1º Mesário, Secretário..."
            @keyup.enter="handleSaveCommitteeMember"
          />
        </UiCol>
        <UiCol cols="12" md="2">
          <UiButton
            block
            color="primary"
            data-testid="btn-save-committee-member"
            :loading="addState.isSaving.value"
            prepend-icon="add"
            variant="solid"
            @click="handleSaveCommitteeMember"
          >
            Adicionar
          </UiButton>
        </UiCol>
      </UiRow>
    </UiCard>

    <!-- Loading de Comissão -->
    <div v-if="loading" class="text-center py-8">
      <UiProgressCircular color="primary" indeterminate size="32" />
      <div class="text-caption text-medium-emphasis mt-2">Carregando membros da comissão...</div>
    </div>

    <!-- Empty State da Comissão -->
    <UiCard v-else-if="!members || members.length === 0" variant="outline">
      <UiEmptyState
        color="primary"
        description="Utilize os campos acima para informar o nome e o cargo de cada membro da equipe que assinará os relatórios oficiais da eleição."
        icon="usersGroup"
        title="Nenhum membro cadastrado na comissão"
      />
    </UiCard>

    <!-- Tabela de Membros da Comissão -->
    <UiCard v-else variant="outline">
      <UiTable
        density="comfortable"
        :headers="committeeTableHeaders"
        :items="(members || []) as unknown as Record<string, unknown>[]"
      >
        <template #item-order="{ index }">
          <span class="text-medium-emphasis font-weight-bold">{{ index + 1 }}</span>
        </template>
        <template #item-name="{ item }">
          <span class="font-weight-bold">{{
            (item as unknown as ElectionCommitteeMemberRow).name
          }}</span>
        </template>
        <template #item-role_name="{ item }">
          <UiChip color="primary" size="sm" variant="soft">
            {{ (item as unknown as ElectionCommitteeMemberRow).role_name }}
          </UiChip>
        </template>
        <template #item-actions="{ item }">
          <div class="d-inline-flex ga-1">
            <UiActionButton
              action="edit"
              tooltip="Editar membro"
              variant="ghost"
              @click="openEditModal(item as unknown as ElectionCommitteeMemberRow)"
            />
            <UiActionButton
              action="delete"
              tooltip="Remover membro"
              variant="ghost"
              @click="openDeleteModal(item as unknown as ElectionCommitteeMemberRow)"
            />
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- Modal de Edição de Membro da Comissão -->
    <UiModal v-model="isEditModalOpen" max-width="520px" title="Editar Membro da Comissão">
      <div class="py-2 d-flex flex-column ga-3">
        <UiInput
          v-model="editFormName"
          label="Nome Completo da Pessoa *"
          placeholder="Ex: Maria Aparecida Silva"
          @keyup.enter="handleSaveEditCommitteeMember"
        />
        <UiInput
          v-model="editFormRole"
          label="Cargo na Comissão (Texto Livre) *"
          placeholder="Ex: Presidente da Comissão, 1º Mesário..."
          @keyup.enter="handleSaveEditCommitteeMember"
        />
      </div>

      <template #actions>
        <UiButton
          color="default"
          :disabled="editState.isSaving.value"
          variant="outline"
          @click="closeEditModal"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="primary"
          :loading="editState.isSaving.value"
          prepend-icon="save"
          variant="solid"
          @click="handleSaveEditCommitteeMember"
        >
          Salvar Alterações
        </UiButton>
      </template>
    </UiModal>

    <!-- Modal de Confirmação de Exclusão de Membro da Comissão -->
    <UiModal v-model="isDeleteModalOpen" max-width="480px" title="Confirmar Remoção de Membro">
      <div class="py-2">
        <p class="text-body-1 mb-2">
          Deseja realmente remover
          <strong>"{{ memberToDelete?.name }}"</strong> ({{ memberToDelete?.role_name }}) da
          comissão eleitoral?
        </p>
        <UiAlert color="warning" size="sm" variant="soft">
          O membro não constará mais nos relatórios oficiais e listas de assinatura desta eleição.
        </UiAlert>
      </div>

      <template #actions>
        <UiButton
          color="default"
          :disabled="deleteState.isSaving.value"
          variant="outline"
          @click="closeDeleteModal"
        >
          Cancelar
        </UiButton>
        <UiButton
          color="error"
          :loading="deleteState.isSaving.value"
          variant="solid"
          @click="handleConfirmDeleteCommitteeMember"
        >
          Confirmar Remoção
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
