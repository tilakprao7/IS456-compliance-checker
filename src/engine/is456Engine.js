/**
 * Deterministic IS 456:2000 Structural Compliance Rule Engine
 *
 * Covers:
 *  - Table 5 (Cl. 6.1.2, 8.2.4.1): Minimum concrete grades for PCC and RCC by exposure
 *  - Table 16 & Cl. 26.4.2 / 26.4.2.1: Nominal cover vs exposure & bar size link
 *  - Cl. 26.5.1: RCC Beams (effective depth, min/max tension steel, max stirrup spacing)
 *  - Cl. 26.5.3: RCC Columns (steel %, min bars, min bar dia, lateral tie dia & spacing)
 *  - Combined Logic Gate: Holistic longitudinal + transverse + cover + grade evaluation
 *  - Final Verdict: REJECT (any CRITICAL), REVISE (no CRITICAL, >=1 MAJOR), ACCEPT (all pass)
 */

export const EXPOSURE_LEVELS = [
  'Mild',
  'Moderate',
  'Severe',
  'Very Severe',
  'Extreme',
];

/**
 * IS 456:2000 Table 5 — Minimum Grade of Plain Concrete (PCC)
 * Note: For Mild exposure, Table 5 specifies "—" (no strict durability minimum);
 * M10 is used as baseline engineering guidance (advisory) unless overridden.
 */
export const PCC_MIN_GRADE = {
  Mild: { min: 10, strict: false, label: 'No strict min (M10+ advised)' },
  Moderate: { min: 15, strict: true, label: '≥ M15' },
  Severe: { min: 20, strict: true, label: '≥ M20' },
  'Very Severe': { min: 20, strict: true, label: '≥ M20' },
  Extreme: { min: 25, strict: true, label: '≥ M25' },
};

/**
 * IS 456:2000 Table 5 — Minimum Grade of Reinforced Concrete (RCC)
 */
export const RCC_MIN_GRADE = {
  Mild: 20,
  Moderate: 25,
  Severe: 30,
  'Very Severe': 35,
  Extreme: 40,
};

/**
 * IS 456:2000 Table 16 — Minimum Nominal Cover for Durability (mm)
 */
export const EXPOSURE_MIN_COVER = {
  Mild: 20,
  Moderate: 30,
  Severe: 45,
  'Very Severe': 50,
  Extreme: 75,
};

export const CONCRETE_GRADES = ['M10', 'M15', 'M20', 'M25', 'M30', 'M35', 'M40', 'M45', 'M50', 'M55', 'M60'];
export const STEEL_GRADES = ['Fe 250', 'Fe 415', 'Fe 500', 'Fe 500D', 'Fe 550', 'Fe 550D'];
export const STANDARD_BAR_DIAS = [6, 8, 10, 12, 16, 20, 25, 28, 32, 36];

