<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import type { RealProduct } from '~/composables/useProducts'

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      productId: string
      realProduct?: RealProduct | null
      brandSuggestions?: string[]
    }>(),
    {
      realProduct: null,
      brandSuggestions: () => [],
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved'): void
  }>()

  const toast = useToast()
  const { addRealProduct, updateRealProduct } = useProducts()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const brandInput = ref('')
  const nameInput = ref('')
  const linkInput = ref('')

  const isEditing = computed(() => Boolean(props.realProduct?.id))

  watch(
    () => [props.modelValue, props.realProduct] as const,
    ([isOpen, item]) => {
      if (isOpen) {
        brandInput.value = item?.brand || ''
        nameInput.value = item?.name || ''
        linkInput.value = item?.link || ''
        saveError.value = ''
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const saveRealProduct = async () => {
    const brand = brandInput.value.trim()
    const name = nameInput.value.trim()
    const link = linkInput.value.trim() || null

    if (!brand) {
      saveError.value = 'A marca do produto real é obrigatória.'
      return
    }
    if (!name) {
      saveError.value = 'O nome / modelo comercial do produto real é obrigatório.'
      return
    }

    await runSave(async () => {
      if (isEditing.value && props.realProduct?.id) {
        await updateRealProduct(props.realProduct.id, { brand, name, link })
        toast.success('Produto real atualizado com sucesso!')
      } else {
        await addRealProduct(props.productId, { brand, name, link })
        toast.success('Produto real adicionado com sucesso!')
      }
      emit('saved')
      emit('update:modelValue', false)
    })
  }
</script>

<template>
  <UiModal
    max-width="560px"
    :model-value="modelValue"
    :title="isEditing ? 'Editar Produto Real' : 'Adicionar Produto Real'"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="py-2">
      <UiAlert v-if="saveError" class="mb-4" size="sm" type="error">
        {{ saveError }}
      </UiAlert>

      <UiRow density="compact">
        <UiCol cols="12" sm="5">
          <UiCombobox
            v-model="brandInput"
            hide-details="auto"
            :items="brandSuggestions"
            label="Marca *"
            placeholder="Ex: BIC, 3M, Dell"
            rounded="lg"
            size="md"
            variant="outline"
          />
        </UiCol>

        <UiCol cols="12" sm="7">
          <UiInput
            v-model="nameInput"
            hide-details="auto"
            label="Nome / Modelo Comercial *"
            placeholder="Ex: Caneta Cristal Azul 1.0mm"
            rounded="lg"
            size="md"
            variant="outline"
          />
        </UiCol>

        <UiCol class="mt-2" cols="12">
          <UiInput
            v-model="linkInput"
            clearable
            hide-details="auto"
            label="Link / URL de Referência (Opcional)"
            placeholder="Ex: https://loja.com.br/produto ou fornecedor"
            prepend-inner-icon="link"
            rounded="lg"
            size="md"
            variant="outline"
          />
          <div class="text-caption text-medium-emphasis mt-1">
            Link externo para verificação do modelo, catálogo técnico ou loja virtual.
          </div>
        </UiCol>
      </UiRow>
    </div>

    <template #actions>
      <div class="d-flex justify-end ga-2 w-100">
        <UiButton :disabled="isSaving" variant="ghost" @click="close">Cancelar</UiButton>
        <UiButton color="primary" :loading="isSaving" variant="solid" @click="saveRealProduct">
          {{ isEditing ? 'Salvar Alterações' : 'Adicionar' }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
