import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { SAMPLE_CASES, formatCaseAsRawNotes } from '../data/sampleCases';

function safeSlug(text) {
  return String(text || 'report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

/**
 * Download a sample structural notes PDF formatted so the built-in
 * PDF parser (documentParser.js) can re-import it cleanly.
 */
export function downloadSampleInputPdf(sampleKey) {
  const sample = SAMPLE_CASES[sampleKey];
  if (!sample) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const text = formatCaseAsRawNotes(sample);
  const lines = text.split('\n');

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('IS 456:2000 Sample Structural Notes Input', 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Verdict Preset: ${sample.badge}`, 196, 14, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  let y = 34;

  for (const line of lines) {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }

    const isHeading =
      line === 'STRUCTURAL GENERAL NOTES & RCC SCHEDULE' ||
      /^\d+\.\s+[A-Z]/.test(line);

    if (isHeading) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(line, 14, y);
      y += 6.5;
    } else if (!line.trim()) {
      y += 3.5;
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const wrapped = doc.splitTextToSize(line, 182);
      doc.text(wrapped, 14, y);
      y += wrapped.length * 4.8;
    }
  }

  doc.save(sample.fileName || `sample_${sampleKey}.pdf`);
}

/**
 * Download a sample multi-sheet Excel (.xlsx) workbook whose sheet names
 * and column headers match documentParser.js directly.
 */
export function downloadSampleExcel(sampleKey) {
  const sample = SAMPLE_CASES[sampleKey];
  if (!sample) return;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Project metadata
  const projectRows = [
    ['Parameter', 'Value'],
    ['Project Name', sample.project.name],
    ['Location', sample.project.location],
    ['Exposure Class', sample.project.exposure],
    ['PCC Grade', sample.project.pccGrade],
    ['RCC Grade', sample.project.rccGrade],
    ['Steel Grade', sample.project.steelGrade],
    ['Column Bars Lapped', sample.project.barsLapped ? 'Yes' : 'No'],
  ];
  const wsProject = XLSX.utils.aoa_to_sheet(projectRows);
  wsProject['!cols'] = [{ wch: 24 }, { wch: 46 }];
  XLSX.utils.book_append_sheet(wb, wsProject, 'Project');

  // Sheet 2: Beams schedule
  const beamRows = sample.beams.map((b) => ({
    'Beam ID': b.id,
    'Width (mm)': b.width,
    'Depth (mm)': b.depth,
    'Clear Cover (mm)': b.clearCover,
    'Number of Bars': b.numBars,
    'Bar Dia (mm)': b.barDia,
    'Stirrup Dia (mm)': b.stirrupDia,
    'Stirrup Spacing (mm)': b.stirrupSpacing,
  }));
  const wsBeams = XLSX.utils.json_to_sheet(beamRows);
  wsBeams['!cols'] = [
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 15 },
    { wch: 13 },
    { wch: 16 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBeams, 'Beams');

  // Sheet 3: Columns schedule
  const columnRows = sample.columns.map((c) => ({
    'Column ID': c.id,
    'Width (mm)': c.width,
    'Depth (mm)': c.depth,
    'Clear Cover (mm)': c.clearCover,
    'Number of Bars': c.numBars,
    'Bar Dia (mm)': c.barDia,
    'Lateral Tie Dia (mm)': c.tieDia,
    'Lateral Tie Spacing (mm)': c.tieSpacing,
  }));
  const wsColumns = XLSX.utils.json_to_sheet(columnRows);
  wsColumns['!cols'] = [
    { wch: 11 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 15 },
    { wch: 13 },
    { wch: 19 },
    { wch: 23 },
  ];
  XLSX.utils.book_append_sheet(wb, wsColumns, 'Columns');

  const outName = (sample.fileName || `sample_${sampleKey}`).replace(/\.pdf$/i, '') + '.xlsx';
  XLSX.writeFile(wb, outName);
}

/**
 * Generate and download a deterministic IS 456:2000 compliance report PDF.
 * When violationsOnly is true, includes only non-PASS checks.
 */
export function downloadComplianceReportPdf(result, violationsOnly = false) {
  if (!result) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('IS 456:2000 Structural Compliance Verification Report', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    violationsOnly ? 'Filtered Export: Violations Only' : 'Full Deterministic Audit Export',
    14,
    18
  );
  const dateStr = result.checkedAt
    ? new Date(result.checkedAt).toLocaleString()
    : new Date().toLocaleString();
  doc.text(`Generated: ${dateStr}`, pageWidth - 14, 15, { align: 'right' });

  // Verdict badge bar
  const verdictColors = {
    ACCEPT: { fill: [236, 253, 245], border: [16, 185, 129], text: [6, 95, 70] },
    REVISE: { fill: [255, 251, 235], border: [245, 158, 11], text: [146, 64, 14] },
    REJECT: { fill: [254, 242, 242], border: [239, 68, 68], text: [153, 27, 27] },
  };
  const vc = verdictColors[result.verdict] || verdictColors.REVISE;

  doc.setFillColor(...vc.fill);
  doc.setDrawColor(...vc.border);
  doc.setLineWidth(0.5);
  doc.roundedRect(14, 29, pageWidth - 28, 18, 2, 2, 'FD');

  doc.setTextColor(...vc.text);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`VERDICT: ${result.verdict}`, 20, 37);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const reasonLines = doc.splitTextToSize(result.verdictReason || '', pageWidth - 90);
  doc.text(reasonLines[0] || '', 20, 43);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    `Total: ${result.stats.totalChecks}  |  Passed: ${result.stats.passed}  |  Critical: ${result.stats.criticalFailures}  |  Major: ${result.stats.majorFailures}`,
    pageWidth - 20,
    38,
    { align: 'right' }
  );

  // Project specifications row
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const specLine = [
    `Project: ${result.project.name}`,
    result.project.location ? `Location: ${result.project.location}` : null,
    `Exposure: ${result.project.exposure}`,
    `PCC: ${result.project.pccGrade}`,
    `RCC: ${result.project.rccGrade}`,
    `Steel: ${result.project.steelGrade}${result.project.barsLapped ? ' (Lapped)' : ''}`,
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(doc.splitTextToSize(specLine, pageWidth - 28), 14, 54);

  // Clause-wise table
  const rowsToShow = violationsOnly
    ? result.checks.filter((c) => c.status !== 'PASS')
    : result.checks;

  const tableBody = rowsToShow.map((c) => [
    c.status === 'PASS' ? 'PASS' : `${c.status}\n(${c.severity})`,
    `${c.rule}\n${c.formula}`,
    c.required,
    c.provided,
    c.clause,
    c.suggestedFix,
  ]);

  autoTable(doc, {
    startY: 60,
    head: [['Status', 'Element & Rule', 'Required', 'Provided', 'IS Clause', 'Suggested Fix']],
    body:
      tableBody.length > 0
        ? tableBody
        : [['PASS', 'Zero violations found across all checks.', '—', '—', 'IS 456:2000', 'No action required.']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2.6,
      valign: 'top',
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 74 },
      2: { cellWidth: 28 },
      3: { cellWidth: 30, fontStyle: 'bold' },
      4: { cellWidth: 42 },
      5: { cellWidth: 'auto' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 0) {
        const text = String(data.cell.raw || '');
        if (text.startsWith('FAIL')) {
          data.cell.styles.fillColor = [254, 226, 226];
          data.cell.styles.textColor = [153, 27, 27];
        } else if (text.startsWith('REVISE')) {
          data.cell.styles.fillColor = [254, 243, 199];
          data.cell.styles.textColor = [146, 64, 14];
        } else {
          data.cell.styles.fillColor = [209, 250, 229];
          data.cell.styles.textColor = [6, 95, 70];
        }
      }
    },
    didDrawPage() {
      // Footer disclaimer & page number
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Engineering Liability Disclaimer: Automated IS 456:2000 screening aid. Final structural design must be verified by a licensed Structural Engineer.',
        14,
        pageHeight - 6
      );
      doc.text(
        `Page ${doc.internal.getCurrentPageInfo().pageNumber} of ${pageCount}`,
        pageWidth - 14,
        pageHeight - 6,
        { align: 'right' }
      );
    },
  });

  // Combined Logic Gate summary on a follow-up section if space permits or new page
  if (result.elementGates && result.elementGates.length > 0) {
    const startY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 120;
    const needsNewPage = startY > pageHeight - 40;
    autoTable(doc, {
      startY: needsNewPage ? 16 : startY,
      head: [['Member', 'Dimensions', 'Grade', 'Cover', 'Long. Steel', 'Transverse', 'Overall', 'Assessment Note']],
      body: result.elementGates.map((g) => [
        `${g.type} ${g.id}`,
        g.dimensions,
        g.gradeGate,
        g.coverGate,
        g.longitudinalGate,
        g.transverseGate,
        g.overall,
        g.note,
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.3,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [51, 65, 85],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      didDrawPage() {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(
          'Engineering Liability Disclaimer: Automated IS 456:2000 screening aid. Final structural design must be verified by a licensed Structural Engineer.',
          14,
          pageHeight - 6
        );
        doc.text(
          `Page ${doc.internal.getCurrentPageInfo().pageNumber} of ${pageCount}`,
          pageWidth - 14,
          pageHeight - 6,
          { align: 'right' }
        );
      },
    });
  }

  const suffix = violationsOnly ? '_violations' : '_full';
  const fileName = `IS456_${safeSlug(result.project.name)}_${result.verdict}${suffix}.pdf`;
  doc.save(fileName);
}
