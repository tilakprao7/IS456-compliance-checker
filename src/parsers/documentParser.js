import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import * as XLSX from 'xlsx';
import {
  normalizeExposure,
  parseConcreteGrade,
  parseSteelGrade,
} from '../engine/is456Engine';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Reconstruct readable lines from PDF.js text content using Y-coordinate clustering
 * so tables and schedules retain row integrity.
 */
function textItemsToLines(items) {
  const rows = [];
  const tolerance = 3.5;

  items.forEach((item) => {
    const str = (item.str || '').trim();
    if (!str) return;
    const x = item.transform ? item.transform[4] : 0;
    const y = item.transform ? item.transform[5] : 0;

    let row = rows.find((r) => Math.abs(r.y - y) <= tolerance);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ x, str });
  });

  // Sort top-to-bottom (PDF y goes bottom-to-top)
  rows.sort((a, b) => b.y - a.y);

  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    return row.items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
  });
}

/**
 * Extract raw text lines from a PDF File/ArrayBuffer.
 */
export async function extractTextFromPdf(file) {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pageTexts = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const lines = textItemsToLines(content.items);
    if (pdf.numPages > 1) {
      pageTexts.push(`--- Page ${pageNum} ---`);
    }
    pageTexts.push(...lines);
  }

  return pageTexts.join('\n');
}

function numFromToken(token) {
  if (token === null || token === undefined || token === '') return '';
  const m = String(token).match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : '';
}

function parseBeamRowParts(parts) {
  // Expected: ID | Width | Depth | ClearCover | NumBars | BarDia | StirrupDia | StirrupSpacing
  if (parts.length < 2) return null;
  const id = String(parts[0] || '').trim();
  if (!id || /^(beam\s*id|id|mark|member)$/i.test(id)) return null;

  return {
    id,
    width: numFromToken(parts[1]),
    depth: numFromToken(parts[2]),
    clearCover: numFromToken(parts[3]),
    numBars: numFromToken(parts[4]),
    barDia: numFromToken(parts[5]),
    stirrupDia: numFromToken(parts[6]),
    stirrupSpacing: numFromToken(parts[7]),
  };
}

function parseColumnRowParts(parts) {
  // Expected: ID | Width | Depth | ClearCover | NumBars | BarDia | TieDia | TieSpacing
  if (parts.length < 2) return null;
  const id = String(parts[0] || '').trim();
  if (!id || /^(column\s*id|col\s*id|id|mark|member)$/i.test(id)) return null;

  return {
    id,
    width: numFromToken(parts[1]),
    depth: numFromToken(parts[2]),
    clearCover: numFromToken(parts[3]),
    numBars: numFromToken(parts[4]),
    barDia: numFromToken(parts[5]),
    tieDia: numFromToken(parts[6]),
    tieSpacing: numFromToken(parts[7]),
  };
}

/**
 * Parse natural-language single-line beam/column notation such as:
 * "B1: 230x450, cover 35, 4-T16, 8@150"
 */
