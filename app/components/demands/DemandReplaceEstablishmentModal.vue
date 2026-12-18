<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import type { WinningSupplierSummaryItem } from '~/composables/useDemandDetail'
  import { formatCnpj } from '~/utils/formatters'
  import { formatCnpjRoot, getCnpjEstablishmentInfo } from '~/utils/cnpj'

  export interface RelatedSupplierOption {
    id: string
    company_name: string
    cnpj: string
  }

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      demandId: string
      supplier?: WinningSupplierSummaryItem | null
      relatedEstablishments?: RelatedSupplierOption[]
    }>(),
    {
      supplier: null,
      relatedEstablishments: () => [],
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'replaced'): void
  }>()

  const toast = useToast()
  const { replaceSupplierInDemandBids } = useSuppliers()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const targetReplacementSupplierId = ref<string | null>(null)

  const availableReplacementOptions = computed(() => {
    return (props.relatedEstablishments || []).map((s) => {
      const info = getCnpjEstablishmentInfo(s.cnpj)
      return {
        title: `${s.company_name} — ${formatCnpj(s.cnpj)} (${info?.badgeLabel || 'Mesma Faixa'})`,
        value: s.id,
        supplier: s,
      }
    })
  })

  watch(
    () => [props.modelValue, props.supplier, props.relatedEstablishments] as const,
    ([isOpen]) => {
      if (isOpen) {
        saveError.value = ''
        targetReplacementSupplierId.value = props.relatedEstablishments?.[0]?.id || null
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const handleConfirmReplaceEstablishment = async () => {
    const fromSupplier = props.supplier
    if (!fromSupplier || !targetReplacementSupplierId.value) return
    const toOption = availableReplacementOptions.value.find(
      (opt) => opt.value === targetReplacementSupplierId.value,
    )
    if (!toOption) return

    await runSave(async () => {
      const result = await replaceSupplierInDemandBids({
        demandId: props.demandId,
        fromSupplierId: fromSupplier.id,
        toSupplierId: toOption.supplier.id,
        fromSupplierLabel: `${fromSupplier.company_name} (${formatCnpj(fromSupplier.cnpj)})`,
        toSupplierLabel: `${toOption.supplier.company_name} (${formatCnpj(toOption.supplier.cnpj)})`,
      })
      if (result.skippedCommittedCount > 0) {
        toast.warning(
          `${result.updatedCount} lance(s) migrado(s) para ${formatCnpj(toOption.supplier.cnpj)}. ${result.skippedCommittedCount} item(ns) já empenhado(s) foram mantidos.`,
        )
      } else {
        toast.success(
          `Estabelecimento atualizado com sucesso! ${result.updatedCount} lance(s) migrado(s) para ${formatCnpj(toOption.supplier.cnpj)}.`,
        )
      }
      emit('replaced')
      emit('update:modelValue', false)
    })
  }
</script>

<template>
  <UiModal
    max-width="560px"
    :model-value="modelValue"
    persistent
    title="Trocar Estabelecimento (Matriz ↔ Filial)"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" size="sm" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <div v-if="supplier" class="d-flex flex-column ga-3">
      <UiAlert icon="building" size="sm" type="info" variant="soft">
        Esta ação atualizará os lances (não empenhados) desta demanda que foram lançados com o
        cadastro incorreto entre Matriz e Filial da mesma empresa (Raiz CNPJ:
        <strong>{{ formatCnpjRoot(supplier.cnpj) }}</strong
        >).
      </UiAlert>

      <div class="pa-3 rounded border">
        <div class="text-caption text-grey font-weight-medium">Cadastro Atual na Demanda</div>
        <div class="text-body-2 font-weight-bold mt-1">
          {{ supplier.company_name }}
        </div>
        <div class="d-flex align-center ga-2 mt-1">
          <span class="text-caption font-mono">{{ formatCnpj(supplier.cnpj) }}</span>
          <UiChip
            v-if="getCnpjEstablishmentInfo(supplier.cnpj)"
            :color="getCnpjEstablishmentInfo(supplier.cnpj)?.isHeadquarters ? 'info' : 'warning'"
            size="xs"
            variant="soft"
          >
            {{ getCnpjEstablishmentInfo(supplier.cnpj)?.badgeLabel }}
          </UiChip>
        </div>
      </div>

      <UiSelect
        v-model="targetReplacementSupplierId"
        item-title="title"
        item-value="value"
        :items="availableReplacementOptions"
        label="Substituir pelo estabelecimento*"
      />
    </div>

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close"> Cancelar </UiButton>
      <UiButton
        color="warning"
        :disabled="!targetReplacementSupplierId"
        :loading="isSaving"
        prepend-icon="swapHorizontal"
        @click="handleConfirmReplaceEstablishment"
      >
        Confirmar Troca de CNPJ
      </UiButton>
    </template>
  </UiModal>
</template>
