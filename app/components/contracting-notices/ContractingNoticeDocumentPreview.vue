<script setup lang="ts">
  import { computed } from 'vue'
  import { CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS } from '~/constants/contracting-notice-sections'
  import type {
    ContractingNoticeDemandInfo,
    ResolvedContractingNoticeSection,
  } from '~/utils/contractingNoticeDocument'

  const props = defineProps<{
    noticeNumber: string
    demand: ContractingNoticeDemandInfo | null | undefined
    sections: ResolvedContractingNoticeSection[]
    isExportingPdf?: boolean
  }>()

  const emit = defineEmits<{
    (e: 'print' | 'export-pdf' | 'copy-text'): void
  }>()

  const objectLabel = computed(() =>
    props.demand?.type === 'permanent'
      ? 'Aquisição de materiais permanentes diversos'
      : 'Aquisição de materiais de consumo diversos',
  )
</script>

<template>
  <div>
    <div class="d-flex justify-end ga-2 flex-wrap mb-4">
      <UiButton
        color="secondary"
        data-testid="btn-copy-contracting-notice-text"
        prepend-icon="copy"
        size="sm"
        variant="outline"
        @click="emit('copy-text')"
      >
        Copiar Texto (SEI)
      </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-print-contracting-notice"
        prepend-icon="print"
        size="sm"
        variant="outline"
        @click="emit('print')"
      >
        Imprimir / Salvar PDF
      </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-export-contracting-notice-pdf"
        :loading="isExportingPdf"
        prepend-icon="download"
        size="sm"
        @click="emit('export-pdf')"
      >
        Baixar PDF
      </UiButton>
    </div>

    <UiCard class="pa-8 mx-auto" elevation="1" style="max-width: 900px" variant="outline">
      <div class="pb-4 mb-6 border-b">
        <div class="text-h6 font-weight-bold text-uppercase text-center">
          Aviso de Contratação Direta Nº {{ noticeNumber }}
        </div>
        <div class="text-body-2 text-grey-darken-1 mt-3">
          <div>
            <strong>Processo Administrativo SEI-SP nº:</strong>
            {{ demand?.process_number || '-' }}
          </div>
          <div>
            <strong>Contratante (UASG / UGE):</strong>
            {{ CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnitFull }}
          </div>
          <div><strong>Objeto:</strong> {{ objectLabel }}</div>
          <div>
            <strong>Critério de Julgamento:</strong>
            {{ CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.judgmentCriterion }}
          </div>
          <div>
            <strong>Regime de Execução:</strong>
            {{ CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.executionRegime }}
          </div>
          <div>
            <strong>Forma de Realização:</strong>
            {{ CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.realizationForm }}
          </div>
          <div>
            <strong>Legislação Aplicável:</strong>
            {{ CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.applicableLegislation }}
          </div>
        </div>
      </div>

      <div
        v-for="sec in sections"
        :key="sec.key"
        class="mb-6"
        :data-testid="`contracting-notice-preview-section-${sec.number}`"
      >
        <h3 class="text-subtitle-1 font-weight-bold pb-1 mb-3 border-b">
          {{ sec.title }}
        </h3>

        <p
          v-for="(paragraph, pIdx) in sec.paragraphs"
          :key="pIdx"
          class="text-body-2 mb-2"
          style="text-align: justify; line-height: 1.6; white-space: pre-line"
        >
          {{ paragraph }}
        </p>

        <div v-if="sec.table" class="my-4">
          <UiTable density="compact">
            <thead>
              <tr>
                <th v-for="(header, hIdx) in sec.table.headers" :key="hIdx">{{ header }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, rIdx) in sec.table.rows" :key="rIdx">
                <td
                  v-for="(cell, cIdx) in row"
                  :key="cIdx"
                  :class="cIdx === 0 ? 'font-weight-bold' : ''"
                  style="white-space: pre-line; vertical-align: top"
                >
                  {{ cell }}
                </td>
              </tr>
            </tbody>
          </UiTable>
        </div>

        <p
          v-for="(paragraph, aIdx) in sec.afterTableParagraphs || []"
          :key="`after-${aIdx}`"
          class="text-body-2 mb-2"
          style="text-align: justify; line-height: 1.6; white-space: pre-line"
        >
          {{ paragraph }}
        </p>
      </div>
    </UiCard>
  </div>
</template>