function parseInlineMemberLine(line, type) {
  const idMatch = line.match(/^([BC]\s*\d+[A-Z0-9-]*)\b/i);
  if (!idMatch) return null;
  const id = idMatch[1].replace(/\s+/g, '');

  const sizeMatch = line.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/i);
  const coverMatch = line.match(/cover\s*[:=]?\s*(\d{2,3})/i);
  const barsMatch = line.match(/(\d{1,2})\s*[-#]?\s*(?:nos\.?\s*)?(?:T|Y|Ø|Φ|dia|bar)?\s*(\d{1,2})(?:\s*mm)?/i);
  const tieMatch = line.match(/(?:stirrups?|ties?|links?|Ø|Φ|T|Y)?\s*(\d{1,2})\s*(?:mm)?\s*@\s*(\d{2,3})/i);

  if (!sizeMatch && !barsMatch && !tieMatch) return null;

  if (type === 'beam') {
    return {
      id,
      width: sizeMatch ? Number(sizeMatch[1]) : '',
      depth: sizeMatch ? Number(sizeMatch[2]) : '',
      clearCover: coverMatch ? Number(coverMatch[1]) : '',
      numBars: barsMatch ? Number(barsMatch[1]) : '',
      barDia: barsMatch ? Number(barsMatch[2]) : '',
      stirrupDia: tieMatch ? Number(tieMatch[1]) : '',
      stirrupSpacing: tieMatch ? Number(tieMatch[2]) : '',
    };
  }
  return {
    id,
    width: sizeMatch ? Number(sizeMatch[1]) : '',
    depth: sizeMatch ? Number(sizeMatch[2]) : '',
    clearCover: coverMatch ? Number(coverMatch[1]) : '',
    numBars: barsMatch ? Number(barsMatch[1]) : '',
    barDia: barsMatch ? Number(barsMatch[2]) : '',
    tieDia: tieMatch ? Number(tieMatch[1]) : '',
    tieSpacing: tieMatch ? Number(tieMatch[2]) : '',
  };
}

/**
 * Deterministic structural-notes text parser for PDF & plain text sources.
 * Flags uncertain or inferred fields so Human-in-the-Loop highlights them.
 */
export function parseStructuralText(rawText, sourceName = 'uploaded_document.pdf') {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const project = {
    name: '',
    location: '',
    exposure: '',
    pccGrade: '',
    rccGrade: '',
    steelGrade: '',
    barsLapped: false,
  };
  const uncertainFields = [];
  const beams = [];
  const columns = [];

  let section = 'general';

  for (const line of lines) {
    const lower = line.toLowerCase();

    // Detect section headers
    if (lower.includes('beam schedule') || lower.includes('rcc beams') || lower.includes('beam details')) {
      section = 'beam';
      continue;
    }
    if (lower.includes('column schedule') || lower.includes('rcc columns') || lower.includes('column details')) {
      section = 'column';
      continue;
    }
    if (lower.includes('material') || lower.includes('project info') || lower.includes('general notes')) {
      section = 'general';
      continue;
    }

    // Project metadata
    if (!project.name && /project\s*(?:name)?\s*[:=-]/i.test(line)) {
      project.name = line.replace(/^.*?project\s*(?:name)?\s*[:=-]\s*/i, '').trim();
    }
    if (!project.location && /location\s*[:=-]/i.test(line)) {
      project.location = line.replace(/^.*?location\s*[:=-]\s*/i, '').trim();
    }
    if (/exposure\s*(?:classification|class|condition)?\s*[:=-]?/i.test(line)) {
      const ex = normalizeExposure(line);
      if (ex) project.exposure = ex;
    } else if (!project.exposure && /\b(very severe|extreme|severe|moderate|mild)\b/i.test(line) && !/beam|column/i.test(line)) {
      const ex = normalizeExposure(line);
      if (ex) {
        project.exposure = ex;
        uncertainFields.push('project.exposure');
      }
    }

    if (/pcc\s*(?:concrete\s*)?grade\s*[:=-]?/i.test(line) || /plain concrete.*M\s*\d{2}/i.test(line)) {
      const g = parseConcreteGrade(line);
      if (g) project.pccGrade = `M${g}`;
    }
    if (/rcc\s*(?:concrete\s*)?grade\s*[:=-]?/i.test(line) || /reinforced concrete.*M\s*\d{2}/i.test(line)) {
      const g = parseConcreteGrade(line);
      if (g) project.rccGrade = `M${g}`;
    }
    if (/steel\s*(?:grade)?\s*[:=-]?/i.test(line) || /\bFe\s*(?:250|415|500|550)D?\b/i.test(line)) {
      const s = parseSteelGrade(line);
      if (s) {
        const suffixD = /Fe\s*\d{3}D/i.test(line) ? 'D' : '';
        project.steelGrade = `Fe ${s}${suffixD}`;
      }
    }
    if (/lapped\s*(?:at\s*section)?\s*[:=-]\s*(yes|true)/i.test(line)) {
      project.barsLapped = true;
    }

    // Parse pipe-separated or multi-space tabular beam/column rows
    const isHeaderRow = /width\s*\(mm\)|clear\s*cover|stirrup\s*dia|tie\s*dia/i.test(line);
    if (isHeaderRow) continue;

    if (section === 'beam' || (section === 'general' && /^B\d+[A-Z0-9-]*\s*[|,:\s]/i.test(line))) {
      if (line.includes('|')) {
        const parts = line.split('|').map((p) => p.trim());
        const parsed = parseBeamRowParts(parts);
        if (parsed) {
          beams.push(parsed);
          continue;
        }
      }
      const spaceParts = line.split(/\s+/);
      if (/^B\d+/i.test(spaceParts[0]) && spaceParts.length >= 6) {
        const numericTokens = spaceParts.slice(1).filter((t) => /^\d+(?:\.\d+)?$/.test(t));
        if (numericTokens.length >= 5) {
          const parsed = parseBeamRowParts([spaceParts[0], ...numericTokens]);
          if (parsed) {
            beams.push(parsed);
            if (numericTokens.length < 7) {
              uncertainFields.push(`beams.${beams.length - 1}.stirrupSpacing`);
            }
            continue;
          }
        }
      }
      const inline = parseInlineMemberLine(line, 'beam');
      if (inline) {
        beams.push(inline);
        uncertainFields.push(`beams.${beams.length - 1}.clearCover`);
        continue;
      }
    }

    if (section === 'column' || (section === 'general' && /^C\d+[A-Z0-9-]*\s*[|,:\s]/i.test(line))) {
      if (line.includes('|')) {
        const parts = line.split('|').map((p) => p.trim());
        const parsed = parseColumnRowParts(parts);
        if (parsed) {
          columns.push(parsed);
          continue;
        }
      }
      const spaceParts = line.split(/\s+/);
      if (/^C\d+/i.test(spaceParts[0]) && spaceParts.length >= 6) {
        const numericTokens = spaceParts.slice(1).filter((t) => /^\d+(?:\.\d+)?$/.test(t));
        if (numericTokens.length >= 5) {
          const parsed = parseColumnRowParts([spaceParts[0], ...numericTokens]);
          if (parsed) {
            columns.push(parsed);
            if (numericTokens.length < 7) {
              uncertainFields.push(`columns.${columns.length - 1}.tieSpacing`);
            }
            continue;
          }
        }
      }
      const inline = parseInlineMemberLine(line, 'column');
      if (inline) {
        columns.push(inline);
        uncertainFields.push(`columns.${columns.length - 1}.clearCover`);
        continue;
      }
    }
  }

  // Fallback: single "Concrete Grade: M25" without separate PCC/RCC label
  if (!project.rccGrade) {
    const genericGrade = rawText.match(/(?<!pcc\s)(?:concrete\s*grade|grade\s*of\s*concrete)\s*[:=-]\s*(M\s*\d{2})/i);
    if (genericGrade) {
      const g = parseConcreteGrade(genericGrade[1]);
      if (g) {
        project.rccGrade = `M${g}`;
        uncertainFields.push('project.rccGrade');
      }
    }
  }

  if (!project.name) {
    project.name = sourceName.replace(/\.(pdf|xlsx|xls|csv)$/i, '');
  }

  // Remove duplicate uncertain fields pointing to already-missing values
  const dedupedUncertain = [...new Set(uncertainFields)];

  return {
    sourceType: 'pdf',
    sourceName,
    rawText,
    rawRows: null,
    project,
    beams,
    columns,
    uncertainFields: dedupedUncertain,
  };
}

/**
 * Helper to match flexible spreadsheet column headers.
 */
function findColValue(rowObj, aliases) {
  const keys = Object.keys(rowObj);
  for (const alias of aliases) {
    const found = keys.find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(alias));
    if (found && rowObj[found] !== undefined && rowObj[found] !== '') {
      return rowObj[found];
    }
  }
  return '';
}

