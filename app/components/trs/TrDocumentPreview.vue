<script setup lang="ts">
  import { TR_INSTITUTIONAL_DEFAULTS } from '~/constants/tr-sections'
  import type { EtpDocumentDemandInfo } from '~/utils/etpDocument'
  import type { ResolvedTrSection } from '~/utils/trDocument'

  defineProps<{
    trNumber: string
    demand: EtpDocumentDemandInfo | null | undefined
    sections: ResolvedTrSection[]
    isExportingPdf?: boolean
  }>()

  const emit = defineEmits<{
    (e: 'print' | 'export-pdf' | 'copy-text'): void
  }>()
</script>

<template>
  <div>
    <div class="d-flex justify-end ga-2 flex-wrap mb-4">
      <UiButton
        color="secondary"
        data-testid="btn-copy-tr-text"
        prepend-icon="copy"
        size="sm"
        variant="outline"
        @click="emit('copy-text')"
      >
        Copiar Texto (SEI)
      </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-print-tr"
        prepend-icon="print"
        size="sm"
        variant="outline"
        @click="emit('print')"
      >
        Imprimir / Salvar PDF
      </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-export-tr-pdf"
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
          Termo de Referência Nº {{ trNumber }}
        </div>
        <div class="text-body-2 text-grey-darken-1 mt-2">
          <div><strong>Órgão/Unidade:</strong> {{ TR_INSTITUTIONAL_DEFAULTS.organUnit }}</div>
          <div>
            <strong>Unidade Gestora Executora (UGE):</strong>
            {{ TR_INSTITUTIONAL_DEFAULTS.ugeCode }}
          </div>
          <div>
            <strong>Processo Administrativo (SEI-SP):</strong> {{ demand?.process_number || '-' }}
          </div>
          <div>
            <strong>Dispensa Eletrônica nº:</strong>
            {{ demand?.dispute_number || demand?.internal_process_number || trNumber }}
          </div>
        </div>
      </div>

      <div
        v-for="sec in sections"
        :key="sec.key"
        class="mb-6"
        :data-testid="`tr-preview-section-${sec.number}`"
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
              <tr v-if="sec.table.rows.length === 0">
                <td class="text-center text-grey py-3" :colspan="sec.table.headers.length">
                  Sem registros
                </td>
              </tr>
              <tr v-for="(row, rIdx) in sec.table.rows" :key="rIdx">
                <td
                  v-for="(cell, cIdx) in row"
                  :key="cIdx"
                  style="white-space: pre-line; vertical-align: top"
                >
                  {{ cell }}
                </td>
              </tr>
            </tbody>
            <tfoot v-if="sec.table.footerLabel && sec.table.footerValue">
              <tr class="font-weight-bold">
                <td class="text-right" :colspan="Math.max(1, sec.table.headers.length - 2)">
                  {{ sec.table.footerLabel }}
                </td>
                <td class="text-right" colspan="2">
                  {{ sec.table.footerValue }}
                </td>
              </tr>
            </tfoot>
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
