<script setup lang="ts">
  import { formatCnpj, formatUnitPrice } from '~/utils/formatters'
  import { APP_ROUTES } from '~/utils/routes'
  import { getItemDisputeResult, getItemSubtotal } from '~/utils/bids'

  definePageMeta({ middleware: ['uge'] })
  const route = useRoute()
  const router = useRouter()

  const demandId = route.params.id as string
  const supplierId = route.params.supplierId as string

  const { fetchDemandDetails } = useDemands()
  const { fetchSupplierById } = useSuppliers()
  const { fetchDemandProducts } = useDemandProducts()

  const { data: _demand } = useAsyncData(`demand-${demandId}`, () => fetchDemandDetails(demandId))
  const { data: supplier } = useAsyncData(`supplier-${supplierId}`, () =>
    fetchSupplierById(supplierId),
  )
  const { data: demandProducts, pending } = useAsyncData(`demand-products-${demandId}`, () =>
    fetchDemandProducts(demandId),
  )

  const wonItems = computed(() => {
    if (!demandProducts.value) return []

    const items = []

    for (const product of demandProducts.value) {
      const dispute = getItemDisputeResult(product)

      if (
        dispute.outcome === 'winner' &&
        dispute.winningBid &&
        dispute.winningBid.supplier_id === supplierId
      ) {
        items.push({
          ...product,
          winning_bid_amount: dispute.winningAmount,
          subtotal:
            dispute.totalFinal ?? getItemSubtotal(dispute.winningAmount || 0, product.quantity),
        })
      }
    }

    return items
  })

  const supplierDisplayNameInDemand = computed(() => {
    for (const product of demandProducts.value || []) {
      for (const bid of product.demand_product_bids || []) {
        if (bid.supplier_id === supplierId && bid.supplier_name_snapshot?.trim()) {
          return bid.supplier_name_snapshot.trim()
        }
      }
    }
    return supplier.value?.company_name || ''
  })

  const grandTotal = computed(() => {
    return wonItems.value.reduce((sum, item) => sum + item.subtotal, 0)
  })

  const goBack = () => {
    router.push({ path: APP_ROUTES.demands.detail(demandId), query: { tab: 'suppliers' } })
  }
</script>

<template>
  <UiContainer>
    <div class="mb-4 d-flex align-center">
      <UiButton icon="arrowLeft" tooltip="Voltar" variant="ghost" @click="goBack" />
      <h2 class="text-h5 ml-2">Itens Vencidos pelo Fornecedor</h2>
    </div>

    <UiRow>
      <UiCol cols="12" md="4">
        <UiCard class="mb-4" title="Dados do Fornecedor" variant="outline">
          <UiList v-if="supplier" class="bg-transparent" size="sm">
            <UiListItem>
              <template #prepend>
                <UiIcon color="grey" name="company" />
              </template>
              <UiListItemTitle>Razão Social nesta Demanda</UiListItemTitle>
              <UiListItemSubtitle class="text-wrap">{{
                supplierDisplayNameInDemand || supplier.company_name
              }}</UiListItemSubtitle>
              <div
                v-if="
                  supplierDisplayNameInDemand &&
                  supplier.company_name &&
                  supplierDisplayNameInDemand !== supplier.company_name
                "
                class="text-caption text-medium-emphasis mt-1"
              >
                Razão Social atual: <strong>{{ supplier.company_name }}</strong>
              </div>
            </UiListItem>
            <UiListItem>
              <template #prepend>
                <UiIcon color="grey" name="contactDetails" />
              </template>
              <UiListItemTitle>CNPJ</UiListItemTitle>
              <UiListItemSubtitle>
                <div class="d-flex align-center ga-1">
                  <span>{{ formatCnpj(supplier.cnpj) }}</span>
                  <UiCopyButton
                    v-if="supplier.cnpj"
                    clean-digits-only
                    color="secondary"
                    size="xs"
                    success-message="CNPJ copiado!"
                    tooltip="Copiar CNPJ (apenas números)"
                    :value="supplier.cnpj"
                  />
                </div>
              </UiListItemSubtitle>
            </UiListItem>
            <UiListItem v-if="supplier.email">
              <template #prepend>
                <UiIcon color="grey" name="email" />
              </template>
              <UiListItemTitle>E-mail</UiListItemTitle>
              <UiListItemSubtitle>{{ supplier.email }}</UiListItemSubtitle>
            </UiListItem>
          </UiList>
        </UiCard>

        <UiCard title="Resumo" variant="outline">
          <div class="text-center pa-4">
            <div class="text-caption text-grey text-uppercase font-weight-bold mb-1">
              Total Arrematado
            </div>
            <div class="text-h4 text-success font-weight-bold">
              {{ formatCurrency(grandTotal) }}
            </div>
            <div class="text-body-2 text-grey mt-2">Em {{ wonItems.length }} itens</div>
          </div>
        </UiCard>
      </UiCol>

      <UiCol cols="12" md="8">
        <UiCard title="Itens Arrematados" variant="outline">
          <div v-if="pending" class="text-center py-4">
            <UiProgressCircular color="primary" indeterminate></UiProgressCircular>
          </div>
          <UiTable
            v-else
            :headers="[
              { text: 'Produto', value: 'product' },
              { text: 'Nota de Empenho', value: 'commitment', align: 'center' },
              { text: 'Qtd.', value: 'quantity', align: 'center' },
              { text: 'Valor Unit.', value: 'unit_price', align: 'right' },
              { text: 'Subtotal', value: 'subtotal', align: 'right' },
            ]"
            :items="wonItems"
          >
            <template #empty>
              <div class="text-center py-4 text-grey">Nenhum item vencido por este fornecedor.</div>
            </template>
            <template #item-product="{ item }">
              <NuxtLink
                class="text-decoration-none text-primary font-weight-bold"
                :to="APP_ROUTES.demands.item(demandId, item.id)"
              >
                {{ item.product_name_snapshot || item.product?.name || 'Produto desconhecido' }}
              </NuxtLink>
              <div class="text-caption text-grey">
                {{ item.unit_name_snapshot || item.measurement_units?.name || 'Un.' }}
              </div>
            </template>
            <template #item-commitment="{ item }">
              <NuxtLink
                v-if="item.commitment_number"
                class="text-decoration-none"
                :to="APP_ROUTES.commitments.detail(item.commitment_number)"
              >
                <UiChip
                  class="font-weight-bold cursor-pointer"
                  color="indigo"
                  prepend-icon="document"
                  size="xs"
                  variant="soft"
                >
                  {{ item.commitment_number }}
                </UiChip>
              </NuxtLink>
              <span v-else class="text-caption text-grey">Pendente</span>
            </template>
            <template #item-quantity="{ item }">
              {{ item.quantity }}
            </template>
            <template #item-unit_price="{ item }">
              <span class="font-weight-bold">
                {{ formatUnitPrice(item.winning_bid_amount) }}
              </span>
            </template>
            <template #item-subtotal="{ item }">
              <span class="text-success font-weight-bold">
                {{ formatCurrency(item.subtotal) }}
              </span>
            </template>
          </UiTable>
        </UiCard>
      </UiCol>
    </UiRow>
  </UiContainer>
</template>
