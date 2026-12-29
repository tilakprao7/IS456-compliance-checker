/**
 * Proportional SVG cross-section schematic for RCC Beams and Columns.
 * Visualizes concrete outline, clear cover, stirrup/tie loop, and longitudinal
 * reinforcing bars color-coded by IS 456:2000 Combined Logic Gate status.
 */

const GATE_COLORS = {
  PASS: '#059669',
  REVISE: '#d97706',
  FAIL: '#dc2626',
};

function computeBarPositions(type, count, x0, y0, innerW, innerH, barR) {
  const n = Math.max(0, Math.min(20, Math.round(Number(count) || 0)));
  if (n === 0) return [];

  const pad = barR + 2;
  const left = x0 + pad;
  const right = x0 + innerW - pad;
  const top = y0 + pad;
  const bottom = y0 + innerH - pad;
  const positions = [];

  if (type === 'Beam') {
    // Bottom tension bars evenly spaced (wrap to second layer if crowded)
    const maxPerRow = Math.max(2, Math.floor((right - left) / (barR * 3.1)) + 1);
    const rows = n > maxPerRow ? 2 : 1;
    const bottomCount = rows === 2 ? Math.ceil(n / 2) : n;
    const topLayerCount = n - bottomCount;

    for (let i = 0; i < bottomCount; i += 1) {
      const x = bottomCount === 1 ? (left + right) / 2 : left + ((right - left) * i) / (bottomCount - 1);
      positions.push({ x, y: bottom });
    }
    if (topLayerCount > 0) {
      const y2 = bottom - barR * 2.8;
      for (let i = 0; i < topLayerCount; i += 1) {
        const x =
          topLayerCount === 1
            ? (left + right) / 2
            : left + ((right - left) * i) / (topLayerCount - 1);
        positions.push({ x, y: y2 });
      }
    }
    return positions;
  }

  // Column bars: corners first, then distribute remaining symmetrically along faces
  if (n === 1) return [{ x: (left + right) / 2, y: (top + bottom) / 2 }];
  if (n === 2) return [{ x: left, y: (top + bottom) / 2 }, { x: right, y: (top + bottom) / 2 }];
  if (n === 3) {
    return [
      { x: left, y: top },
      { x: right, y: top },
      { x: (left + right) / 2, y: bottom },
    ];
  }

  // 4 corners
  positions.push(
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom }
  );

  let rem = n - 4;
  if (rem <= 0) return positions;

  // Prefer placing intermediate bars along the longer sides first
  const horizLonger = innerW >= innerH;
  const sidePairs = horizLonger
    ? [
        { count: Math.min(2, rem), axis: 'h' },
        { count: Math.min(2, Math.max(0, rem - 2)), axis: 'v' },
      ]
    : [
        { count: Math.min(2, rem), axis: 'v' },
        { count: Math.min(2, Math.max(0, rem - 2)), axis: 'h' },
      ];

  let hExtra = 0;
  let vExtra = 0;
  rem = n - 4;
  while (rem > 0) {
    if (sidePairs[0].axis === 'h') {
      if (rem >= 2 && (hExtra <= vExtra || rem === 2)) {
        hExtra += 1;
        rem -= 2;
      } else if (rem >= 2) {
        vExtra += 1;
        rem -= 2;
      } else {
        hExtra += 1;
        rem -= 1;
      }
    } else if (rem >= 2 && (vExtra <= hExtra || rem === 2)) {
      vExtra += 1;
      rem -= 2;
    } else if (rem >= 2) {
      hExtra += 1;
      rem -= 2;
    } else {
      vExtra += 1;
      rem -= 1;
    }
  }

  for (let i = 1; i <= hExtra; i += 1) {
    const x = left + ((right - left) * i) / (hExtra + 1);
    positions.push({ x, y: top });
    positions.push({ x, y: bottom });
  }
  for (let i = 1; i <= vExtra; i += 1) {
    const y = top + ((bottom - top) * i) / (vExtra + 1);
    positions.push({ x: left, y });
    positions.push({ x: right, y });
  }

  return positions.slice(0, n);
}

