import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Business, Doc, Payment } from '../types';
import { calcLine, calcTotals } from './calculations';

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
  const effectiveGst = d.includeGst === false ? 0 : d.gst;
  const totals = calcTotals(d.items, d.discount, effectiveGst);
  autoTable(pdf, {
    startY,
    body: [
      ['Subtotal', pdfMoney(totals.subtotal)],
      ['Discount', pdfMoney(totals.discount)],
      ...(effectiveGst > 0
        ? [
            [`CGST (${totals.cgstRate}%)`, pdfMoney(totals.cgst)],
            [`SGST (${totals.sgstRate}%)`, pdfMoney(totals.sgst)],
          ]
        : []),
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
      if (data.section === 'body' && data.row.index === (effectiveGst > 0 ? 4 : 2)) {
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

  const brandMarkSize = 14;
  addBrandMark(pdf, (pageWidth - brandMarkSize) / 2, 8, brandMarkSize);
  pdf.setTextColor(34, 48, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text('MG HOME INTERIOR', pageWidth / 2, 30, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(112, 125, 115);
  pdf.text('MURARI SHARMA  |  FURNITURE & INTERIORS', pageWidth / 2, 35, { align: 'center' });
  pdf.setFontSize(9);
  pdf.setTextColor(65, 72, 67);
  pdf.text(
    [b.owner ? `Owner: ${b.owner}` : '', b.phone, b.address, b.gstin ? `GSTIN: ${b.gstin}` : ''].filter(Boolean).join('  •  '),
    pageWidth / 2,
    43,
    { maxWidth: contentWidth, align: 'center' },
  );
  pdf.setDrawColor(216, 190, 125);
  pdf.setLineWidth(0.55);
  pdf.line(PAGE_MARGIN, 49, pageWidth - PAGE_MARGIN, 49);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.setTextColor(34, 48, 39);
  pdf.text(d.type === 'Invoice' ? 'TAX INVOICE' : 'QUOTATION', pageWidth / 2, 60, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(65, 72, 67);
  pdf.text(`No. ${d.number}   |   Date: ${d.date}`, PAGE_MARGIN, 69);
  pdf.setFont('helvetica', 'bold');
  pdf.text('CUSTOMER', PAGE_MARGIN, 78);
  pdf.setFont('helvetica', 'normal');
  pdf.text(d.customerName, PAGE_MARGIN + 23, 78, { maxWidth: contentWidth - 23 });

  const itemTableStartY = 86;
  autoTable(pdf, {
    startY: itemTableStartY,
    head: [['Item', 'Size', 'Qty', 'Sq.ft', 'Rate', 'Amount']],
    body: d.items.map((item) => [
      item.name,
      item.size,
      String(item.qty),
      item.calculationMode === 'manual' ? '-' : item.area.toFixed(2),
      item.rate > 0 ? pdfMoney(item.rate) : '-',
      pdfMoney(calcLine(item)),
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

  let totalsEndY = addTotals(pdf, d, totalsStartY);
  const bankLines = d.includeBankDetails === false ? [] : [
    b.accountHolder ? `Account holder: ${b.accountHolder}` : '',
    b.bankName ? `Bank: ${b.bankName}` : '',
    b.accountNumber ? `Account no.: ${b.accountNumber}` : '',
    b.ifsc ? `IFSC: ${b.ifsc}` : '',
    b.upiId ? `UPI: ${b.upiId}` : '',
  ].filter(Boolean);
  if (bankLines.length) {
    let bankY = totalsEndY + 9;
    if (bankY + 6 + bankLines.length * 4.5 > pageHeight - PAGE_BOTTOM_MARGIN) {
      pdf.addPage();
      bankY = PAGE_MARGIN + 4;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(34, 48, 39);
    pdf.text('Bank details for payment', PAGE_MARGIN, bankY);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(65, 72, 67);
    bankLines.forEach((line, i) => pdf.text(line, PAGE_MARGIN, bankY + 5 + i * 4.5));
    totalsEndY = bankY + 5 + bankLines.length * 4.5;
  }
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

  const brandMarkSize = 14;
  addBrandMark(pdf, (pageWidth - brandMarkSize) / 2, 8, brandMarkSize);
  pdf.setTextColor(34, 48, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text('MG HOME INTERIOR', pageWidth / 2, 30, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(112, 125, 115);
  pdf.setFontSize(8);
  pdf.text('MURARI SHARMA  |  FURNITURE & INTERIORS', pageWidth / 2, 35, { align: 'center' });
  pdf.setDrawColor(216, 190, 125);
  pdf.setLineWidth(0.55);
  pdf.line(PAGE_MARGIN, 43, pageWidth - PAGE_MARGIN, 43);

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(65, 72, 67);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text('PAYMENT RECEIPT', pageWidth / 2, 56, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.text(`Receipt no. ${p.number}`, PAGE_MARGIN, 69);
  pdf.text(`Date: ${p.date}`, PAGE_MARGIN, 78);
  pdf.text(`Received from: ${p.customerName}`, PAGE_MARGIN, 92, { maxWidth: pageWidth - PAGE_MARGIN * 2 });
  pdf.text(`Against document: ${p.docId}`, PAGE_MARGIN, 102, { maxWidth: pageWidth - PAGE_MARGIN * 2 });
  pdf.text(`Payment method: ${p.method}`, PAGE_MARGIN, 112);
  pdf.text(`Reference: ${p.reference || '-'}`, PAGE_MARGIN, 122);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(`Amount received: ${pdfMoney(p.amount)}`, PAGE_MARGIN, 146, { maxWidth: pageWidth - PAGE_MARGIN * 2 });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text('Thank you for your payment.', PAGE_MARGIN, 160);
  pdf.save(`${p.number}.pdf`);
}
