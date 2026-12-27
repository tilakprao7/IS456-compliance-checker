/**
 * Three realistic Indian structural engineering sample datasets
 * representing all three IS 456:2000 compliance verdicts:
 *  1. ACCEPT  — 100% compliant G+3 residential plan
 *  2. REVISE  — Zero critical issues, 3 fixable detailing/cover issues
 *  3. REJECT  — Multiple critical grade, steel, bar count & compounded failures
 */

export const SAMPLE_CASES = {
  approved: {
    key: 'approved',
    label: 'Approved Sample (ACCEPT)',
    shortLabel: 'ACCEPT Demo',
    badge: 'ACCEPT',
    fileName: 'sample_approved_pune_residential.pdf',
    description: 'G+3 Residential Building — Pune (Moderate Exposure). Every PCC, RCC, cover, beam, and column parameter complies strictly with IS 456:2000.',
    project: {
      name: 'G+3 Residential Building — Plot 14, Baner',
      location: 'Pune, Maharashtra',
      exposure: 'Moderate',
      pccGrade: 'M15',
      rccGrade: 'M25',
      steelGrade: 'Fe 500',
      barsLapped: false,
    },
    beams: [
      {
        id: 'B1',
        width: 230,
        depth: 450,
        clearCover: 35,
        numBars: 4,
        barDia: 16,
        stirrupDia: 8,
        stirrupSpacing: 150,
      },
      {
        id: 'B2',
        width: 300,
        depth: 600,
        clearCover: 35,
        numBars: 5,
        barDia: 20,
        stirrupDia: 8,
        stirrupSpacing: 200,
      },
    ],
    columns: [
      {
        id: 'C1',
        width: 300,
        depth: 450,
        clearCover: 40,
        numBars: 6,
        barDia: 16,
        tieDia: 8,
        tieSpacing: 200,
      },
      {
        id: 'C2',
        width: 300,
        depth: 300,
        clearCover: 40,
        numBars: 4,
        barDia: 16,
        tieDia: 8,
        tieSpacing: 200,
      },
    ],
    uncertainFields: [],
  },

  revise: {
    key: 'revise',
    label: 'Revision Sample (REVISE)',
    shortLabel: 'REVISE Demo',
    badge: 'REVISE',
    fileName: 'sample_revise_mumbai_annex.pdf',
    description: 'Commercial Annex — Mumbai Suburbs (Moderate Exposure). Grades & longitudinal steel pass, but 3 fixable cover and spacing violations trigger REVISE.',
    project: {
      name: 'Commercial Annex Wing B — Andheri East',
      location: 'Mumbai, Maharashtra',
      exposure: 'Moderate',
      pccGrade: 'M15',
      rccGrade: 'M25',
      steelGrade: 'Fe 500',
      barsLapped: false,
    },
    beams: [
      {
        id: 'B1',
        width: 230,
        depth: 400,
        clearCover: 25, // MAJOR: Moderate requires >= 30 mm
        numBars: 3,
        barDia: 16,
        stirrupDia: 8,
        stirrupSpacing: 300, // MAJOR: 0.75 * d = 0.75 * 359 = 269.25 mm
      },
      {
        id: 'B2',
        width: 300,
        depth: 500,
        clearCover: 30,
        numBars: 4,
        barDia: 16,
        stirrupDia: 8,
        stirrupSpacing: 200,
      },
    ],
    columns: [
      {
        id: 'C1',
        width: 300,
        depth: 450,
        clearCover: 40,
        numBars: 6,
        barDia: 16,
        tieDia: 8,
        tieSpacing: 275, // MAJOR: 16 * 16 = 256 mm
      },
    ],
    uncertainFields: [],
  },

  reject: {
    key: 'reject',
    label: 'Rejected Sample (REJECT)',
    shortLabel: 'REJECT Demo',
    badge: 'REJECT',
    fileName: 'sample_reject_kochi_warehouse.pdf',
    description: 'Coastal Warehouse — Kochi (Severe Exposure). Fails PCC & RCC grades, beam min steel, column min bars/dia/steel %, cover, and transverse confinement.',
    project: {
      name: 'Coastal Logistics Warehouse — Willingdon Island',
      location: 'Kochi, Kerala',
      exposure: 'Severe',
      pccGrade: 'M15', // CRITICAL: Severe requires >= M20
      rccGrade: 'M20', // CRITICAL: Severe requires >= M30
      steelGrade: 'Fe 415',
      barsLapped: false,
    },
    beams: [
      {
        id: 'B1',
        width: 300,
        depth: 550,
        clearCover: 30, // MAJOR: Severe requires >= 45 mm
        numBars: 2,
        barDia: 12, // CRITICAL: Ast_prov 226.2 < Ast_min 311.0 mm² (needs 3 bars)
        stirrupDia: 8,
        stirrupSpacing: 350, // MAJOR: > 300 mm limit
      },
    ],
    columns: [
      {
        id: 'C1',
        width: 300,
        depth: 450,
        clearCover: 30, // MAJOR: Severe requires >= 45 mm
        numBars: 3, // CRITICAL: < 4 bars & Steel % < 0.8%
        barDia: 10, // CRITICAL: < 12 mm bar dia
        tieDia: 6,
        tieSpacing: 300, // MAJOR: > 16 * 10 = 160 mm
      },
    ],
    uncertainFields: [],
  },
};

