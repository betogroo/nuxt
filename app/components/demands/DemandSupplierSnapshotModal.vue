<script setup lang="ts">
  import { ref, watch } from 'vue'
  import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'
  import { formatCnpj } from '~/utils/formatters'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demandId: string
      supplier?: WinningSupplierSummaryItem | null
    }>(),
    {
      supplier: null,
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'updated'): void
  }>()

  const toast = useToast()
  const { updateSupplierNameSnapshotInDemand } = useSuppliers()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const snapshotSupplierNameInput = ref('')
  const alsoUpdateCurrentSupplierName = ref(false)

  watch(
    () => [props.modelValue, props.supplier] as const,
    ([isOpen, item]) => {
      if (isOpen && item) {
        saveError.value = ''
        snapshotSupplierNameInput.value = item.company_name || ''
        alsoUpdateCurrentSupplierName.value = false
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const handleConfirmSupplierSnapshot = async () => {
    const targetSupplier = props.supplier
    if (!targetSupplier || !snapshotSupplierNameInput.value.trim()) return

    await runSave(async () => {
      await updateSupplierNameSnapshotInDemand({
        demandId: props.demandId,
        supplierId: targetSupplier.id,
        snapshotName: snapshotSupplierNameInput.value.trim(),
        alsoUpdateCurrentCompanyName: alsoUpdateCurrentSupplierName.value,
      })
      toast.success('Razão Social do fornecedor nesta demanda atualizada com sucesso!')
      emit('updated')
      emit('update:modelValue', false)
    })
  }
</script>

<template>
  <UiModal
    max-width="560px"
    :model-value="modelValue"
    persistent
    title="Razão Social do Fornecedor nesta Demanda"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" size="sm" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <div v-if="supplier" class="d-flex flex-column ga-3">
      <UiAlert icon="info" size="sm" type="info" variant="soft">
        Defina qual <strong>Razão Social</strong> este CNPJ (<strong>{{
          formatCnpj(supplier.cnpj)
        }}</strong
        >) utilizava na época desta licitação. Todos os lances, empenhos e relatórios desta demanda
        exibirão o nome abaixo.
      </UiAlert>

      <div class="pa-3 rounded border bg-surface-variant">
        <div class="text-caption text-medium-emphasis">
          Razão Social Atual no Cadastro do Fornecedor:
        </div>
        <div class="text-body-2 font-weight-bold mt-1">
          {{ supplier.current_company_name || supplier.company_name }}
        </div>
        <div
          v-if="supplier.former_company_names && supplier.former_company_names.length > 0"
          class="mt-2 d-flex flex-wrap align-center ga-1"
        >
          <span class="text-caption text-medium-emphasis">Selecionar denominação registrada:</span>
          <UiChip
            class="cursor-pointer"
            color="primary"
            size="xs"
            variant="soft"
            @click="
              snapshotSupplierNameInput = supplier.current_company_name || supplier.company_name
            "
          >
            Atual: {{ supplier.current_company_name || supplier.company_name }}
          </UiChip>
          <UiChip
            v-for="former in supplier.former_company_names"
            :key="former"
            class="cursor-pointer"
            color="secondary"
            size="xs"
            variant="soft"
            @click="snapshotSupplierNameInput = former"
          >
            Anterior: {{ former }}
          </UiChip>
        </div>
      </div>

      <UiInput
        v-model="snapshotSupplierNameInput"
        label="Razão Social nesta Demanda *"
        placeholder="Ex: XXX ME"
      />

      <UiCheckbox
        v-model="alsoUpdateCurrentSupplierName"
        density="compact"
        hide-details
        label="Atualizar também a Razão Social atual do fornecedor no cadastro geral (para novas licitações)"
      />
    </div>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton
        color="primary"
        :disabled="!snapshotSupplierNameInput.trim()"
        :loading="isSaving"
        prepend-icon="check"
        @click="handleConfirmSupplierSnapshot"
      >
        Salvar Razão Social na Demanda
      </UiButton>
    </template>
  </UiModal>
</template>
