import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Business, Doc, Payment } from '../types';
import { amountInWords, calcLine, calcTotals, taxSummary } from './calculations';

const PAGE_MARGIN = 14;
const PAGE_BOTTOM_MARGIN = 18;
const pdfNumberFormat = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function pdfMoney(value: number) {
  return `INR ${pdfNumberFormat.format(Number.isFinite(value) ? value : 0)}`;
}

function billDate(value: string) {
  if (!value) return '-';
  const [y, m, d] = value.split('-');
  return d && m && y ? `${d}/${m}/${y}` : value;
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

// Single logo source: the logo changed in Settings (business.logo) is the one
// used on the website, invoice, quotation and receipt. Falls back to the
// drawn MG mark when no custom logo is set.
function addLogo(pdf: jsPDF, b: Business, centerX: number, y: number, size: number) {
  if (b.logo && b.logo.startsWith('data:image/')) {
    try {
      const props = pdf.getImageProperties(b.logo);
      const ratio = props.width / Math.max(1, props.height);
      const width = ratio >= 1 ? size * 1.6 : size * ratio;
      const height = ratio >= 1 ? (size * 1.6) / ratio : size;
      pdf.addImage(b.logo, props.fileType, centerX - width / 2, y, width, height);
      return;
    } catch {
      // fall through to the default mark
    }
  }
  addBrandMark(pdf, centerX - size / 2, y, size);
}

function finalY(pdf: jsPDF, fallback: number) {
  return (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback;
}

export function exportPdf(d: Doc, b: Business) {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const isInvoice = d.type === 'Invoice';
  const effectiveGst = d.includeGst === false ? 0 : d.gst;
  const totals = calcTotals(d.items, d.discount, effectiveGst);
  const companyName = b.name || 'MG HOME INTERIORS';

  // Header like the real bill: logo, company, address, email/phone, GSTIN.
  addLogo(pdf, b, pageWidth / 2, 8, 14);
  pdf.setTextColor(34, 48, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text(companyName.toUpperCase(), pageWidth / 2, 30, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(65, 72, 67);
  let y = 36;
  const headerLines = [
    b.address,
    [b.email ? `Email: ${b.email}` : '', b.phone ? `Phone: ${b.phone}` : ''].filter(Boolean).join(', '),
    [b.gstin ? `GSTIN: ${b.gstin}` : '', b.owner ? `Owner: ${b.owner}` : ''].filter(Boolean).join('   |   '),
  ].filter(Boolean);
  for (const line of headerLines) {
    const wrapped = pdf.splitTextToSize(line, contentWidth);
    pdf.text(wrapped, pageWidth / 2, y, { align: 'center' });
    y += wrapped.length * 4.5;
  }
  pdf.setDrawColor(216, 190, 125);
  pdf.setLineWidth(0.55);
  pdf.line(PAGE_MARGIN, y + 1, pageWidth - PAGE_MARGIN, y + 1);
  y += 8;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.setTextColor(34, 48, 39);
  pdf.text(isInvoice ? 'Tax Invoice' : 'Quotation', pageWidth / 2, y, { align: 'center' });
  y += 6;

  // Invoice No. / Dated / CASH BILL / Vehicle No. / Mode-Terms of Payment.
  const metaRows: string[][] = [
    [`${isInvoice ? 'Invoice No.' : 'Quotation No.'} ${d.number}`, `Dated: ${billDate(d.date)}`],
  ];
  const metaSecond = [
    isInvoice && d.cashBill ? 'CASH BILL' : '',
    d.vehicleNo ? `Vehicle No.: ${d.vehicleNo}` : '',
  ].filter(Boolean).join('    ');
  if (metaSecond || d.paymentMode) {
    metaRows.push([metaSecond, d.paymentMode ? `Mode/Terms of Payment: ${d.paymentMode}` : '']);
  }
  autoTable(pdf, {
    startY: y,
    body: metaRows,
    theme: 'grid',
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_BOTTOM_MARGIN },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.6, textColor: [45, 53, 48] },
    columnStyles: { 0: { cellWidth: contentWidth / 2 }, 1: { cellWidth: contentWidth / 2 } },
  });
  y = finalY(pdf, y) + 4;

  // Buyer (Bill to) on the left, BANK DETAILS on the right, like the real bill.
  const bankLines = d.includeBankDetails === false ? [] : [
    b.accountHolder || '',
    b.bankName ? `BANK: ${b.bankName}` : '',
    b.accountNumber ? `AC/NO: ${b.accountNumber}` : '',
    b.ifsc ? `IFSC: ${b.ifsc}` : '',
    b.bankBranch ? `BRANCH: ${b.bankBranch}` : '',
    b.upiId ? `UPI: ${b.upiId}` : '',
  ].filter(Boolean);
  const buyerText = ['Buyer (Bill to)', d.customerName, d.buyerAddress || ''].filter(Boolean).join('\n');
  autoTable(pdf, {
    startY: y,
    body: [[buyerText, bankLines.length ? `BANK DETAILS:\n${bankLines.join('\n')}` : '']],
    theme: 'grid',
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_BOTTOM_MARGIN },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 3, textColor: [45, 53, 48], overflow: 'linebreak' },
    columnStyles: { 0: { cellWidth: contentWidth / 2 }, 1: { cellWidth: contentWidth / 2 } },
  });
  y = finalY(pdf, y) + 6;

  // Particulars | HSN/SAC | Amount, with CGST/SGST/Total rows in the table.
  const particulars = d.items.map((item) => {
    const detail = item.calculationMode === 'manual'
      ? ''
      : [item.size, item.qty > 1 ? `Qty ${item.qty}` : '', `${item.area.toFixed(2)} sq.ft`, item.rate > 0 ? `@ ${pdfMoney(item.rate)}` : '']
          .filter(Boolean).join(' · ');
    return [detail ? `${item.name}\n${detail}` : item.name, item.hsn || '-', pdfMoney(calcLine(item))];
  });
  const totalRows: string[][] = [];
  if (d.discount > 0) {
    totalRows.push(['Subtotal', '', pdfMoney(totals.subtotal)]);
    totalRows.push(['Discount', '', `- ${pdfMoney(totals.discount)}`]);
  }
  if (effectiveGst > 0) {
    totalRows.push([`CGST @ ${totals.cgstRate}%`, '', pdfMoney(totals.cgst)]);
    totalRows.push([`SGST @ ${totals.sgstRate}%`, '', pdfMoney(totals.sgst)]);
  }
  totalRows.push(['Total', '', pdfMoney(totals.total)]);
  autoTable(pdf, {
    startY: y,
    head: [['Particulars', 'HSN/SAC', 'Amount']],
    body: [...particulars, ...totalRows],
    theme: 'grid',
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_BOTTOM_MARGIN },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.8, textColor: [45, 53, 48], overflow: 'linebreak' },
    headStyles: { fillColor: [26, 64, 47], fontSize: 9 },
    columnStyles: {
      0: { cellWidth: contentWidth - 62 },
      1: { cellWidth: 28, halign: 'center' },
      2: { cellWidth: 34, halign: 'right' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index >= particulars.length) {
        data.cell.styles.halign = data.column.index === 2 ? 'right' : 'left';
        if (data.row.index === particulars.length + totalRows.length - 1) {
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });
  y = finalY(pdf, y) + 7;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - PAGE_BOTTOM_MARGIN) {
      pdf.addPage();
      y = PAGE_MARGIN + 4;
    }
  };
  const writeLines = (lines: string[], boldFirst = false) => {
    for (const [index, line] of lines.entries()) {
      const wrapped = pdf.splitTextToSize(line, contentWidth);
      ensureSpace(wrapped.length * 4.5 + 2);
      pdf.setFont('helvetica', boldFirst && index === 0 ? 'bold' : 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(45, 53, 48);
      pdf.text(wrapped, PAGE_MARGIN, y);
      y += wrapped.length * 4.5 + 1.5;
    }
  };

  // Total Amount Chargeable (in words) + E. & O.E
  writeLines([
    'Total Amount Chargeable (in words)',
    `${amountInWords(totals.total)}    E. & O.E`,
  ], true);
  y += 2;

  // HSN/SAC tax summary table like the real bill.
  if (effectiveGst > 0) {
    const rows = taxSummary(d.items, d.discount, effectiveGst);
    ensureSpace(30);
    autoTable(pdf, {
      startY: y,
      head: [['HSN/SAC', 'Taxable Value', 'Integrated Tax Rate', 'Integrated Tax Amount', 'Total Tax Amount']],
      body: rows.map((r) => [r.hsn, pdfMoney(r.taxable), `${r.rate}%`, pdfMoney(r.tax), pdfMoney(r.tax)]),
      theme: 'grid',
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_BOTTOM_MARGIN },
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.6, textColor: [45, 53, 48] },
      headStyles: { fillColor: [26, 64, 47], fontSize: 8.5 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'center' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
    y = finalY(pdf, y) + 7;
    writeLines([`Tax Amount (in words): ${amountInWords(totals.tax)}`]);
  }

  if (d.remarks?.trim()) writeLines([`Remarks: ${d.remarks.trim()}`]);
  if (d.notes.trim()) writeLines([`Notes: ${d.notes.trim()}`]);
  if (b.pan) writeLines([`Company's PAN : ${b.pan}`]);

  // Authorized Signatory block.
  ensureSpace(26);
  y += 6;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(45, 53, 48);
  pdf.text(`For ${companyName}`, pageWidth - PAGE_MARGIN, y, { align: 'right' });
  y += 14;
  pdf.setFont('helvetica', 'bold');
  pdf.text('Authorized Signatory', pageWidth - PAGE_MARGIN, y, { align: 'right' });
  y += 8;

  if (isInvoice) {
    ensureSpace(8);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(112, 125, 115);
    pdf.text('This is a Computer-Generated Invoice', pageWidth / 2, y, { align: 'center' });
  }
  pdf.save(`${d.number}.pdf`);
}

export function receiptPdf(p: Payment, b: Business) {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.getWidth();

  addLogo(pdf, b, pageWidth / 2, 8, 14);
  pdf.setTextColor(34, 48, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text((b.name || 'MG HOME INTERIORS').toUpperCase(), pageWidth / 2, 30, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(112, 125, 115);
  pdf.setFontSize(8);
  pdf.text(`${(b.owner || 'MURARI SHARMA').toUpperCase()}  |  FURNITURE & INTERIORS`, pageWidth / 2, 35, { align: 'center' });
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
  pdf.text(`Date: ${billDate(p.date)}`, PAGE_MARGIN, 78);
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
