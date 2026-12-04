import autoTable from 'jspdf-autotable'
import type { ResolvedEtpSection } from '~/utils/etpDocument'
import { toSafeFilename } from '~/utils/reportFilename'
import {
  appendPageFooters,
  createA4Doc,
  PDF_MARGIN_X_MM,
  PDF_PAGE_WIDTH_MM,
} from '~/utils/reportPdf'

export async function exportEtpPdf(
  etpNumber: string,
  demandName: string,
  sections: ResolvedEtpSection[],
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
  doc.text(`ESTUDO TÉCNICO PRELIMINAR (ETP) Nº ${etpNumber}`, PDF_PAGE_WIDTH_MM / 2, y, {
    align: 'center',
  })
  y += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(71, 85, 105)
  const subtitleLines = doc.splitTextToSize(demandName, maxWidth) as string[]
  doc.text(subtitleLines, PDF_PAGE_WIDTH_MM / 2, y, { align: 'center' })
  y += subtitleLines.length * 4.5 + 4
  doc.setTextColor(15, 23, 42)

  for (const sec of sections) {
    ensureSpace(14)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.text(sec.title.toUpperCase(), PDF_MARGIN_X_MM, y)
    y += 5.5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)

    for (const p of sec.paragraphs) {
      const wrapped = doc.splitTextToSize(p, maxWidth) as string[]
      ensureSpace(wrapped.length * 4.5 + 3)
      doc.text(wrapped, PDF_MARGIN_X_MM, y)
      y += wrapped.length * 4.5 + 2.5
    }

    const renderTable = (table: NonNullable<ResolvedEtpSection['table']>) => {
      if (table.caption) {
        ensureSpace(8)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.5)
        doc.text(table.caption, PDF_MARGIN_X_MM, y)
        y += 4.5
      }
      autoTable(doc, {
        startY: y,
        margin: { left: PDF_MARGIN_X_MM, right: PDF_MARGIN_X_MM },
        head: [table.headers],
        body: table.rows.length > 0 ? table.rows : [['Sem registros']],
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      })
      const docWithAutoTable = doc as unknown as { lastAutoTable?: { finalY?: number } }
      y = (docWithAutoTable.lastAutoTable?.finalY || y) + 5
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
    }

    if (sec.table) renderTable(sec.table)

    if (sec.afterTableTitle) {
      ensureSpace(8)
      doc.setFont('helvetica', 'bold')
      doc.text(sec.afterTableTitle, PDF_MARGIN_X_MM, y)
      y += 5
      doc.setFont('helvetica', 'normal')
    }

    for (const p of sec.afterTableParagraphs || []) {
      const wrapped = doc.splitTextToSize(p, maxWidth) as string[]
      ensureSpace(wrapped.length * 4.5 + 3)
      doc.text(wrapped, PDF_MARGIN_X_MM, y)
      y += wrapped.length * 4.5 + 2.5
    }

    if (sec.secondTable) renderTable(sec.secondTable)
    y += 2
  }

  appendPageFooters(
    doc,
    `ETP ${etpNumber}`,
    'Delegacia Seccional de Polícia de São Joaquim da Barra',
  )
  const safeName = toSafeFilename(`etp_${etpNumber}`, 'etp')
  doc.save(`${safeName}.pdf`)
}