/** Parse "M25", "m 30", 25 -> 25 (or null) */
export function parseConcreteGrade(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const s = String(raw).trim().toUpperCase();
  const match = s.match(/M\s*(\d{1,2})/i) || s.match(/^(\d{1,2})$/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 5 && num <= 100 ? num : null;
}

/** Parse "Fe 500", "Fe415D", "500" -> 500 (or null) */
export function parseSteelGrade(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const s = String(raw).trim().toUpperCase();
  const match = s.match(/FE\s*(\d{3})/i) || s.match(/^(\d{3})$/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 200 && num <= 700 ? num : null;
}

/** Format numeric value cleanly with tabular rounding */
export function fmt(val, digits = 1) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  const n = Number(val);
  return Number.isInteger(n) ? String(n) : n.toFixed(digits);
}

/** Safe positive number coercion */
function toPosNum(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Cross-sectional area of a single circular reinforcing bar (mm²) */
export function barAreaMm2(diaMm) {
  return (Math.PI * diaMm * diaMm) / 4;
}

/**
 * Normalize exposure string to canonical IS 456 Table 3 value.
 */
export function normalizeExposure(raw) {
  if (!raw) return null;
  const s = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');
  if (s.includes('very severe') || s.includes('very_severe')) return 'Very Severe';
  if (s.includes('extreme')) return 'Extreme';
  if (s.includes('severe')) return 'Severe';
  if (s.includes('moderate')) return 'Moderate';
  if (s.includes('mild')) return 'Mild';
  return null;
}

/**
 * Returns missing / uncertain field warnings for Human-in-the-Loop review.
 * Key format:
 *  - "project.exposure"
 *  - "project.pccGrade"
 *  - "project.rccGrade"
 *  - "project.steelGrade"
 *  - "beams.<index>.<field>"
 *  - "columns.<index>.<field>"
 */
export function validateInputs(data) {
  const issues = {};
  const project = data?.project || {};
  const beams = data?.beams || [];
  const columns = data?.columns || [];
  const uncertainSet = new Set(data?.uncertainFields || []);

  const mark = (key, msg, level = 'missing') => {
    issues[key] = { message: msg, level };
  };

  if (!normalizeExposure(project.exposure)) {
    mark('project.exposure', 'Exposure class required (Mild to Extreme)');
  } else if (uncertainSet.has('project.exposure')) {
    mark('project.exposure', 'Verify extracted exposure classification', 'uncertain');
  }

  if (parseConcreteGrade(project.pccGrade) === null) {
    mark('project.pccGrade', 'PCC grade missing or unparsed (e.g., M15)');
  } else if (uncertainSet.has('project.pccGrade')) {
    mark('project.pccGrade', 'Verify extracted PCC concrete grade', 'uncertain');
  }

  if (parseConcreteGrade(project.rccGrade) === null) {
    mark('project.rccGrade', 'RCC grade missing or unparsed (e.g., M25)');
  } else if (uncertainSet.has('project.rccGrade')) {
    mark('project.rccGrade', 'Verify extracted RCC concrete grade', 'uncertain');
  }

  if (parseSteelGrade(project.steelGrade) === null) {
    mark('project.steelGrade', 'Steel grade missing or unparsed (e.g., Fe 500)');
  } else if (uncertainSet.has('project.steelGrade')) {
    mark('project.steelGrade', 'Verify extracted steel yield strength', 'uncertain');
  }

  const beamFields = [
    ['id', 'Beam ID required'],
    ['width', 'Width (mm) required'],
    ['depth', 'Depth (mm) required'],
    ['clearCover', 'Clear cover (mm) required'],
    ['numBars', 'No. of bars required'],
    ['barDia', 'Bar dia (mm) required'],
    ['stirrupDia', 'Stirrup dia (mm) required'],
    ['stirrupSpacing', 'Stirrup spacing (mm) required'],
  ];

  beams.forEach((beam, idx) => {
    beamFields.forEach(([field, msg]) => {
      const key = `beams.${idx}.${field}`;
      if (field === 'id') {
        if (!beam.id || !String(beam.id).trim()) mark(key, msg);
      } else if (toPosNum(beam[field]) === null) {
        mark(key, msg);
      } else if (uncertainSet.has(key)) {
        mark(key, `Verify parsed ${field}`, 'uncertain');
      }
    });
  });

  const colFields = [
    ['id', 'Column ID required'],
    ['width', 'Width (mm) required'],
    ['depth', 'Depth (mm) required'],
    ['clearCover', 'Clear cover (mm) required'],
    ['numBars', 'No. of bars required'],
    ['barDia', 'Bar dia (mm) required'],
    ['tieDia', 'Tie dia (mm) required'],
    ['tieSpacing', 'Tie spacing (mm) required'],
  ];

  columns.forEach((col, idx) => {
    colFields.forEach(([field, msg]) => {
      const key = `columns.${idx}.${field}`;
      if (field === 'id') {
        if (!col.id || !String(col.id).trim()) mark(key, msg);
      } else if (toPosNum(col[field]) === null) {
        mark(key, msg);
      } else if (uncertainSet.has(key)) {
        mark(key, `Verify parsed ${field}`, 'uncertain');
      }
    });
  });

  const missingCount = Object.values(issues).filter((i) => i.level === 'missing').length;
  const uncertainCount = Object.values(issues).filter((i) => i.level === 'uncertain').length;

  return {
    issues,
    missingCount,
    uncertainCount,
    hasMissing: missingCount > 0,
    isReady: missingCount === 0 && (beams.length > 0 || columns.length > 0 || Boolean(project.rccGrade)),
  };
}

/**
 * Execute full deterministic IS 456:2000 compliance check.
 */
export function runComplianceCheck(data) {
  const project = data?.project || {};
  const beams = data?.beams || [];
  const columns = data?.columns || [];

  const exposure = normalizeExposure(project.exposure) || 'Moderate';
  const pccGradeNum = parseConcreteGrade(project.pccGrade);
  const rccGradeNum = parseConcreteGrade(project.rccGrade);
  const fy = parseSteelGrade(project.steelGrade);
  const barsLapped = Boolean(project.barsLapped);

  const exposureMinCover = EXPOSURE_MIN_COVER[exposure];
  const pccRule = PCC_MIN_GRADE[exposure];
  const rccMin = RCC_MIN_GRADE[exposure];

  const checks = [];
  const elementGates = [];
  let seq = 1;

  const pushCheck = (entry) => {
    checks.push({
      id: `CHK-${String(seq++).padStart(3, '0')}`,
      ...entry,
    });
  };

  // =========================================================================
  // A. CONCRETE GRADE COMPLIANCE (Table 5, Cl. 6.1.2, Cl. 8.2.4.1)
  // =========================================================================
  let pccPass = true;
  if (pccGradeNum === null) {
    pccPass = false;
    pushCheck({
      elementId: 'PROJECT',
      elementType: 'Project',
      category: 'Grade',
      rule: 'PCC Minimum Grade',
      status: 'FAIL',
      severity: 'CRITICAL',
      required: pccRule.label,
      provided: 'Missing',
      clause: 'IS 456:2000 Table 5, Cl. 6.1.2 & 8.2.4.1',
      formula: `Exposure: ${exposure} → Min PCC Grade ${pccRule.label}`,
      suggestedFix: `Specify PCC concrete grade of at least M${pccRule.min} for ${exposure} exposure.`,
    });
  } else {
    const ok = pccGradeNum >= pccRule.min;
    pccPass = ok;
    pushCheck({
      elementId: 'PROJECT',
      elementType: 'Project',
      category: 'Grade',
      rule: 'PCC Minimum Grade',
      status: ok ? 'PASS' : 'FAIL',
      severity: ok ? 'PASS' : pccRule.strict ? 'CRITICAL' : 'MAJOR',
      required: pccRule.label,
      provided: `M${pccGradeNum}`,
      clause: 'IS 456:2000 Table 5, Cl. 6.1.2 & 8.2.4.1',
      formula: `Exposure: ${exposure} → Required ${pccRule.label} vs Provided M${pccGradeNum}`,
      suggestedFix: ok
        ? 'No action required.'
        : `Upgrade PCC grade from M${pccGradeNum} to minimum M${pccRule.min} for ${exposure} exposure.`,
    });
  }

  let rccPass = true;
  if (rccGradeNum === null) {
    rccPass = false;
    pushCheck({
      elementId: 'PROJECT',
      elementType: 'Project',
      category: 'Grade',
      rule: 'RCC Minimum Grade',
      status: 'FAIL',
      severity: 'CRITICAL',
      required: `≥ M${rccMin}`,
      provided: 'Missing',
      clause: 'IS 456:2000 Table 5, Cl. 6.1.2 & 8.2.4.1',
      formula: `Exposure: ${exposure} → Min RCC Grade M${rccMin}`,
      suggestedFix: `Specify RCC concrete grade of at least M${rccMin} for ${exposure} exposure.`,
    });
  } else {
    const ok = rccGradeNum >= rccMin;
    rccPass = ok;
    pushCheck({
      elementId: 'PROJECT',
      elementType: 'Project',
      category: 'Grade',
      rule: 'RCC Minimum Grade',
      status: ok ? 'PASS' : 'FAIL',
      severity: ok ? 'PASS' : 'CRITICAL',
      required: `≥ M${rccMin}`,
      provided: `M${rccGradeNum}`,
      clause: 'IS 456:2000 Table 5, Cl. 6.1.2 & 8.2.4.1',
      formula: `Exposure: ${exposure} → Required ≥ M${rccMin} vs Provided M${rccGradeNum}`,
      suggestedFix: ok
        ? 'No action required.'
        : `Upgrade RCC grade from M${rccGradeNum} to at least M${rccMin} for ${exposure} exposure.`,
    });
  }

  const projectGradeGate = rccPass && pccPass ? 'PASS' : 'FAIL';

  // =========================================================================
  // B & C. RCC BEAM CHECKS (Table 16, Cl. 26.4.2, Cl. 26.5.1)
  // =========================================================================
  beams.forEach((beam, idx) => {
    const id = (beam.id && String(beam.id).trim()) || `B${idx + 1}`;
    const b = toPosNum(beam.width);
    const D = toPosNum(beam.depth);
    const cover = toPosNum(beam.clearCover);
    const nBars = toPosNum(beam.numBars);
    const barDia = toPosNum(beam.barDia);
    const stirrupDia = toPosNum(beam.stirrupDia);
    const stirrupSpacing = toPosNum(beam.stirrupSpacing);

    const beamChecksStart = checks.length;
    let coverGate = 'PASS';
    let longGate = 'PASS';
    let transGate = 'PASS';
    let beamMetrics = null;

    if (!b || !D || !cover || !nBars || !barDia || !stirrupDia || !stirrupSpacing || !fy) {
      longGate = 'FAIL';
      transGate = 'FAIL';
      coverGate = 'FAIL';
      pushCheck({
        elementId: id,
        elementType: 'Beam',
        category: 'Data',
        rule: `${id} — Input Completeness`,
        status: 'FAIL',
        severity: 'CRITICAL',
        required: 'All beam dimensions & steel inputs',
        provided: 'Incomplete',
        clause: 'IS 456:2000 Cl. 26.5.1',
        formula: 'All numeric beam inputs must be > 0 before calculation.',
        suggestedFix: `Complete all missing or invalid parameters for beam ${id} in the Review step.`,
      });
    } else {
      // B1. Nominal Cover & Bar Size Link (Table 16 & Cl. 26.4.2)
      const reqCover = Math.max(exposureMinCover, barDia);
      const coverOk = cover >= reqCover;
      if (!coverOk) coverGate = 'REVISE';
      const coverGoverns = exposureMinCover >= barDia ? `${exposure} exposure (Table 16)` : `bar dia Ø${barDia} mm (Cl. 26.4.2)`;
      pushCheck({
        elementId: id,
        elementType: 'Beam',
        category: 'Cover',
        rule: `${id} — Nominal Cover & Bar Link`,
        status: coverOk ? 'PASS' : 'REVISE',
        severity: coverOk ? 'PASS' : 'MAJOR',
        required: `≥ ${fmt(reqCover, 0)} mm`,
        provided: `${fmt(cover, 0)} mm`,
        clause: 'IS 456:2000 Table 16 & Cl. 26.4.2',
        formula: `max(Exposure ${exposureMinCover} mm, Bar Ø${barDia} mm) = ${reqCover} mm (governed by ${coverGoverns})`,
        suggestedFix: coverOk
          ? 'No action required.'
          : `Increase nominal clear cover for beam ${id} from ${cover} mm to at least ${reqCover} mm.`,
      });

      // C1. Effective depth
      const d = D - cover - stirrupDia - barDia / 2;
      if (d <= 0) {
        longGate = 'FAIL';
        transGate = 'FAIL';
        pushCheck({
          elementId: id,
          elementType: 'Beam',
          category: 'Geometry',
          rule: `${id} — Effective Depth`,
          status: 'FAIL',
          severity: 'CRITICAL',
          required: 'd > 0 mm',
          provided: `${fmt(d)} mm`,
          clause: 'IS 456:2000 Cl. 26.5.1',
          formula: `d = D - c - Øs - Øb/2 = ${D} - ${cover} - ${stirrupDia} - ${barDia}/2 = ${fmt(d)} mm`,
          suggestedFix: `Increase total depth D (${D} mm) or reduce cover/bar sizes so effective depth is positive.`,
        });
      } else {
        const singleBarArea = barAreaMm2(barDia);
        const AstProv = nBars * singleBarArea;
        const AstMin = (0.85 * b * d) / fy;
        const AstMax = 0.04 * b * D;

        // C2. Minimum Tension Steel (Cl. 26.5.1.1(a))
        const minSteelOk = AstProv >= AstMin;
        if (!minSteelOk) longGate = 'FAIL';
        const minBarsNeeded = Math.ceil(AstMin / singleBarArea);
        pushCheck({
          elementId: id,
          elementType: 'Beam',
          category: 'Longitudinal',
          rule: `${id} — Minimum Tension Steel`,
          status: minSteelOk ? 'PASS' : 'FAIL',
          severity: minSteelOk ? 'PASS' : 'CRITICAL',
          required: `≥ ${fmt(AstMin)} mm²`,
          provided: `${fmt(AstProv)} mm² (${nBars}-Ø${barDia})`,
          clause: 'IS 456:2000 Cl. 26.5.1.1(a)',
          formula: `d = ${fmt(d)} mm; As,min = (0.85 × ${b} × ${fmt(d)}) / ${fy} = ${fmt(AstMin)} mm²`,
          suggestedFix: minSteelOk
            ? 'No action required.'
            : `Increase tension bars from ${nBars} to at least ${minBarsNeeded} nos. of Ø${barDia} mm (${fmt(minBarsNeeded * singleBarArea)} mm²).`,
        });

        // C3. Maximum Tension Steel (Cl. 26.5.1.1(b))
        const maxSteelOk = AstProv <= AstMax;
        if (!maxSteelOk) longGate = 'FAIL';
        const maxBarsAllowed = Math.floor(AstMax / singleBarArea);
        pushCheck({
          elementId: id,
          elementType: 'Beam',
          category: 'Longitudinal',
          rule: `${id} — Maximum Tension Steel (4%)`,
          status: maxSteelOk ? 'PASS' : 'FAIL',
          severity: maxSteelOk ? 'PASS' : 'CRITICAL',
          required: `≤ ${fmt(AstMax)} mm² (4.00%)`,
          provided: `${fmt(AstProv)} mm² (${fmt((AstProv / (b * D)) * 100, 2)}%)`,
          clause: 'IS 456:2000 Cl. 26.5.1.1(b)',
          formula: `As,max = 0.04 × b × D = 0.04 × ${b} × ${D} = ${fmt(AstMax)} mm²`,
          suggestedFix: maxSteelOk
            ? 'No action required.'
            : `Reduce tension bars to ≤ ${maxBarsAllowed} nos. of Ø${barDia} mm, or enlarge beam cross-section (${b}×${D} mm).`,
        });

        // C4. Maximum Stirrup Spacing (Cl. 26.5.1.5)
        const sMax = Math.min(0.75 * d, 300);
        const stirrupOk = stirrupSpacing <= sMax;
        if (!stirrupOk) transGate = 'REVISE';
        const recommendedSpacing = Math.max(75, Math.floor(sMax / 25) * 25);
        pushCheck({
          elementId: id,
          elementType: 'Beam',
          category: 'Transverse',
          rule: `${id} — Maximum Stirrup Spacing`,
          status: stirrupOk ? 'PASS' : 'REVISE',
          severity: stirrupOk ? 'PASS' : 'MAJOR',
          required: `≤ ${fmt(sMax)} mm c/c`,
          provided: `${fmt(stirrupSpacing, 0)} mm c/c`,
          clause: 'IS 456:2000 Cl. 26.5.1.5',
          formula: `min(0.75 × d, 300) = min(0.75 × ${fmt(d)}, 300) = ${fmt(sMax)} mm`,
          suggestedFix: stirrupOk
            ? 'No action required.'
            : `Reduce vertical stirrup spacing from ${stirrupSpacing} mm to ≤ ${fmt(sMax, 0)} mm c/c (recommended: Ø${stirrupDia} @ ${recommendedSpacing} mm c/c).`,
        });

        // Store computed geometry for section diagram / summary
        beamMetrics = { d, AstProv, AstMin, AstMax, sMax, steelPct: (AstProv / (b * D)) * 100 };
      }
    }

    const elemChecks = checks.slice(beamChecksStart);
    const elemCrit = elemChecks.filter((c) => c.severity === 'CRITICAL').length;
    const elemMaj = elemChecks.filter((c) => c.severity === 'MAJOR').length;
    const compounded = longGate !== 'PASS' && transGate !== 'PASS';
    const overall =
      elemCrit > 0 || projectGradeGate === 'FAIL'
        ? 'REJECT'
        : elemMaj > 0
          ? 'REVISE'
          : 'ACCEPT';

    elementGates.push({
      id,
      type: 'Beam',
      dimensions: `${b || '?'} × ${D || '?'} mm`,
      gradeGate: rccPass ? 'PASS' : 'FAIL',
      coverGate,
      longitudinalGate: longGate,
      transverseGate: transGate,
      compounded,
      overall,
      criticalCount: elemCrit,
      majorCount: elemMaj,
      note: compounded
        ? 'Compounded deficiency: both longitudinal tension steel and transverse shear stirrups fail IS 456 limits.'
        : overall === 'REJECT'
          ? 'Critical structural deficiency detected — redesign required.'
          : overall === 'REVISE'
            ? 'Longitudinal steel passes, but detailing revision required (cover or stirrup spacing).'
            : 'All longitudinal, transverse, cover, and grade gates passed.',
      metrics: beamMetrics,
      raw: beam,
    });
  });

  // =========================================================================
  // B & D. RCC COLUMN CHECKS (Table 16, Cl. 26.4.2.1, Cl. 26.5.3)
  // =========================================================================
  columns.forEach((col, idx) => {
    const id = (col.id && String(col.id).trim()) || `C${idx + 1}`;
    const b = toPosNum(col.width);
    const D = toPosNum(col.depth);
    const cover = toPosNum(col.clearCover);
    const nBars = toPosNum(col.numBars);
    const barDia = toPosNum(col.barDia);
    const tieDia = toPosNum(col.tieDia);
    const tieSpacing = toPosNum(col.tieSpacing);

    const colChecksStart = checks.length;
    let coverGate = 'PASS';
    let longGate = 'PASS';
    let transGate = 'PASS';
    let colMetrics = null;

    if (!b || !D || !cover || !nBars || !barDia || !tieDia || !tieSpacing) {
      longGate = 'FAIL';
      transGate = 'FAIL';
      coverGate = 'FAIL';
      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Data',
        rule: `${id} — Input Completeness`,
        status: 'FAIL',
        severity: 'CRITICAL',
        required: 'All column dimensions & steel inputs',
        provided: 'Incomplete',
        clause: 'IS 456:2000 Cl. 26.5.3',
        formula: 'All numeric column inputs must be > 0 before calculation.',
        suggestedFix: `Complete all missing or invalid parameters for column ${id} in the Review step.`,
      });
    } else {
      const leastDim = Math.min(b, D);

      // B2. Column Nominal Cover & Bar Size Link (Table 16 & Cl. 26.4.2.1)
      const colClauseMin = leastDim <= 200 && barDia <= 12 ? 25 : 40;
      const reqCover = Math.max(exposureMinCover, colClauseMin, barDia);
      const coverOk = cover >= reqCover;
      if (!coverOk) coverGate = 'REVISE';
      const coverReason =
        reqCover === exposureMinCover
          ? `${exposure} exposure (Table 16)`
          : reqCover === colClauseMin
            ? `column min ${colClauseMin} mm (Cl. 26.4.2.1)`
            : `bar dia Ø${barDia} mm (Cl. 26.4.2)`;
      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Cover',
        rule: `${id} — Nominal Cover & Bar Link`,
        status: coverOk ? 'PASS' : 'REVISE',
        severity: coverOk ? 'PASS' : 'MAJOR',
        required: `≥ ${fmt(reqCover, 0)} mm`,
        provided: `${fmt(cover, 0)} mm`,
        clause: 'IS 456:2000 Table 16 & Cl. 26.4.2.1',
        formula: `max(Exposure ${exposureMinCover}, Column ${colClauseMin}, Bar Ø${barDia}) = ${reqCover} mm (${coverReason})`,
        suggestedFix: coverOk
          ? 'No action required.'
          : `Increase nominal clear cover for column ${id} from ${cover} mm to at least ${reqCover} mm.`,
      });

      // D1. Longitudinal Steel Percentage (Cl. 26.5.3.1(a))
      const Ag = b * D;
      const singleBarArea = barAreaMm2(barDia);
      const AscProv = nBars * singleBarArea;
      const steelPct = (AscProv / Ag) * 100;
      const pMin = 0.8;
      const pMax = barsLapped ? 4.0 : 6.0;
      const pctOk = steelPct >= pMin && steelPct <= pMax;
      if (!pctOk) longGate = 'FAIL';

      let pctFix = 'No action required.';
      if (steelPct < pMin) {
        const minAsc = (pMin / 100) * Ag;
        const neededDia12 = Math.max(4, Math.ceil(minAsc / barAreaMm2(Math.max(barDia, 12))));
        pctFix = `Increase longitudinal steel from ${fmt(steelPct, 2)}% to ≥ 0.80% (${fmt(minAsc)} mm²), e.g., ${neededDia12}-Ø${Math.max(barDia, 12)} mm bars.`;
      } else if (steelPct > pMax) {
        const maxAsc = (pMax / 100) * Ag;
        pctFix = `Reduce longitudinal steel below ${fmt(pMax, 1)}% (${fmt(maxAsc)} mm²) or enlarge column section (${b}×${D} mm).`;
      }

      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Longitudinal',
        rule: `${id} — Longitudinal Steel %`,
        status: pctOk ? 'PASS' : 'FAIL',
        severity: pctOk ? 'PASS' : 'CRITICAL',
        required: `0.80% – ${fmt(pMax, 1)}%${barsLapped ? ' (lapped)' : ''}`,
        provided: `${fmt(steelPct, 2)}% (${fmt(AscProv)} mm²)`,
        clause: 'IS 456:2000 Cl. 26.5.3.1(a)',
        formula: `p = (Asc / Ag) × 100 = (${fmt(AscProv)} / ${Ag}) × 100 = ${fmt(steelPct, 2)}%`,
        suggestedFix: pctFix,
      });

      // D2. Minimum Number of Bars for Rectangular Columns (Cl. 26.5.3.1(b))
      const minBarsOk = nBars >= 4;
      if (!minBarsOk) longGate = 'FAIL';
      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Longitudinal',
        rule: `${id} — Minimum Longitudinal Bars`,
        status: minBarsOk ? 'PASS' : 'FAIL',
        severity: minBarsOk ? 'PASS' : 'CRITICAL',
        required: '≥ 4 bars',
        provided: `${nBars} bars`,
        clause: 'IS 456:2000 Cl. 26.5.3.1(b)',
        formula: `Rectangular column requires minimum 4 longitudinal bars (1 per corner).`,
        suggestedFix: minBarsOk
          ? 'No action required.'
          : `Provide at least 4 longitudinal bars (one at each corner) instead of ${nBars}.`,
      });

      // D3. Minimum Longitudinal Bar Diameter (Cl. 26.5.3.1(c))
      const minDiaOk = barDia >= 12;
      if (!minDiaOk) longGate = 'FAIL';
      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Longitudinal',
        rule: `${id} — Minimum Bar Diameter`,
        status: minDiaOk ? 'PASS' : 'FAIL',
        severity: minDiaOk ? 'PASS' : 'CRITICAL',
        required: '≥ 12 mm',
        provided: `Ø${barDia} mm`,
        clause: 'IS 456:2000 Cl. 26.5.3.1(c)',
        formula: `Minimum diameter of longitudinal bars in columns = 12 mm.`,
        suggestedFix: minDiaOk
          ? 'No action required.'
          : `Upgrade longitudinal bars from Ø${barDia} mm to at least Ø12 mm.`,
      });

      // D4. Minimum Lateral Tie Diameter (Cl. 26.5.3.2(c)(2))
      const minTieDia = Math.max(barDia / 4, 6);
      const tieDiaOk = tieDia >= minTieDia;
      if (!tieDiaOk) transGate = 'REVISE';
      const recTieDia = minTieDia <= 6 ? 6 : minTieDia <= 8 ? 8 : minTieDia <= 10 ? 10 : 12;
      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Transverse',
        rule: `${id} — Lateral Tie Diameter`,
        status: tieDiaOk ? 'PASS' : 'REVISE',
        severity: tieDiaOk ? 'PASS' : 'MAJOR',
        required: `≥ ${fmt(minTieDia, 1)} mm`,
        provided: `Ø${tieDia} mm`,
        clause: 'IS 456:2000 Cl. 26.5.3.2(c)(2)',
        formula: `max(Ølong / 4, 6 mm) = max(${barDia}/4, 6) = ${fmt(minTieDia, 1)} mm`,
        suggestedFix: tieDiaOk
          ? 'No action required.'
          : `Increase lateral tie diameter from Ø${tieDia} mm to at least Ø${recTieDia} mm.`,
      });

      // D5. Maximum Lateral Tie Spacing (Cl. 26.5.3.2(c)(1))
      const tieSpacingMax = Math.min(b, D, 16 * barDia, 300);
      const tieSpacingOk = tieSpacing <= tieSpacingMax;
      if (!tieSpacingOk) transGate = 'REVISE';
      const recTiePitch = Math.max(75, Math.floor(tieSpacingMax / 25) * 25);
      const governingTerm =
        tieSpacingMax === b
          ? `width ${b} mm`
          : tieSpacingMax === D
            ? `depth ${D} mm`
            : tieSpacingMax === 16 * barDia
              ? `16 × Ø${barDia} = ${16 * barDia} mm`
              : `300 mm limit`;
      pushCheck({
        elementId: id,
        elementType: 'Column',
        category: 'Transverse',
        rule: `${id} — Lateral Tie Spacing`,
        status: tieSpacingOk ? 'PASS' : 'REVISE',
        severity: tieSpacingOk ? 'PASS' : 'MAJOR',
        required: `≤ ${fmt(tieSpacingMax, 0)} mm c/c`,
        provided: `${fmt(tieSpacing, 0)} mm c/c`,
        clause: 'IS 456:2000 Cl. 26.5.3.2(c)(1)',
        formula: `min(b=${b}, D=${D}, 16×${barDia}=${16 * barDia}, 300) = ${fmt(tieSpacingMax, 0)} mm (governed by ${governingTerm})`,
        suggestedFix: tieSpacingOk
          ? 'No action required.'
          : `Reduce lateral tie spacing from ${tieSpacing} mm to ≤ ${fmt(tieSpacingMax, 0)} mm c/c (recommended: Ø${tieDia} @ ${recTiePitch} mm c/c).`,
      });

      colMetrics = { Ag, AscProv, steelPct, pMin, pMax, tieSpacingMax, minTieDia };
    }

    const elemChecks = checks.slice(colChecksStart);
    const elemCrit = elemChecks.filter((c) => c.severity === 'CRITICAL').length;
    const elemMaj = elemChecks.filter((c) => c.severity === 'MAJOR').length;
    const compounded = longGate !== 'PASS' && transGate !== 'PASS';
    const overall =
      elemCrit > 0 || projectGradeGate === 'FAIL'
        ? 'REJECT'
        : elemMaj > 0
          ? 'REVISE'
          : 'ACCEPT';

    elementGates.push({
      id,
      type: 'Column',
      dimensions: `${b || '?'} × ${D || '?'} mm`,
      gradeGate: rccPass ? 'PASS' : 'FAIL',
      coverGate,
      longitudinalGate: longGate,
      transverseGate: transGate,
      compounded,
      overall,
      criticalCount: elemCrit,
      majorCount: elemMaj,
      note: compounded
        ? 'Compounded deficiency: longitudinal steel integrity AND lateral tie confinement fail simultaneously.'
        : overall === 'REJECT'
          ? 'Critical longitudinal/column limit failure — structural redesign required.'
          : overall === 'REVISE'
            ? 'Longitudinal steel passes, but tie detailing or nominal cover requires revision.'
            : 'All longitudinal, transverse, cover, and grade gates passed.',
      metrics: colMetrics,
      raw: col,
    });
  });

  // =========================================================================
  // E. FINAL COMBINED DECISION GATE & VERDICT
  // =========================================================================
  const totalChecks = checks.length;
  const criticalFailures = checks.filter((c) => c.severity === 'CRITICAL').length;
  const majorFailures = checks.filter((c) => c.severity === 'MAJOR').length;
  const passed = checks.filter((c) => c.status === 'PASS').length;
  const compoundedElements = elementGates.filter((e) => e.compounded).map((e) => e.id);

  let verdict = 'ACCEPT';
  let verdictReason =
    'All IS 456:2000 concrete grade, nominal cover, longitudinal steel, and transverse reinforcement checks passed with zero violations.';
  if (criticalFailures > 0) {
    verdict = 'REJECT';
    verdictReason = `${criticalFailures} critical IS 456:2000 violation${criticalFailures > 1 ? 's' : ''} detected${
      majorFailures > 0 ? ` along with ${majorFailures} major detailing issue${majorFailures > 1 ? 's' : ''}` : ''
    }.${compoundedElements.length > 0 ? ` Combined Logic Gate flagged compounded longitudinal + transverse failures in: ${compoundedElements.join(', ')}.` : ''}`;
  } else if (majorFailures > 0) {
    verdict = 'REVISE';
    verdictReason = `Zero critical structural failures, but ${majorFailures} major detailing/durability issue${
      majorFailures > 1 ? 's' : ''
    } must be corrected before final approval.`;
  }

  return {
    verdict,
    verdictReason,
    checkedAt: new Date().toISOString(),
    project: {
      name: project.name || 'Untitled Structural Submission',
      location: project.location || '',
      exposure,
      pccGrade: pccGradeNum ? `M${pccGradeNum}` : 'Missing',
      rccGrade: rccGradeNum ? `M${rccGradeNum}` : 'Missing',
      steelGrade: fy ? `Fe ${fy}` : 'Missing',
      barsLapped,
    },
    stats: {
      totalChecks,
      passed,
      criticalFailures,
      majorFailures,
      totalViolations: criticalFailures + majorFailures,
      compoundedCount: compoundedElements.length,
    },
    checks,
    elementGates,
    compoundedElements,
  };
}
