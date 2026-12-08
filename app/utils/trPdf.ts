import autoTable from 'jspdf-autotable'
import { TR_INSTITUTIONAL_DEFAULTS } from '~/constants/tr-sections'
import type { EtpDocumentDemandInfo } from '~/utils/etpDocument'
import type { ResolvedTrSection } from '~/utils/trDocument'
import { toSafeFilename } from '~/utils/reportFilename'
import {
  appendPageFooters,
  createA4Doc,
  PDF_MARGIN_X_MM,
  PDF_PAGE_WIDTH_MM,
} from '~/utils/reportPdf'

export async function exportTrPdf(
  trNumber: string,
  demand: EtpDocumentDemandInfo | null | undefined,
  sections: ResolvedTrSection[],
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
  doc.text(`TERMO DE REFERÊNCIA Nº ${trNumber}`, PDF_PAGE_WIDTH_MM / 2, y, { align: 'center' })
  y += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105)
  const metaLines = [
    `Órgão/Unidade: ${TR_INSTITUTIONAL_DEFAULTS.organUnit} — UGE ${TR_INSTITUTIONAL_DEFAULTS.ugeCode}`,
    `Processo SEI: ${demand?.process_number || '-'} | Dispensa Eletrônica nº: ${demand?.dispute_number || demand?.internal_process_number || trNumber}`,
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
      const footRows =
        sec.table.footerLabel && sec.table.footerValue
          ? [
              [
                {
                  content: sec.table.footerLabel,
                  colSpan: Math.max(1, sec.table.headers.length - 2),
                  styles: { halign: 'right' as const, fontStyle: 'bold' as const },
                },
                {
                  content: sec.table.footerValue,
                  colSpan: 2,
                  styles: { halign: 'right' as const, fontStyle: 'bold' as const },
                },
              ],
            ]
          : undefined

      autoTable(doc, {
        startY: y,
        margin: { left: PDF_MARGIN_X_MM, right: PDF_MARGIN_X_MM },
        head: [sec.table.headers],
        body: sec.table.rows.length > 0 ? sec.table.rows : [['Sem itens']],
        foot: footRows,
        styles: { fontSize: 7.5, cellPadding: 2, valign: 'top' },
        headStyles: { fillColor: [30, 58, 95], textColor: [255, 255, 255], fontStyle: 'bold' },
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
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

  appendPageFooters(doc, `TR ${trNumber}`, TR_INSTITUTIONAL_DEFAULTS.organUnit)
  const safeName = toSafeFilename(`tr_${trNumber}`, 'tr')
  doc.save(`${safeName}.pdf`)
}
