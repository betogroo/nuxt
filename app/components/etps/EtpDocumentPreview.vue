<script setup lang="ts">
  import { ETP_INSTITUTIONAL_DEFAULTS } from '~/constants/etp-sections'
  import type { ResolvedEtpSection } from '~/utils/etpDocument'

  defineProps<{
    etpNumber: string
    demandName: string
    sections: ResolvedEtpSection[]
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
        data-testid="btn-copy-etp-text"
        prepend-icon="copy"
        size="sm"
        variant="outline"
        @click="emit('copy-text')"
      >
        Copiar Texto (SEI)
      </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-print-etp"
        prepend-icon="print"
        size="sm"
        variant="outline"
        @click="emit('print')"
      >
        Imprimir / Salvar PDF
      </UiButton>
      <UiButton
        color="primary"
        data-testid="btn-export-etp-pdf"
        :loading="isExportingPdf"
        prepend-icon="download"
        size="sm"
        @click="emit('export-pdf')"
      >
        Baixar PDF
      </UiButton>
    </div>

    <UiCard class="pa-8 mx-auto" elevation="1" style="max-width: 900px" variant="outline">
      <div class="text-center pb-4 mb-6 border-b">
        <div class="text-h6 font-weight-bold text-uppercase">
          Estudo Técnico Preliminar (ETP) Nº {{ etpNumber }}
        </div>
        <div class="text-body-2 text-grey-darken-1 mt-1">
          {{ ETP_INSTITUTIONAL_DEFAULTS.municipality }} — {{ demandName }}
        </div>
      </div>

      <div
        v-for="sec in sections"
        :key="sec.key"
        class="mb-6"
        :data-testid="`etp-preview-section-${sec.number}`"
      >
        <h3 class="text-subtitle-1 font-weight-bold text-uppercase pb-1 mb-3 border-b">
          {{ sec.title }}
        </h3>

        <p
          v-for="(paragraph, pIdx) in sec.paragraphs"
          :key="pIdx"
          class="text-body-2 mb-2"
          style="text-align: justify; line-height: 1.6"
        >
          {{ paragraph }}
        </p>

        <div v-if="sec.table" class="my-4">
          <div v-if="sec.table.caption" class="text-caption font-weight-bold mb-2">
            {{ sec.table.caption }}
          </div>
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
                <td v-for="(cell, cIdx) in row" :key="cIdx">{{ cell }}</td>
              </tr>
            </tbody>
          </UiTable>
        </div>

        <div v-if="sec.afterTableTitle" class="text-subtitle-2 font-weight-bold mt-4 mb-2">
          {{ sec.afterTableTitle }}
        </div>

        <p
          v-for="(paragraph, aIdx) in sec.afterTableParagraphs || []"
          :key="`after-${aIdx}`"
          class="text-body-2 mb-2"
          style="text-align: justify; line-height: 1.6"
        >
          {{ paragraph }}
        </p>

        <div v-if="sec.secondTable" class="my-4">
          <div v-if="sec.secondTable.caption" class="text-caption font-weight-bold mb-2">
            {{ sec.secondTable.caption }}
          </div>
          <UiTable density="compact">
            <thead>
              <tr>
                <th v-for="(header, hIdx) in sec.secondTable.headers" :key="hIdx">{{ header }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="sec.secondTable.rows.length === 0">
                <td class="text-center text-grey py-3" :colspan="sec.secondTable.headers.length">
                  Sem registros
                </td>
              </tr>
              <tr v-for="(row, rIdx) in sec.secondTable.rows" :key="rIdx">
                <td v-for="(cell, cIdx) in row" :key="cIdx">{{ cell }}</td>
              </tr>
            </tbody>
          </UiTable>
        </div>
      </div>
    </UiCard>
  </div>
</template>
