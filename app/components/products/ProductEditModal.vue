<script setup lang="ts">
  import { watch } from 'vue'
  import { productFormSchema } from '~/schemas/forms/product'
  import { useZodForm } from '~/composables/useZodForm'

  export interface EditableProductData {
    id: string
    name: string
    expense_nature_id?: string | null
    expense_natures?: { id: string; name: string } | null
    product_class_id?: string | null
    product_classes?: { id: string; name: string } | null
    cat_mat?: number | null
    cat_bec?: number | null
    is_active: boolean
  }

  export interface CatalogSelectOption {
    id: string
    name: string
  }

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      productId: string
      product?: EditableProductData | null
      expenseNatures?: CatalogSelectOption[]
      productClasses?: CatalogSelectOption[]
    }>(),
    {
      product: null,
      expenseNatures: () => [],
      productClasses: () => [],
    },
  )

  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved'): void
  }>()

  const toast = useToast()
  const { updateProduct } = useProducts()
  const { registerPendingExpenseNature } = useExpenseNatures()
  const { registerPendingProductClass } = useProductClasses()
  const { isSaving, error: saveError, run: runSave } = useSaveState()

  const { errors, defineField, resetForm, handleSubmit } = useZodForm(productFormSchema, {
    name: '',
    expense_nature_id: null,
    is_suggesting_nature: false,
    suggested_nature_id: '',
    suggested_nature_name: '',
    product_class_id: null,
    is_suggesting_class: false,
    suggested_class_id: '',
    suggested_class_name: '',
    cat_mat: null,
    cat_bec: null,
    is_active: true,
  })

  const [name, nameProps] = defineField('name')
  const [expenseNatureId, expenseNatureIdProps] = defineField('expense_nature_id')
  const [productClassId, productClassIdProps] = defineField('product_class_id')
  const [isSuggestingNature, isSuggestingNatureProps] = defineField('is_suggesting_nature')
  const [suggestedNatureId, suggestedNatureIdProps] = defineField('suggested_nature_id')
  const [suggestedNatureName, suggestedNatureNameProps] = defineField('suggested_nature_name')
  const [isSuggestingClass, isSuggestingClassProps] = defineField('is_suggesting_class')
  const [suggestedClassId, suggestedClassIdProps] = defineField('suggested_class_id')
  const [suggestedClassName, suggestedClassNameProps] = defineField('suggested_class_name')
  const [catMat, catMatProps] = defineField('cat_mat')
  const [catBec, catBecProps] = defineField('cat_bec')
  const [isActive, isActiveProps] = defineField('is_active')

  const syncForm = () => {
    saveError.value = ''
    if (!props.product) return
    resetForm({
      values: {
        id: props.product.id,
        name: props.product.name,
        expense_nature_id:
          props.product.expense_nature_id || props.product.expense_natures?.id || null,
        is_suggesting_nature: false,
        suggested_nature_id: '',
        suggested_nature_name: '',
        product_class_id:
          props.product.product_class_id || props.product.product_classes?.id || null,
        is_suggesting_class: false,
        suggested_class_id: '',
        suggested_class_name: '',
        cat_mat: props.product.cat_mat ?? null,
        cat_bec: props.product.cat_bec ?? null,
        is_active: props.product.is_active,
      },
    })
  }

  watch(
    () => [props.modelValue, props.product] as const,
    ([isOpen]) => {
      if (isOpen) {
        syncForm()
      }
    },
    { immediate: true },
  )

  const close = () => {
    if (isSaving.value) return
    emit('update:modelValue', false)
  }

  const saveProductEdit = handleSubmit(async (values) => {
    await runSave(async () => {
      let finalExpenseNatureId = values.expense_nature_id
      let finalProductClassId = values.product_class_id

      if (
        values.is_suggesting_nature &&
        values.suggested_nature_id &&
        values.suggested_nature_name
      ) {
        const expenseNature = await registerPendingExpenseNature({
          id: values.suggested_nature_id,
          name: values.suggested_nature_name,
        })
        finalExpenseNatureId = expenseNature.id
      }

      if (values.is_suggesting_class && values.suggested_class_id && values.suggested_class_name) {
        const pClass = await registerPendingProductClass({
          id: values.suggested_class_id,
          name: values.suggested_class_name,
        })
        finalProductClassId = pClass.id
      }

      const payload = {
        name: values.name,
        expense_nature_id: finalExpenseNatureId,
        product_class_id: finalProductClassId,
        cat_mat: values.cat_mat ?? null,
        cat_bec: values.cat_bec ?? null,
        is_active: values.is_active,
      }

      await updateProduct(props.productId, payload)
      toast.success('Produto atualizado com sucesso!')
      emit('saved')
      emit('update:modelValue', false)
    })
  })