/**
 * Extract structured data from Excel (.xlsx / .xls) or CSV files via SheetJS.
 */
export async function parseSpreadsheetFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const project = {
    name: file.name.replace(/\.(xlsx|xls|csv)$/i, ''),
    location: '',
    exposure: '',
    pccGrade: '',
    rccGrade: '',
    steelGrade: '',
    barsLapped: false,
  };
  const beams = [];
  const columns = [];
  const uncertainFields = [];
  const rawRows = [];
  const rawTextParts = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    const aoaRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    const lowerSheet = sheetName.toLowerCase();

    rawTextParts.push(`=== Sheet: ${sheetName} ===`);
    aoaRows.forEach((r) => {
      if (r.some((cell) => String(cell).trim() !== '')) {
        rawTextParts.push(r.join(' | '));
        rawRows.push({ sheet: sheetName, cells: r.map((c) => String(c ?? '')) });
      }
    });

    // Dedicated Project sheet
    if (lowerSheet.includes('project') || lowerSheet.includes('info') || lowerSheet.includes('general')) {
      aoaRows.forEach((r) => {
        const key = String(r[0] || '').toLowerCase();
        const val = String(r[1] || '').trim();
        if (!val) return;
        if (key.includes('project') || key.includes('name')) project.name = val;
        if (key.includes('location') || key.includes('city')) project.location = val;
        if (key.includes('exposure')) {
          const ex = normalizeExposure(val);
          if (ex) project.exposure = ex;
        }
        if (key.includes('pcc')) {
          const g = parseConcreteGrade(val);
          if (g) project.pccGrade = `M${g}`;
        }
        if (key.includes('rcc') || (key.includes('concrete') && !key.includes('pcc'))) {
          const g = parseConcreteGrade(val);
          if (g) project.rccGrade = `M${g}`;
        }
        if (key.includes('steel')) {
          const s = parseSteelGrade(val);
          if (s) project.steelGrade = `Fe ${s}${/d/i.test(val) ? 'D' : ''}`;
        }
        if (key.includes('lap')) {
          project.barsLapped = /^(yes|true|1)$/i.test(val);
        }
      });
      continue;
    }

    // Dedicated Beams sheet
    if (lowerSheet.includes('beam')) {
      jsonRows.forEach((row) => {
        const id = findColValue(row, ['beamid', 'id', 'mark', 'member']);
        if (!id) return;
        beams.push({
          id: String(id).trim(),
          width: numFromToken(findColValue(row, ['width', 'bmm', 'b'])),
          depth: numFromToken(findColValue(row, ['depth', 'dmm', 'totaldepth', 'overalldepth'])),
          clearCover: numFromToken(findColValue(row, ['clearcover', 'nominalcover', 'cover'])),
          numBars: numFromToken(findColValue(row, ['numberofbars', 'numbars', 'barcount', 'bars', 'qty', 'nos'])),
          barDia: numFromToken(findColValue(row, ['longitudinalbardia', 'bardiameter', 'bardia', 'maindia', 'dia'])),
          stirrupDia: numFromToken(findColValue(row, ['stirrupdia', 'stirrupbardia', 'linkdia'])),
          stirrupSpacing: numFromToken(findColValue(row, ['stirrupspacing', 'spacing', 'pitch'])),
        });
      });
      continue;
    }

    // Dedicated Columns sheet
    if (lowerSheet.includes('col')) {
      jsonRows.forEach((row) => {
        const id = findColValue(row, ['columnid', 'colid', 'id', 'mark', 'member']);
        if (!id) return;
        columns.push({
          id: String(id).trim(),
          width: numFromToken(findColValue(row, ['width', 'bmm', 'b'])),
          depth: numFromToken(findColValue(row, ['depth', 'dmm', 'totaldepth', 'overalldepth'])),
          clearCover: numFromToken(findColValue(row, ['clearcover', 'nominalcover', 'cover'])),
          numBars: numFromToken(findColValue(row, ['numberofbars', 'numbars', 'barcount', 'bars', 'qty', 'nos'])),
          barDia: numFromToken(findColValue(row, ['longitudinalbardia', 'bardiameter', 'bardia', 'maindia', 'dia'])),
          tieDia: numFromToken(findColValue(row, ['lateraltiedia', 'tiediameter', 'tiedia', 'linkdia'])),
          tieSpacing: numFromToken(findColValue(row, ['lateraltiespacing', 'tiespacing', 'spacing', 'pitch'])),
        });
      });
      continue;
    }

    // Fallback: single-sheet CSV / generic Excel -> parse text lines
    const sheetText = rawTextParts.join('\n');
    const parsedFromText = parseStructuralText(sheetText, file.name);
    if (!project.exposure && parsedFromText.project.exposure) project.exposure = parsedFromText.project.exposure;
    if (!project.pccGrade && parsedFromText.project.pccGrade) project.pccGrade = parsedFromText.project.pccGrade;
    if (!project.rccGrade && parsedFromText.project.rccGrade) project.rccGrade = parsedFromText.project.rccGrade;
    if (!project.steelGrade && parsedFromText.project.steelGrade) project.steelGrade = parsedFromText.project.steelGrade;
    if (beams.length === 0 && parsedFromText.beams.length > 0) beams.push(...parsedFromText.beams);
    if (columns.length === 0 && parsedFromText.columns.length > 0) columns.push(...parsedFromText.columns);
    uncertainFields.push(...parsedFromText.uncertainFields);
  }

  return {
    sourceType: file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'excel',
    sourceName: file.name,
    rawText: rawTextParts.join('\n'),
    rawRows,
    project,
    beams,
    columns,
    uncertainFields: [...new Set(uncertainFields)],
  };
}

/**
 * Unified upload handler supporting PDF, XLSX, XLS, and CSV files.
 */
export async function parseUploadedFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) {
    const rawText = await extractTextFromPdf(file);
    return parseStructuralText(rawText, file.name);
  }
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
    return parseSpreadsheetFile(file);
  }
  throw new Error('Unsupported file format. Please upload a PDF (.pdf), Excel (.xlsx, .xls), or CSV (.csv) file.');
}
