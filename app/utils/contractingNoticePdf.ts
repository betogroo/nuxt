import autoTable from 'jspdf-autotable'
import { CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS } from '~/constants/contracting-notice-sections'
import type {
  ContractingNoticeDemandInfo,
  ResolvedContractingNoticeSection,
} from '~/utils/contractingNoticeDocument'
import { toSafeFilename } from '~/utils/reportFilename'
import {
  appendPageFooters,
  createA4Doc,
  PDF_MARGIN_X_MM,
  PDF_PAGE_WIDTH_MM,
} from '~/utils/reportPdf'

export async function exportContractingNoticePdf(
  noticeNumber: string,
  demand: ContractingNoticeDemandInfo | null | undefined,
  sections: ResolvedContractingNoticeSection[],
): Promise<void> {
  const doc = await createA4Doc()
  const maxWidth = PDF_PAGE_WIDTH_MM - PDF_MARGIN_X_MM * 2
  let y = 18

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 278) {
      doc.addPage()
      y = 18
    }
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(`AVISO DE CONTRATAÇÃO DIRETA Nº ${noticeNumber}`, PDF_PAGE_WIDTH_MM / 2, y, {
    align: 'center',
  })
  y += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105)
  const metaLines = [
    `Contratante (UASG / UGE): ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnitFull}`,
    `Processo Administrativo SEI-SP nº: ${demand?.process_number || '-'}`,
    `Critério: ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.judgmentCriterion} | ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.executionRegime}`,
  ]
  for (const ml of metaLines) {
    doc.text(ml, PDF_PAGE_WIDTH_MM / 2, y, { align: 'center' })
    y += 4.5
  }
  y += 3
  doc.setTextColor(15, 23, 42)

  for (const sec of sections) {
    ensureSpace(14)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    const titleLines = doc.splitTextToSize(sec.title, maxWidth) as string[]
    doc.text(titleLines, PDF_MARGIN_X_MM, y)
    y += titleLines.length * 4.8 + 1.5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)

    for (const p of sec.paragraphs) {
      const wrapped = doc.splitTextToSize(p, maxWidth) as string[]
      ensureSpace(wrapped.length * 4.4 + 2.5)
      doc.text(wrapped, PDF_MARGIN_X_MM, y)
      y += wrapped.length * 4.4 + 2.2
    }

    if (sec.table) {
      const isTwoColumnSummary = sec.table.headers.length === 2
      autoTable(doc, {
        startY: y,
        margin: { left: PDF_MARGIN_X_MM, right: PDF_MARGIN_X_MM },
        head: [sec.table.headers],
        body:
          sec.table.rows.length > 0
            ? sec.table.rows
            : [sec.table.headers.map((_, idx) => (idx === 0 ? 'Sem registros' : '-'))],
        styles: { fontSize: 8.5, cellPadding: 2.5, valign: 'top' },
        columnStyles: isTwoColumnSummary
          ? {
              0: { fontStyle: 'bold', cellWidth: 55 },
            }
          : {
              0: { halign: 'center', fontStyle: 'bold', cellWidth: 16 },
              2: { halign: 'right', cellWidth: 36 },
              3: { halign: 'center', cellWidth: 38 },
            },
        headStyles: { fillColor: [30, 58, 95], textColor: [255, 255, 255], fontStyle: 'bold' },
      })
      const docWithAutoTable = doc as unknown as { lastAutoTable?: { finalY?: number } }
      y = (docWithAutoTable.lastAutoTable?.finalY || y) + 5
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
    }

    for (const p of sec.afterTableParagraphs || []) {
      const wrapped = doc.splitTextToSize(p, maxWidth) as string[]
      ensureSpace(wrapped.length * 4.4 + 2.5)
      doc.text(wrapped, PDF_MARGIN_X_MM, y)
      y += wrapped.length * 4.4 + 2.2
    }

    y += 2
  }

  appendPageFooters(
    doc,
    `Aviso de Contratação ${noticeNumber}`,
    CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnit,
  )
  const safeName = toSafeFilename(`aviso_contratacao_${noticeNumber}`, 'aviso_contratacao')
  doc.save(`${safeName}.pdf`)
}
