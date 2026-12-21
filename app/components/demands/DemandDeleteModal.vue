<script setup lang="ts">
  import type { DemandRow } from '~/composables/useDemands'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demand?: DemandRow | null
    }>(),
    {
      demand: null,
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'deleted'): void
  }>()

  const toast = useToast()
  const { deleteDemand } = useDemands()
  const { isSaving: isDeleting, run: runDelete } = useSaveState()

  const close = () => {
    if (isDeleting.value) return
    emit('update:modelValue', false)
  }

  const handleConfirmDelete = async () => {
    if (!props.demand) return
    const targetName = props.demand.name
    const targetId = props.demand.id

    await runDelete(
      async () => {
        await deleteDemand(targetId)
        toast.success(`Demanda "${targetName}" excluída com sucesso!`)
        emit('deleted')
        emit('update:modelValue', false)
      },
      {
        fallbackMessage: 'Erro ao excluir demanda.',
        onError: (msg) => toast.error(msg),
      },
    )
  }
</script>

<template>
  <UiModal
    max-width="480px"
    :model-value="modelValue"
    title="Excluir Demanda"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="demand" class="pa-1">
      <UiAlert class="mb-4" color="warning" size="sm" variant="soft">
        Esta demanda será movida para a lixeira (safe delete) e não aparecerá mais nas listagens
        ativas.
      </UiAlert>

      <p class="text-body-2 mb-2">
        Tem certeza de que deseja excluir a demanda <strong>{{ demand.name }}</strong
        >?
      </p>

      <div v-if="demand.process_number" class="text-caption text-medium-emphasis mb-1">
        <strong>Processo Oficial:</strong> {{ demand.process_number }}
      </div>
      <div v-if="demand.internal_process_number" class="text-caption text-medium-emphasis mb-1">
        <strong>Processo Interno:</strong> {{ demand.internal_process_number }}
      </div>
    </div>

    <template #actions>
      <UiButton :disabled="isDeleting" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton
        color="error"
        :loading="isDeleting"
        prepend-icon="delete"
        variant="solid"
        @click="handleConfirmDelete"
      >
        Sim, Excluir
      </UiButton>
    </template>
  </UiModal>
</template>
