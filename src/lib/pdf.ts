import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Business, Doc, Payment } from '../types';
import { calcTotals } from './calculations';

const PAGE_MARGIN = 14;
const PAGE_BOTTOM_MARGIN = 18;
const pdfNumberFormat = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function pdfMoney(value: number) {
  return `INR ${pdfNumberFormat.format(Number.isFinite(value) ? value : 0)}`;
}

function addBrandMark(pdf: jsPDF, x: number, y: number, size: number) {
  pdf.setFillColor(24, 59, 43);
  pdf.roundedRect(x, y, size, size, 2.5, 2.5, 'F');
  pdf.setDrawColor(216, 190, 125);
  pdf.setLineWidth(0.55);
  pdf.line(x + 3, y + 8, x + size / 2, y + 3);
  pdf.line(x + size / 2, y + 3, x + size - 3, y + 8);
  pdf.setDrawColor(248, 246, 239);
  pdf.setLineWidth(0.4);
  pdf.line(x + 4, y + 8, x + 4, y + size - 3);
  pdf.line(x + size - 4, y + 8, x + size - 4, y + size - 3);
  pdf.setTextColor(248, 246, 239);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(size * 0.48);
  pdf.text('MG', x + size / 2, y + size - 4, { align: 'center' });
}

function addTotals(pdf: jsPDF, d: Doc, startY: number) {
  const totals = calcTotals(d.items, d.discount, d.gst);
  autoTable(pdf, {
    startY,
    body: [
      ['Subtotal', pdfMoney(totals.subtotal)],
      ['Discount', pdfMoney(totals.discount)],
      [`GST (${d.gst}%)`, pdfMoney(totals.tax)],
      ['Total', pdfMoney(totals.total)],
    ],
    theme: 'plain',
    tableWidth: 90,
    margin: { left: 106, right: PAGE_MARGIN, bottom: PAGE_BOTTOM_MARGIN },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: { top: 2.2, right: 3, bottom: 2.2, left: 3 },
      textColor: [45, 53, 48],
      overflow: 'linebreak',
    },
    columnStyles: {
      0: { cellWidth: 50, halign: 'left' },
      1: { cellWidth: 40, halign: 'right' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 3) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.lineWidth = 0.35;
        data.cell.styles.lineColor = [26, 64, 47];
      }
    },
  });

  return (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 34;
}

export function exportPdf(d: Doc, b: Business) {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;

  addBrandMark(pdf, PAGE_MARGIN, 10, 18);
  pdf.setTextColor(34, 48, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.text('MG HOME INTERIOR', PAGE_MARGIN + 23, 17);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(112, 125, 115);
  pdf.text('MURARI SHARMA  ·  FURNITURE & INTERIORS', PAGE_MARGIN + 23, 23);
  pdf.setFontSize(9);
  pdf.setTextColor(65, 72, 67);
  pdf.text(
    [b.phone, b.address, b.gstin ? `GSTIN: ${b.gstin}` : ''].filter(Boolean).join('  •  '),
    PAGE_MARGIN,
    33,
    { maxWidth: contentWidth },
  );
  pdf.setDrawColor(220);
  pdf.line(PAGE_MARGIN, 37, pageWidth - PAGE_MARGIN, 37);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(d.type === 'Invoice' ? 'TAX INVOICE' : 'QUOTATION', PAGE_MARGIN, 47);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text(`No. ${d.number}`, PAGE_MARGIN, 55);
  pdf.text(`Date: ${d.date}`, PAGE_MARGIN, 61);
  pdf.text(`Customer: ${d.customerName}`, PAGE_MARGIN, 71, { maxWidth: contentWidth });

  const itemTableStartY = 79;
  autoTable(pdf, {
    startY: itemTableStartY,
    head: [['Item', 'Size', 'Qty', 'Sq.ft', 'Rate', 'Amount']],
    body: d.items.map((item) => [
      item.name,
      item.size,
      String(item.qty),
      item.area.toFixed(2),
      pdfMoney(item.rate),
      pdfMoney(item.amount),
    ]),
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_BOTTOM_MARGIN },
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.6, overflow: 'linebreak' },
    headStyles: { fillColor: [26, 64, 47], fontSize: 8.5 },
    columnStyles: {
      0: { cellWidth: 45 },
      1: { cellWidth: 36 },
      2: { cellWidth: 16, halign: 'right' },
      3: { cellWidth: 20, halign: 'right' },
      4: { cellWidth: 33, halign: 'right' },
      5: { cellWidth: 32, halign: 'right' },
    },
  });

  const itemTableY = (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? itemTableStartY;
  let totalsStartY = itemTableY + 8;
  if (totalsStartY + 38 > pageHeight - PAGE_BOTTOM_MARGIN) {
    pdf.addPage();
    totalsStartY = PAGE_MARGIN;
  }

  const totalsEndY = addTotals(pdf, d, totalsStartY);
  if (d.notes.trim()) {
    const noteLines = pdf.splitTextToSize(`Notes: ${d.notes.trim()}`, contentWidth);
    let notesY = totalsEndY + 8;
    const noteLineHeight = 4.5;
    if (notesY + noteLineHeight > pageHeight - PAGE_BOTTOM_MARGIN) {
      pdf.addPage();
      notesY = PAGE_MARGIN + 4;
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    for (const line of noteLines) {
      if (notesY + noteLineHeight > pageHeight - PAGE_BOTTOM_MARGIN) {
        pdf.addPage();
        notesY = PAGE_MARGIN + 4;
      }
      pdf.text(line, PAGE_MARGIN, notesY);
      notesY += noteLineHeight;
    }
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  for (let page = 1; page <= pdf.getNumberOfPages(); page += 1) {
    pdf.setPage(page);
    pdf.text('Thank you for your business.', PAGE_MARGIN, pageHeight - 9);
  }
  pdf.save(`${d.number}.pdf`);
}

export function receiptPdf(p: Payment, _b: Business) {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.getWidth();

  addBrandMark(pdf, PAGE_MARGIN, 10, 18);
  pdf.setTextColor(34, 48, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.text('MG HOME INTERIOR', PAGE_MARGIN + 23, 17);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(112, 125, 115);
  pdf.setFontSize(8);
  pdf.text('MURARI SHARMA  ·  FURNITURE & INTERIORS', PAGE_MARGIN + 23, 23);

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(65, 72, 67);
  pdf.setFontSize(10);
  pdf.text('PAYMENT RECEIPT', PAGE_MARGIN, 45);
  pdf.setFontSize(11);
  pdf.text(`Receipt no. ${p.number}`, PAGE_MARGIN, 58);
  pdf.text(`Date: ${p.date}`, PAGE_MARGIN, 67);
  pdf.text(`Received from: ${p.customerName}`, PAGE_MARGIN, 81, { maxWidth: pageWidth - PAGE_MARGIN * 2 });
  pdf.text(`Against document: ${p.docId}`, PAGE_MARGIN, 91, { maxWidth: pageWidth - PAGE_MARGIN * 2 });
  pdf.text(`Payment method: ${p.method}`, PAGE_MARGIN, 101);
  pdf.text(`Reference: ${p.reference || '-'}`, PAGE_MARGIN, 111);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(`Amount received: ${pdfMoney(p.amount)}`, PAGE_MARGIN, 130, { maxWidth: pageWidth - PAGE_MARGIN * 2 });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text('Thank you for your payment.', PAGE_MARGIN, 151);
  pdf.save(`${p.number}.pdf`);
}
