import { useState } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Plus,
  Trash2,
  Play,
  ArrowLeft,
  FileText,
  Table,
  Building2,
  Layers,
  Columns3,
} from 'lucide-react';
import {
  CONCRETE_GRADES,
  EXPOSURE_LEVELS,
  STEEL_GRADES,
  validateInputs,
} from '../engine/is456Engine';

export default function ReviewWorkbench({
  data,
  onChange,
  onRunCheck,
  onBack,
}) {
  const [rawViewMode, setRawViewMode] = useState(data.rawRows?.length ? 'table' : 'text');
  const validation = validateInputs(data);
  const { issues, missingCount, uncertainCount } = validation;

  const clearUncertain = (fieldKey) => {
    if (!data.uncertainFields?.includes(fieldKey)) return;
    onChange({
      ...data,
      uncertainFields: data.uncertainFields.filter((k) => k !== fieldKey),
    });
  };

  const updateProject = (field, value) => {
    const key = `project.${field}`;
    onChange({
      ...data,
      project: { ...data.project, [field]: value },
      uncertainFields: (data.uncertainFields || []).filter((k) => k !== key),
    });
  };

  const updateBeam = (index, field, value) => {
    const key = `beams.${index}.${field}`;
    const next = data.beams.map((b, i) => (i === index ? { ...b, [field]: value } : b));
    onChange({
      ...data,
      beams: next,
      uncertainFields: (data.uncertainFields || []).filter((k) => k !== key),
    });
  };

  const addBeam = () => {
    const nextNum = data.beams.length + 1;
    onChange({
      ...data,
      beams: [
        ...data.beams,
        {
          id: `B${nextNum}`,
          width: '',
          depth: '',
          clearCover: '',
          numBars: '',
          barDia: '',
          stirrupDia: '',
          stirrupSpacing: '',
        },
      ],
    });
  };

  const removeBeam = (index) => {
    onChange({
      ...data,
      beams: data.beams.filter((_, i) => i !== index),
      uncertainFields: (data.uncertainFields || []).filter((k) => !k.startsWith(`beams.${index}.`)),
    });
  };

  const updateColumn = (index, field, value) => {
    const key = `columns.${index}.${field}`;
    const next = data.columns.map((c, i) => (i === index ? { ...c, [field]: value } : c));
    onChange({
      ...data,
      columns: next,
      uncertainFields: (data.uncertainFields || []).filter((k) => k !== key),
    });
  };

  const addColumn = () => {
    const nextNum = data.columns.length + 1;
    onChange({
      ...data,
      columns: [
        ...data.columns,
        {
          id: `C${nextNum}`,
          width: '',
          depth: '',
          clearCover: '',
          numBars: '',
          barDia: '',
          tieDia: '',
          tieSpacing: '',
        },
      ],
    });
  };

  const removeColumn = (index) => {
    onChange({
      ...data,
      columns: data.columns.filter((_, i) => i !== index),
      uncertainFields: (data.uncertainFields || []).filter((k) => !k.startsWith(`columns.${index}.`)),
    });
  };

  const fieldClass = (key) => {
    const issue = issues[key];
    if (!issue) return 'field';
    return `field ${issue.level === 'missing' ? 'has-missing' : 'has-uncertain'}`;
  };

  const renderHint = (key) => {
    const issue = issues[key];
    if (!issue) return null;
    return <span className={`field-hint ${issue.level}`}>{issue.message}</span>;
  };

  return (
    <div>
      {/* Top Action Bar */}
      <div className="review-topbar">
        <div className="review-source-info">
          <h2>Human-in-the-Loop Parameter Review</h2>
          <div className="review-source-meta">
            <span className="badge badge-neutral">{data.sourceType?.toUpperCase() || 'MANUAL'}</span>
            <span className="mono">{data.sourceName || 'Manual entry'}</span>
            <span>·</span>
            <span>
              {data.beams.length} Beam{data.beams.length === 1 ? '' : 's'}, {data.columns.length} Column
              {data.columns.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="toolbar-group">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={15} />
            Change File
          </button>
          <button
            type="button"
            id="btn-run-check"
            className="btn btn-primary"
            onClick={() => onRunCheck(data)}
          >
            <Play size={15} />
            Run IS 456:2000 Check
          </button>
        </div>
      </div>

      {/* Validation Summary Banner */}
      {missingCount > 0 ? (
        <div className="alert-banner error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>
              {missingCount} missing or invalid parameter{missingCount > 1 ? 's' : ''} highlighted in red.
            </strong>{' '}
            Complete all required fields below before finalizing compliance results so IS 456:2000 formulas run
            accurately.
          </div>
        </div>
      ) : uncertainCount > 0 ? (
        <div className="alert-banner warning" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>
              {uncertainCount} parsed value{uncertainCount > 1 ? 's' : ''} flagged for manual verification (amber).
            </strong>{' '}
            Cross-check against the raw source panel on the right and confirm or edit before running checks.
          </div>
        </div>
      ) : (
        <div className="alert-banner success">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>All extracted parameters complete.</strong> Review values against the source preview if needed, then
            click <em>Run IS 456:2000 Check</em>.
          </div>
        </div>
      )}

      {/* Side-by-Side Workspace */}
      <div className="review-split">
        {/* LEFT: Editable Structured Form */}
        <div className="review-forms">
          {/* Project Info Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Building2 size={17} />
                  Project &amp; Material Specifications
                </h3>
                <p className="card-subtitle">Separate PCC &amp; RCC concrete grades checked against Table 5 exposure</p>
              </div>
            </div>
            <div className="card-body">
              <div className="form-grid form-grid-2" style={{ marginBottom: 14 }}>
                <div className="field">
                  <label htmlFor="proj-name">Project Name</label>
                  <input
                    id="proj-name"
                    type="text"
                    value={data.project.name || ''}
                    placeholder="e.g., G+3 Residential Building"
                    onChange={(e) => updateProject('name', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="proj-loc">Location / Site</label>
                  <input
                    id="proj-loc"
                    type="text"
                    value={data.project.location || ''}
                    placeholder="e.g., Pune, Maharashtra"
                    onChange={(e) => updateProject('location', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className={fieldClass('project.exposure')}>
                  <label htmlFor="proj-exposure">Exposure Class (Table 3)</label>
                  <select
                    id="proj-exposure"
                    value={data.project.exposure || ''}
                    onChange={(e) => updateProject('exposure', e.target.value)}
                  >
                    <option value="">Select exposure...</option>
                    {EXPOSURE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  {renderHint('project.exposure')}
                </div>

                <div className={fieldClass('project.pccGrade')}>
                  <label htmlFor="proj-pcc">PCC Grade (Plain Concrete)</label>
                  <input
                    id="proj-pcc"
                    list="concrete-grades-list"
                    value={data.project.pccGrade || ''}
                    placeholder="e.g., M15"
                    onChange={(e) => updateProject('pccGrade', e.target.value)}
                  />
                  {renderHint('project.pccGrade')}
                </div>

                <div className={fieldClass('project.rccGrade')}>
                  <label htmlFor="proj-rcc">RCC Grade (Reinforced)</label>
                  <input
                    id="proj-rcc"
                    list="concrete-grades-list"
                    value={data.project.rccGrade || ''}
                    placeholder="e.g., M25"
                    onChange={(e) => updateProject('rccGrade', e.target.value)}
                  />
                  {renderHint('project.rccGrade')}
                </div>

                <div className={fieldClass('project.steelGrade')}>
                  <label htmlFor="proj-steel">Steel Grade (Yield fy)</label>
                  <input
                    id="proj-steel"
                    list="steel-grades-list"
                    value={data.project.steelGrade || ''}
                    placeholder="e.g., Fe 500"
                    onChange={(e) => updateProject('steelGrade', e.target.value)}
                  />
                  {renderHint('project.steelGrade')}
                </div>
              </div>

              <label className="checkbox-row" htmlFor="proj-lapped" style={{ marginTop: 14 }}>
                <input
                  id="proj-lapped"
                  type="checkbox"
                  checked={Boolean(data.project.barsLapped)}
                  onChange={(e) => updateProject('barsLapped', e.target.checked)}
                />
                <span>
                  Column bars lapped at checked section (applies strict 4.0% max steel limit per Cl. 26.5.3.1(a) instead
                  of 6.0%)
                </span>
              </label>

              <datalist id="concrete-grades-list">
                {CONCRETE_GRADES.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
              <datalist id="steel-grades-list">
                {STEEL_GRADES.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
          </div>

          {/* RCC Beams Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Layers size={17} />
                  RCC Beam Schedule ({data.beams.length})
                </h3>
                <p className="card-subtitle">Dimensions, clear cover, longitudinal tension bars, and vertical stirrups</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addBeam} id="btn-add-beam">
                <Plus size={14} />
                Add Beam
              </button>
            </div>
            <div className="card-body">
              {data.beams.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  No beams extracted. Click <strong>Add Beam</strong> to enter beam parameters manually.
                </div>
              ) : (
                <div className="member-list">
                  {data.beams.map((beam, idx) => (
                    <div key={`beam-${idx}`} className="member-card">
                      <div className="member-card-head">
                        <span className="member-card-title">
                          Beam #{idx + 1} {beam.id ? `— ${beam.id}` : ''}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-xs"
                          onClick={() => removeBeam(idx)}
                          title="Remove beam"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                      <div className="member-grid">
                        <div className={fieldClass(`beams.${idx}.id`)}>
                          <label>Beam ID</label>
                          <input
                            type="text"
                            value={beam.id ?? ''}
                            placeholder="B1"
                            onChange={(e) => updateBeam(idx, 'id', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.id`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.width`)}>
                          <label>Width b (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.width ?? ''}
                            placeholder="230"
                            onChange={(e) => updateBeam(idx, 'width', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.width`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.depth`)}>
                          <label>Depth D (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.depth ?? ''}
                            placeholder="450"
                            onChange={(e) => updateBeam(idx, 'depth', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.depth`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.clearCover`)}>
                          <label>Clear Cover (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.clearCover ?? ''}
                            placeholder="35"
                            onChange={(e) => updateBeam(idx, 'clearCover', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.clearCover`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.numBars`)}>
                          <label>No. Tension Bars</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.numBars ?? ''}
                            placeholder="4"
                            onChange={(e) => updateBeam(idx, 'numBars', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.numBars`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.barDia`)}>
                          <label>Bar Dia Ø (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.barDia ?? ''}
                            placeholder="16"
                            onChange={(e) => updateBeam(idx, 'barDia', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.barDia`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.stirrupDia`)}>
                          <label>Stirrup Dia (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.stirrupDia ?? ''}
                            placeholder="8"
                            onChange={(e) => updateBeam(idx, 'stirrupDia', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.stirrupDia`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.stirrupSpacing`)}>
                          <label>Stirrup Pitch (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.stirrupSpacing ?? ''}
                            placeholder="150"
                            onChange={(e) => updateBeam(idx, 'stirrupSpacing', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.stirrupSpacing`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RCC Columns Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Columns3 size={17} />
                  RCC Column Schedule ({data.columns.length})
                </h3>
                <p className="card-subtitle">Dimensions, clear cover, longitudinal steel bars, and lateral ties</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addColumn} id="btn-add-column">
                <Plus size={14} />
                Add Column
              </button>
            </div>
            <div className="card-body">
              {data.columns.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  No columns extracted. Click <strong>Add Column</strong> to enter column parameters manually.
                </div>
              ) : (
                <div className="member-list">
                  {data.columns.map((col, idx) => (
                    <div key={`col-${idx}`} className="member-card">
                      <div className="member-card-head">
                        <span className="member-card-title">
                          Column #{idx + 1} {col.id ? `— ${col.id}` : ''}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-xs"
                          onClick={() => removeColumn(idx)}
                          title="Remove column"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                      <div className="member-grid">
                        <div className={fieldClass(`columns.${idx}.id`)}>
                          <label>Column ID</label>
                          <input
                            type="text"
                            value={col.id ?? ''}
                            placeholder="C1"
                            onChange={(e) => updateColumn(idx, 'id', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.id`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.width`)}>
                          <label>Width b (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.width ?? ''}
                            placeholder="300"
                            onChange={(e) => updateColumn(idx, 'width', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.width`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.depth`)}>
                          <label>Depth D (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.depth ?? ''}
                            placeholder="450"
                            onChange={(e) => updateColumn(idx, 'depth', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.depth`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.clearCover`)}>
                          <label>Clear Cover (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.clearCover ?? ''}
                            placeholder="40"
                            onChange={(e) => updateColumn(idx, 'clearCover', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.clearCover`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.numBars`)}>
                          <label>No. Long. Bars</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.numBars ?? ''}
                            placeholder="6"
                            onChange={(e) => updateColumn(idx, 'numBars', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.numBars`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.barDia`)}>
                          <label>Bar Dia Ø (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.barDia ?? ''}
                            placeholder="16"
                            onChange={(e) => updateColumn(idx, 'barDia', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.barDia`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.tieDia`)}>
                          <label>Tie Dia (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.tieDia ?? ''}
                            placeholder="8"
                            onChange={(e) => updateColumn(idx, 'tieDia', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.tieDia`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.tieSpacing`)}>
                          <label>Tie Spacing (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.tieSpacing ?? ''}
                            placeholder="200"
                            onChange={(e) => updateColumn(idx, 'tieSpacing', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.tieSpacing`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Raw Source Data Preview */}
        <aside className="card raw-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {rawViewMode === 'table' ? <Table size={16} /> : <FileText size={16} />}
                Original Extracted Source
              </h3>
              <p className="card-subtitle">Cross-verify parsed fields side-by-side</p>
            </div>
            {data.rawRows?.length > 0 && (
              <div className="segmented">
                <button
                  type="button"
                  className={rawViewMode === 'table' ? 'active' : ''}
                  onClick={() => setRawViewMode('table')}
                >
                  Table
                </button>
                <button
                  type="button"
                  className={rawViewMode === 'text' ? 'active' : ''}
                  onClick={() => setRawViewMode('text')}
                >
                  Text
                </button>
              </div>
            )}
          </div>

          {rawViewMode === 'table' && data.rawRows?.length > 0 ? (
            <div className="raw-table-wrap">
              <table className="raw-table">
                <tbody>
                  {data.rawRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="raw-sheet-tag">{row.sheet}</td>
                      {row.cells.map((cell, ci) => (
                        <td key={ci}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="raw-content">
              {data.rawText && data.rawText.trim()
                ? data.rawText
                : '// Manual entry mode — no source file uploaded.\n// Enter parameters directly in the structured form on the left.'}
            </div>
          )}

          {data.uncertainFields?.length > 0 && (
            <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border)', background: 'var(--revise-bg)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => {
                  data.uncertainFields.forEach((k) => clearUncertain(k));
                  onChange({ ...data, uncertainFields: [] });
                }}
              >
                <CheckCircle2 size={12} />
                Mark all uncertain values as verified
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}import { useState } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Plus,
  Trash2,
  Play,
  ArrowLeft,
  FileText,
  Table,
  Building2,
  Layers,
  Columns3,
} from 'lucide-react';
import {
  CONCRETE_GRADES,
  EXPOSURE_LEVELS,
  STEEL_GRADES,
  validateInputs,
} from '../engine/is456Engine';

export default function ReviewWorkbench({
  data,
  onChange,
  onRunCheck,
  onBack,
}) {
  const [rawViewMode, setRawViewMode] = useState(data.rawRows?.length ? 'table' : 'text');
  const validation = validateInputs(data);
  const { issues, missingCount, uncertainCount } = validation;

  const clearUncertain = (fieldKey) => {
    if (!data.uncertainFields?.includes(fieldKey)) return;
    onChange({
      ...data,
      uncertainFields: data.uncertainFields.filter((k) => k !== fieldKey),
    });
  };

  const updateProject = (field, value) => {
    const key = `project.${field}`;
    onChange({
      ...data,
      project: { ...data.project, [field]: value },
      uncertainFields: (data.uncertainFields || []).filter((k) => k !== key),
    });
  };

  const updateBeam = (index, field, value) => {
    const key = `beams.${index}.${field}`;
    const next = data.beams.map((b, i) => (i === index ? { ...b, [field]: value } : b));
    onChange({
      ...data,
      beams: next,
      uncertainFields: (data.uncertainFields || []).filter((k) => k !== key),
    });
  };

  const addBeam = () => {
    const nextNum = data.beams.length + 1;
    onChange({
      ...data,
      beams: [
        ...data.beams,
        {
          id: `B${nextNum}`,
          width: '',
          depth: '',
          clearCover: '',
          numBars: '',
          barDia: '',
          stirrupDia: '',
          stirrupSpacing: '',
        },
      ],
    });
  };

  const removeBeam = (index) => {
    onChange({
      ...data,
      beams: data.beams.filter((_, i) => i !== index),
      uncertainFields: (data.uncertainFields || []).filter((k) => !k.startsWith(`beams.${index}.`)),
    });
  };

  const updateColumn = (index, field, value) => {
    const key = `columns.${index}.${field}`;
    const next = data.columns.map((c, i) => (i === index ? { ...c, [field]: value } : c));
    onChange({
      ...data,
      columns: next,
      uncertainFields: (data.uncertainFields || []).filter((k) => k !== key),
    });
  };

  const addColumn = () => {
    const nextNum = data.columns.length + 1;
    onChange({
      ...data,
      columns: [
        ...data.columns,
        {
          id: `C${nextNum}`,
          width: '',
          depth: '',
          clearCover: '',
          numBars: '',
          barDia: '',
          tieDia: '',
          tieSpacing: '',
        },
      ],
    });
  };

  const removeColumn = (index) => {
    onChange({
      ...data,
      columns: data.columns.filter((_, i) => i !== index),
      uncertainFields: (data.uncertainFields || []).filter((k) => !k.startsWith(`columns.${index}.`)),
    });
  };

  const fieldClass = (key) => {
    const issue = issues[key];
    if (!issue) return 'field';
    return `field ${issue.level === 'missing' ? 'has-missing' : 'has-uncertain'}`;
  };

  const renderHint = (key) => {
    const issue = issues[key];
    if (!issue) return null;
    return <span className={`field-hint ${issue.level}`}>{issue.message}</span>;
  };

  return (
    <div>
      {/* Top Action Bar */}
      <div className="review-topbar">
        <div className="review-source-info">
          <h2>Human-in-the-Loop Parameter Review</h2>
          <div className="review-source-meta">
            <span className="badge badge-neutral">{data.sourceType?.toUpperCase() || 'MANUAL'}</span>
            <span className="mono">{data.sourceName || 'Manual entry'}</span>
            <span>·</span>
            <span>
              {data.beams.length} Beam{data.beams.length === 1 ? '' : 's'}, {data.columns.length} Column
              {data.columns.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="toolbar-group">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={15} />
            Change File
          </button>
          <button
            type="button"
            id="btn-run-check"
            className="btn btn-primary"
            onClick={() => onRunCheck(data)}
          >
            <Play size={15} />
            Run IS 456:2000 Check
          </button>
        </div>
      </div>

      {/* Validation Summary Banner */}
      {missingCount > 0 ? (
        <div className="alert-banner error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>
              {missingCount} missing or invalid parameter{missingCount > 1 ? 's' : ''} highlighted in red.
            </strong>{' '}
            Complete all required fields below before finalizing compliance results so IS 456:2000 formulas run
            accurately.
          </div>
        </div>
      ) : uncertainCount > 0 ? (
        <div className="alert-banner warning" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>
              {uncertainCount} parsed value{uncertainCount > 1 ? 's' : ''} flagged for manual verification (amber).
            </strong>{' '}
            Cross-check against the raw source panel on the right and confirm or edit before running checks.
          </div>
        </div>
      ) : (
        <div className="alert-banner success">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>All extracted parameters complete.</strong> Review values against the source preview if needed, then
            click <em>Run IS 456:2000 Check</em>.
          </div>
        </div>
      )}

      {/* Side-by-Side Workspace */}
      <div className="review-split">
        {/* LEFT: Editable Structured Form */}
        <div className="review-forms">
          {/* Project Info Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Building2 size={17} />
                  Project &amp; Material Specifications
                </h3>
                <p className="card-subtitle">Separate PCC &amp; RCC concrete grades checked against Table 5 exposure</p>
              </div>
            </div>
            <div className="card-body">
              <div className="form-grid form-grid-2" style={{ marginBottom: 14 }}>
                <div className="field">
                  <label htmlFor="proj-name">Project Name</label>
                  <input
                    id="proj-name"
                    type="text"
                    value={data.project.name || ''}
                    placeholder="e.g., G+3 Residential Building"
                    onChange={(e) => updateProject('name', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="proj-loc">Location / Site</label>
                  <input
                    id="proj-loc"
                    type="text"
                    value={data.project.location || ''}
                    placeholder="e.g., Pune, Maharashtra"
                    onChange={(e) => updateProject('location', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className={fieldClass('project.exposure')}>
                  <label htmlFor="proj-exposure">Exposure Class (Table 3)</label>
                  <select
                    id="proj-exposure"
                    value={data.project.exposure || ''}
                    onChange={(e) => updateProject('exposure', e.target.value)}
                  >
                    <option value="">Select exposure...</option>
                    {EXPOSURE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  {renderHint('project.exposure')}
                </div>

                <div className={fieldClass('project.pccGrade')}>
                  <label htmlFor="proj-pcc">PCC Grade (Plain Concrete)</label>
                  <input
                    id="proj-pcc"
                    list="concrete-grades-list"
                    value={data.project.pccGrade || ''}
                    placeholder="e.g., M15"
                    onChange={(e) => updateProject('pccGrade', e.target.value)}
                  />
                  {renderHint('project.pccGrade')}
                </div>

                <div className={fieldClass('project.rccGrade')}>
                  <label htmlFor="proj-rcc">RCC Grade (Reinforced)</label>
                  <input
                    id="proj-rcc"
                    list="concrete-grades-list"
                    value={data.project.rccGrade || ''}
                    placeholder="e.g., M25"
                    onChange={(e) => updateProject('rccGrade', e.target.value)}
                  />
                  {renderHint('project.rccGrade')}
                </div>

                <div className={fieldClass('project.steelGrade')}>
                  <label htmlFor="proj-steel">Steel Grade (Yield fy)</label>
                  <input
                    id="proj-steel"
                    list="steel-grades-list"
                    value={data.project.steelGrade || ''}
                    placeholder="e.g., Fe 500"
                    onChange={(e) => updateProject('steelGrade', e.target.value)}
                  />
                  {renderHint('project.steelGrade')}
                </div>
              </div>

              <label className="checkbox-row" htmlFor="proj-lapped" style={{ marginTop: 14 }}>
                <input
                  id="proj-lapped"
                  type="checkbox"
                  checked={Boolean(data.project.barsLapped)}
                  onChange={(e) => updateProject('barsLapped', e.target.checked)}
                />
                <span>
                  Column bars lapped at checked section (applies strict 4.0% max steel limit per Cl. 26.5.3.1(a) instead
                  of 6.0%)
                </span>
              </label>

              <datalist id="concrete-grades-list">
                {CONCRETE_GRADES.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
              <datalist id="steel-grades-list">
                {STEEL_GRADES.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
          </div>

          {/* RCC Beams Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Layers size={17} />
                  RCC Beam Schedule ({data.beams.length})
                </h3>
                <p className="card-subtitle">Dimensions, clear cover, longitudinal tension bars, and vertical stirrups</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addBeam} id="btn-add-beam">
                <Plus size={14} />
                Add Beam
              </button>
            </div>
            <div className="card-body">
              {data.beams.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  No beams extracted. Click <strong>Add Beam</strong> to enter beam parameters manually.
                </div>
              ) : (
                <div className="member-list">
                  {data.beams.map((beam, idx) => (
                    <div key={`beam-${idx}`} className="member-card">
                      <div className="member-card-head">
                        <span className="member-card-title">
                          Beam #{idx + 1} {beam.id ? `— ${beam.id}` : ''}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-xs"
                          onClick={() => removeBeam(idx)}
                          title="Remove beam"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                      <div className="member-grid">
                        <div className={fieldClass(`beams.${idx}.id`)}>
                          <label>Beam ID</label>
                          <input
                            type="text"
                            value={beam.id ?? ''}
                            placeholder="B1"
                            onChange={(e) => updateBeam(idx, 'id', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.id`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.width`)}>
                          <label>Width b (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.width ?? ''}
                            placeholder="230"
                            onChange={(e) => updateBeam(idx, 'width', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.width`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.depth`)}>
                          <label>Depth D (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.depth ?? ''}
                            placeholder="450"
                            onChange={(e) => updateBeam(idx, 'depth', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.depth`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.clearCover`)}>
                          <label>Clear Cover (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.clearCover ?? ''}
                            placeholder="35"
                            onChange={(e) => updateBeam(idx, 'clearCover', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.clearCover`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.numBars`)}>
                          <label>No. Tension Bars</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.numBars ?? ''}
                            placeholder="4"
                            onChange={(e) => updateBeam(idx, 'numBars', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.numBars`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.barDia`)}>
                          <label>Bar Dia Ø (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.barDia ?? ''}
                            placeholder="16"
                            onChange={(e) => updateBeam(idx, 'barDia', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.barDia`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.stirrupDia`)}>
                          <label>Stirrup Dia (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.stirrupDia ?? ''}
                            placeholder="8"
                            onChange={(e) => updateBeam(idx, 'stirrupDia', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.stirrupDia`)}
                        </div>
                        <div className={fieldClass(`beams.${idx}.stirrupSpacing`)}>
                          <label>Stirrup Pitch (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={beam.stirrupSpacing ?? ''}
                            placeholder="150"
                            onChange={(e) => updateBeam(idx, 'stirrupSpacing', e.target.value)}
                          />
                          {renderHint(`beams.${idx}.stirrupSpacing`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RCC Columns Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Columns3 size={17} />
                  RCC Column Schedule ({data.columns.length})
                </h3>
                <p className="card-subtitle">Dimensions, clear cover, longitudinal steel bars, and lateral ties</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addColumn} id="btn-add-column">
                <Plus size={14} />
                Add Column
              </button>
            </div>
            <div className="card-body">
              {data.columns.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  No columns extracted. Click <strong>Add Column</strong> to enter column parameters manually.
                </div>
              ) : (
                <div className="member-list">
                  {data.columns.map((col, idx) => (
                    <div key={`col-${idx}`} className="member-card">
                      <div className="member-card-head">
                        <span className="member-card-title">
                          Column #{idx + 1} {col.id ? `— ${col.id}` : ''}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-xs"
                          onClick={() => removeColumn(idx)}
                          title="Remove column"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      </div>
                      <div className="member-grid">
                        <div className={fieldClass(`columns.${idx}.id`)}>
                          <label>Column ID</label>
                          <input
                            type="text"
                            value={col.id ?? ''}
                            placeholder="C1"
                            onChange={(e) => updateColumn(idx, 'id', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.id`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.width`)}>
                          <label>Width b (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.width ?? ''}
                            placeholder="300"
                            onChange={(e) => updateColumn(idx, 'width', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.width`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.depth`)}>
                          <label>Depth D (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.depth ?? ''}
                            placeholder="450"
                            onChange={(e) => updateColumn(idx, 'depth', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.depth`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.clearCover`)}>
                          <label>Clear Cover (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.clearCover ?? ''}
                            placeholder="40"
                            onChange={(e) => updateColumn(idx, 'clearCover', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.clearCover`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.numBars`)}>
                          <label>No. Long. Bars</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.numBars ?? ''}
                            placeholder="6"
                            onChange={(e) => updateColumn(idx, 'numBars', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.numBars`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.barDia`)}>
                          <label>Bar Dia Ø (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.barDia ?? ''}
                            placeholder="16"
                            onChange={(e) => updateColumn(idx, 'barDia', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.barDia`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.tieDia`)}>
                          <label>Tie Dia (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.tieDia ?? ''}
                            placeholder="8"
                            onChange={(e) => updateColumn(idx, 'tieDia', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.tieDia`)}
                        </div>
                        <div className={fieldClass(`columns.${idx}.tieSpacing`)}>
                          <label>Tie Spacing (mm)</label>
                          <input
                            type="number"
                            className="tabular"
                            value={col.tieSpacing ?? ''}
                            placeholder="200"
                            onChange={(e) => updateColumn(idx, 'tieSpacing', e.target.value)}
                          />
                          {renderHint(`columns.${idx}.tieSpacing`)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Raw Source Data Preview */}
        <aside className="card raw-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {rawViewMode === 'table' ? <Table size={16} /> : <FileText size={16} />}
                Original Extracted Source
              </h3>
              <p className="card-subtitle">Cross-verify parsed fields side-by-side</p>
            </div>
            {data.rawRows?.length > 0 && (
              <div className="segmented">
                <button
                  type="button"
                  className={rawViewMode === 'table' ? 'active' : ''}
                  onClick={() => setRawViewMode('table')}
                >
                  Table
                </button>
                <button
                  type="button"
                  className={rawViewMode === 'text' ? 'active' : ''}
                  onClick={() => setRawViewMode('text')}
                >
                  Text
                </button>
              </div>
            )}
          </div>

          {rawViewMode === 'table' && data.rawRows?.length > 0 ? (
            <div className="raw-table-wrap">
              <table className="raw-table">
                <tbody>
                  {data.rawRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="raw-sheet-tag">{row.sheet}</td>
                      {row.cells.map((cell, ci) => (
                        <td key={ci}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="raw-content">
              {data.rawText && data.rawText.trim()
                ? data.rawText
                : '// Manual entry mode — no source file uploaded.\n// Enter parameters directly in the structured form on the left.'}
            </div>
          )}

          {data.uncertainFields?.length > 0 && (
            <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border)', background: 'var(--revise-bg)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => {
                  data.uncertainFields.forEach((k) => clearUncertain(k));
                  onChange({ ...data, uncertainFields: [] });
                }}
              >
                <CheckCircle2 size={12} />
                Mark all uncertain values as verified
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