</script>

<template>
  <UiModal
    max-width="500px"
    :model-value="modelValue"
    title="Editar Produto"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiAlert v-if="saveError" class="mb-4" size="sm" type="error" variant="soft">
      {{ saveError }}
    </UiAlert>

    <UiInput
      v-model="name"
      v-bind="nameProps"
      class="mb-3"
      :error-messages="errors.name"
      label="Nome do Produto *"
    />

    <div class="d-flex ga-3 mb-3">
      <UiInput
        v-model.number="catMat"
        v-bind="catMatProps"
        :error-messages="errors.cat_mat"
        label="CATMAT (opcional)"
        placeholder="Ex: 123456"
        type="number"
      />
      <UiInput
        v-model.number="catBec"
        v-bind="catBecProps"
        :error-messages="errors.cat_bec"
        label="CATBEC (opcional)"
        placeholder="Ex: 78910"
        type="number"
      />
    </div>

    <UiSwitch
      v-model="isSuggestingNature"
      v-bind="isSuggestingNatureProps"
      class="mb-3"
      color="primary"
      :error-messages="errors.is_suggesting_nature"
      label="Não encontrou a natureza? Sugerir nova"
    />

    <UiAutocomplete
      v-if="!isSuggestingNature"
      v-model="expenseNatureId"
      v-bind="expenseNatureIdProps"
      class="mb-3"
      :error-messages="errors.expense_nature_id"
      :item-title="
        (item: Record<string, unknown>) =>
          typeof item === 'object' && item !== null ? `${item.id} - ${item.name}` : ''
      "
      item-value="id"
      :items="expenseNatures || []"
      label="Natureza de Despesa *"
      rounded="lg"
      size="md"
      variant="outline"
    />

    <div v-else class="d-flex gap-3 mb-3">
      <UiInput
        v-model="suggestedNatureId"
        v-bind="suggestedNatureIdProps"
        :error-messages="errors.suggested_nature_id"
        label="Código (Ex: 33903000)"
      />
      <UiInput
        v-model="suggestedNatureName"
        v-bind="suggestedNatureNameProps"
        :error-messages="errors.suggested_nature_name"
        label="Nome da Natureza"
      />
    </div>

    <UiSwitch
      v-model="isSuggestingClass"
      v-bind="isSuggestingClassProps"
      class="mb-3"
      color="primary"
      :error-messages="errors.is_suggesting_class"
      label="Não encontrou a classe? Sugerir nova"
    />

    <UiAutocomplete
      v-if="!isSuggestingClass"
      v-model="productClassId"
      v-bind="productClassIdProps"
      class="mb-3"
      clearable
      :error-messages="errors.product_class_id"
      :item-title="
        (item: Record<string, unknown>) =>
          typeof item === 'object' && item !== null ? `${item.id} - ${item.name}` : ''
      "
      item-value="id"
      :items="productClasses || []"
      label="Classe de Produto"
      rounded="lg"
      size="md"
      variant="outline"
    />

    <div v-else class="d-flex gap-3 mb-3">
      <UiInput
        v-model="suggestedClassId"
        v-bind="suggestedClassIdProps"
        :error-messages="errors.suggested_class_id"
        label="Código (Ex: 5915)"
      />
      <UiInput
        v-model="suggestedClassName"
        v-bind="suggestedClassNameProps"
        :error-messages="errors.suggested_class_name"
        label="Nome da Classe"
      />
    </div>

    <UiSwitch
      v-model="isActive"
      v-bind="isActiveProps"
      color="success"
      :error-messages="errors.is_active"
      label="Produto ativo no sistema"
    />

    <template #actions>
      <UiButton :disabled="isSaving" variant="ghost" @click="close">Cancelar</UiButton>
      <UiButton color="primary" :loading="isSaving" variant="solid" @click="saveProductEdit">
        Salvar Alterações
      </UiButton>
    </template>
  </UiModal>
</template>