export default function SectionDiagram({ gate }) {
  const raw = gate?.raw || {};
  const b = Math.max(100, Number(raw.width) || 300);
  const D = Math.max(100, Number(raw.depth) || 450);
  const cover = Math.max(0, Number(raw.clearCover) || 30);
  const nBars = Number(raw.numBars) || 0;
  const barDia = Number(raw.barDia) || 16;

  // Fit cross-section cleanly inside SVG viewBox
  const maxW = 72;
  const maxH = 82;
  const scale = Math.min(maxW / b, maxH / D);
  const sectW = b * scale;
  const sectH = D * scale;
  const x = (116 - sectW) / 2;
  const y = (108 - sectH) / 2 - 2;

  const coverPx = Math.max(4, Math.min(sectW * 0.22, sectH * 0.22, cover * scale * 1.15));
  const stirrupX = x + coverPx;
  const stirrupY = y + coverPx;
  const stirrupW = Math.max(14, sectW - coverPx * 2);
  const stirrupH = Math.max(14, sectH - coverPx * 2);

  const barR = Math.max(2.6, Math.min(5.0, (barDia / 16) * 3.4));
  const bars = computeBarPositions(gate.type, nBars, stirrupX, stirrupY, stirrupW, stirrupH, barR);

  const tieColor = GATE_COLORS[gate.transverseGate] || '#475569';
  const barColor = GATE_COLORS[gate.longitudinalGate] || '#1e293b';
  const coverStroke = gate.coverGate === 'PASS' ? '#cbd5e1' : GATE_COLORS[gate.coverGate] || '#d97706';

  return (
    <div className="section-diagram" aria-label={`${gate.type} ${gate.id} cross-section schematic`}>
      <svg viewBox="0 0 116 116" width="108" height="108" role="img">
        {/* Concrete outer section */}
        <rect
          x={x}
          y={y}
          width={sectW}
          height={sectH}
          rx={2}
          fill="#f1f5f9"
          stroke={coverStroke}
          strokeWidth={gate.coverGate === 'PASS' ? 1.5 : 2}
        />

        {/* Stirrup / lateral tie loop */}
        <rect
          x={stirrupX}
          y={stirrupY}
          width={stirrupW}
          height={stirrupH}
          rx={3}
          fill="none"
          stroke={tieColor}
          strokeWidth={2}
          strokeDasharray={gate.transverseGate === 'PASS' ? undefined : '4 2'}
        />

        {/* Nominal hanger bars in beam top corners for visual realism */}
        {gate.type === 'Beam' && (
          <>
            <circle cx={stirrupX + 4.5} cy={stirrupY + 4.5} r={2.0} fill="#94a3b8" />
            <circle cx={stirrupX + stirrupW - 4.5} cy={stirrupY + 4.5} r={2.0} fill="#94a3b8" />
          </>
        )}

        {/* Longitudinal bars */}
        {bars.map((pos, idx) => (
          <circle
            key={idx}
            cx={pos.x}
            cy={pos.y}
            r={barR}
            fill={barColor}
            stroke="#ffffff"
            strokeWidth={0.8}
          />
        ))}

        {/* Width dimension label */}
        <text
          x={x + sectW / 2}
          y={y + sectH + 10.5}
          textAnchor="middle"
          fontSize="7.8"
          fontFamily="IBM Plex Mono, monospace"
          fill="#475569"
        >
          {Math.round(b)} mm
        </text>

        {/* Depth dimension label */}
        <text
          x={x - 5}
          y={y + sectH / 2}
          textAnchor="middle"
          fontSize="7.6"
          fontFamily="IBM Plex Mono, monospace"
          fill="#475569"
          transform={`rotate(-90 ${x - 5} ${y + sectH / 2})`}
        >
          {Math.round(D)}
        </text>
      </svg>
      <div className="diagram-caption mono">
        c = {raw.clearCover || '?'} mm · {raw.numBars || '?'}-Ø{raw.barDia || '?'}
      </div>
    </div>
  );
}
