import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EquipmentRecord, ExpiryStatus } from '../types/equipment';
import { evaluateRecord, formatDisplayDate } from './dateParser';

interface PdfExportOptions {
  sheetName: string;
  records: EquipmentRecord[];
  filterLabel: string;
  searchQuery: string;
  warningDays: number;
}

export function exportRecordsToPdf({
  sheetName,
  records,
  filterLabel,
  searchQuery,
  warningDays,
}: PdfExportOptions): string {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const now = new Date();
  const generatedText = `${formatDisplayDate(now)} ${now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  // Calculate summary stats for report header
  let expiredCount = 0;
  let expiringCount = 0;
  let validCount = 0;

  const rowStatuses: ExpiryStatus[] = [];

  const bodyRows = records.map((rec, idx) => {
    const ev = evaluateRecord(rec, warningDays);
    rowStatuses.push(ev.overallStatus);

    if (ev.overallStatus === 'expired') expiredCount++;
    else if (ev.overallStatus === 'expiring') expiringCount++;
    else if (ev.overallStatus === 'valid') validCount++;

    const eqTuv = ev.checks.find((c) => c.fieldKey === 'equipmentTuvExpiry');
    const opTuv = ev.checks.find((c) => c.fieldKey === 'operatorTuvExpiry');
    const drvLic = ev.checks.find((c) => c.fieldKey === 'drivingLicenceExpiry');

    const statusText =
      ev.overallStatus === 'expired'
        ? `EXPIRED\n${ev.mostUrgent ? ev.mostUrgent.message : ''}`
        : ev.overallStatus === 'expiring'
        ? `EXPIRING SOON\n${ev.mostUrgent ? ev.mostUrgent.message : ''}`
        : ev.overallStatus === 'valid'
        ? 'VALID'
        : 'NOT SET';

    return [
      rec.sr || String(idx + 1).padStart(2, '0'),
      `${rec.equipmentType}\n${[rec.brand, rec.model].filter(Boolean).join(' ')}`.trim(),
      rec.plateNo || '—',
      `${rec.operatorName || '—'}\n${rec.contactNumber || ''}`.trim(),
      rec.operatorId || '—',
      `${rec.location || '—'}\n${rec.shift || ''}`.trim(),
      drvLic?.parsed.displayDate || '—',
      eqTuv?.parsed.displayDate || '—',
      opTuv?.parsed.displayDate || '—',
      statusText,
      rec.remarks || '',
    ];
  });

  // Top Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('EQUIPMENT & EXPIRY MONITORING REPORT', 12, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  const filterInfo = `Tab: ${sheetName}   |   Filter: ${filterLabel}${
    searchQuery ? `   |   Search: "${searchQuery}"` : ''
  }`;
  doc.text(filterInfo, 12, 17.5);
  doc.text(`Generated: ${generatedText}   |   Warning Threshold: ${warningDays} Days`, 12, 23);

  // Right-side KPI summary chips in header
  const kpiStartX = pageWidth - 108;
  const kpis = [
    { label: 'TOTAL', val: String(records.length), bg: [30, 41, 59] as [number, number, number], fg: [248, 250, 252] as [number, number, number] },
    { label: 'EXPIRED', val: String(expiredCount), bg: [127, 29, 29] as [number, number, number], fg: [254, 202, 202] as [number, number, number] },
    { label: 'EXPIRING', val: String(expiringCount), bg: [120, 53, 15] as [number, number, number], fg: [253, 230, 138] as [number, number, number] },
    { label: 'VALID', val: String(validCount), bg: [6, 78, 59] as [number, number, number], fg: [167, 243, 208] as [number, number, number] },
  ];

  kpis.forEach((k, i) => {
    const x = kpiStartX + i * 24.5;
    doc.setFillColor(...k.bg);
    doc.roundedRect(x, 6, 22, 16, 2, 2, 'F');
    doc.setTextColor(...k.fg);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(k.val, x + 11, 14, { align: 'center' });
    doc.setFontSize(6);
    doc.text(k.label, x + 11, 19.5, { align: 'center' });
  });

  autoTable(doc, {
    startY: 32,
    margin: { left: 10, right: 10, bottom: 14 },
    head: [
      [
        'SR',
        'Equipment / Brand',
        'Plate / Serial',
        'Operator / Phone',
        'ID / Iqama',
        'Location / Shift',
        'Driving Lic.',
        'Eq. TUV',
        'Op. TUV',
        'Expiry Status',
        'Remarks',
      ],
    ],
    body: bodyRows,
    styles: {
      fontSize: 7.3,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [24, 24, 27],
      textColor: [244, 244, 245],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 32 },
      2: { cellWidth: 22, font: 'courier', fontStyle: 'bold' },
      3: { cellWidth: 34 },
      4: { cellWidth: 21, font: 'courier' },
      5: { cellWidth: 24 },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 20, halign: 'center' },
      8: { cellWidth: 20, halign: 'center' },
      9: { cellWidth: 32, fontStyle: 'bold' },
      10: { cellWidth: 'auto' },
    },
    didParseCell: (hookData) => {
      if (hookData.section !== 'body') return;
      const status = rowStatuses[hookData.row.index];
      if (status === 'expired') {
        hookData.cell.styles.fillColor = [254, 242, 242]; // soft red row
        if (hookData.column.index === 9) {
          hookData.cell.styles.textColor = [185, 28, 28];
          hookData.cell.styles.fillColor = [254, 226, 226];
        }
      } else if (status === 'expiring') {
        hookData.cell.styles.fillColor = [255, 251, 235]; // soft amber row
        if (hookData.column.index === 9) {
          hookData.cell.styles.textColor = [180, 83, 9];
          hookData.cell.styles.fillColor = [254, 243, 199];
        }
      } else if (status === 'valid' && hookData.column.index === 9) {
        hookData.cell.styles.textColor = [4, 120, 87];
        hookData.cell.styles.fillColor = [209, 250, 229];
      }
    },
    didDrawPage: (data) => {
      const pageNum = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `SiteFleet TUV Monitor  •  ${sheetName}`,
        10,
        pageHeight - 6
      );
      doc.text(
        `Page ${data.pageNumber} of ${pageNum}`,
        pageWidth - 10,
        pageHeight - 6,
        { align: 'right' }
      );
    },
  });

  // Update accurate total page numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFillColor(255, 255, 255);
    doc.rect(pageWidth - 36, pageHeight - 10, 28, 6, 'F');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - 10, pageHeight - 6, { align: 'right' });
  }

  const dateStamp = now.toISOString().slice(0, 10);
  const cleanName = sheetName.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 32);
  const filename = `${cleanName}_Report_${dateStamp}.pdf`;

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}