/**
 * Formats a sample case into authentic structural notes text (used both for
 * generating downloadable sample PDFs and displaying raw source text).
 */
export function formatCaseAsRawNotes(sample) {
  const { project, beams, columns } = sample;
  const lines = [
    `STRUCTURAL GENERAL NOTES & RCC SCHEDULE`,
    `Project Name: ${project.name}`,
    `Location: ${project.location}`,
    `Design Code: IS 456:2000`,
    ``,
    `1. MATERIAL & DURABILITY SPECIFICATIONS`,
    `Exposure Classification: ${project.exposure}`,
    `PCC Grade: ${project.pccGrade}`,
    `RCC Grade: ${project.rccGrade}`,
    `Steel Grade: ${project.steelGrade}`,
    `Column Bars Lapped at Section: ${project.barsLapped ? 'Yes' : 'No'}`,
    ``,
    `2. RCC BEAM SCHEDULE`,
    `Beam ID | Width (mm) | Depth (mm) | Clear Cover (mm) | Bars | Bar Dia (mm) | Stirrup Dia (mm) | Stirrup Spacing (mm)`,
    ...beams.map(
      (b) =>
        `${b.id} | ${b.width} | ${b.depth} | ${b.clearCover} | ${b.numBars} | ${b.barDia} | ${b.stirrupDia} | ${b.stirrupSpacing}`
    ),
    ``,
    `3. RCC COLUMN SCHEDULE`,
    `Column ID | Width (mm) | Depth (mm) | Clear Cover (mm) | Bars | Bar Dia (mm) | Tie Dia (mm) | Tie Spacing (mm)`,
    ...columns.map(
      (c) =>
        `${c.id} | ${c.width} | ${c.depth} | ${c.clearCover} | ${c.numBars} | ${c.barDia} | ${c.tieDia} | ${c.tieSpacing}`
    ),
  ];
  return lines.join('\n');
}

export function cloneSample(key) {
  const base = SAMPLE_CASES[key];
  if (!base) return null;
  return {
    sourceType: 'preset',
    sourceName: base.fileName,
    sampleKey: base.key,
    rawText: formatCaseAsRawNotes(base),
    rawRows: null,
    project: { ...base.project },
    beams: base.beams.map((b) => ({ ...b })),
    columns: base.columns.map((c) => ({ ...c })),
    uncertainFields: [...(base.uncertainFields || [])],
  };
}
