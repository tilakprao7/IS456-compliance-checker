import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  Printer,
  Edit3,
  Upload,
  Search,
  ShieldAlert,
  FileWarning,
  Layers,
} from 'lucide-react';
import SectionDiagram from './SectionDiagram';
import { downloadComplianceReportPdf } from '../reports/pdfGenerator';

const VERDICT_ICONS = {
  ACCEPT: CheckCircle2,
  REVISE: AlertTriangle,
  REJECT: XCircle,
};

function statusBadgeClass(status) {
  if (status === 'PASS' || status === 'ACCEPT') return 'badge-pass';
  if (status === 'REVISE') return 'badge-revise';
  return 'badge-fail';
}

export default function ComplianceDashboard({
  result,
  activeSampleKey,
  onSwitchSample,
  onEditInputs,
  onUploadNew,
}) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'failures'
  const [elementFilter, setElementFilter] = useState('All'); // 'All' | 'Project' | 'Beam' | 'Column'
  const [searchQuery, setSearchQuery] = useState('');

  const filteredChecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.checks.filter((c) => {
      if (filterMode === 'failures' && c.status === 'PASS') return false;
      if (elementFilter !== 'All' && c.elementType !== elementFilter) return false;
      if (q) {
        const hay = `${c.elementId} ${c.rule} ${c.clause} ${c.suggestedFix} ${c.required} ${c.provided}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [result.checks, filterMode, elementFilter, searchQuery]);

  const VerdictIcon = VERDICT_ICONS[result.verdict] || AlertTriangle;

  return (
    <div className="dashboard">
      {/* Top Toolbar & Quick 3-Output Switcher */}
      <div className="dash-toolbar no-print">
        <div className="toolbar-group">
          <div className="demo-switcher" aria-label="Switch sample verdict case">
            <button
              type="button"
              id="switch-approved"
              className={`demo-chip ${activeSampleKey === 'approved' ? 'active-accept' : ''}`}
              onClick={() => onSwitchSample('approved')}
            >
              ACCEPT
            </button>
            <button
              type="button"
              id="switch-revise"
              className={`demo-chip ${activeSampleKey === 'revise' ? 'active-revise' : ''}`}
              onClick={() => onSwitchSample('revise')}
            >
              REVISE
            </button>
            <button
              type="button"
              id="switch-reject"
              className={`demo-chip ${activeSampleKey === 'reject' ? 'active-reject' : ''}`}
              onClick={() => onSwitchSample('reject')}
            >
              REJECT
            </button>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onEditInputs} id="btn-edit-inputs">
            <Edit3 size={14} />
            Edit Parameters
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onUploadNew}>
            <Upload size={14} />
            New Upload
          </button>
        </div>

        <div className="toolbar-group">
          {result.stats.totalViolations > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => downloadComplianceReportPdf(result, true)}
              id="btn-download-violations-pdf"
            >
              <FileWarning size={14} />
              Violations PDF
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => downloadComplianceReportPdf(result, false)}
            id="btn-download-pdf"
          >
            <Download size={14} />
            Download PDF Report
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
            id="btn-print-report"
          >
            <Printer size={14} />
            Print
          </button>
        </div>
      </div>

      {/* Verdict Hero Card + KPI Cards */}
      <section className="verdict-grid" aria-label="Compliance Verdict and KPI Summary">
        <div className={`verdict-hero verdict-${result.verdict}`} id="verdict-card">
          <div className="verdict-icon-box">
            <VerdictIcon size={30} />
          </div>
          <div>
            <div className="verdict-label">Final IS 456:2000 Verdict</div>
            <div className="verdict-status" id="verdict-status-text">
              {result.verdict}
            </div>
            <p className="verdict-reason">{result.verdictReason}</p>
          </div>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Total Checks</span>
          <div className="kpi-value tabular" id="kpi-total">
            {result.stats.totalChecks}
          </div>
          <span className="kpi-sub">IS 456:2000 rules run</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Passed</span>
          <div className="kpi-value accept tabular" id="kpi-passed">
            {result.stats.passed}
          </div>
          <span className="kpi-sub">
            {result.stats.totalChecks
              ? `${Math.round((result.stats.passed / result.stats.totalChecks) * 100)}% compliant`
              : '—'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Critical Failures</span>
          <div className={`kpi-value tabular ${result.stats.criticalFailures > 0 ? 'reject' : ''}`} id="kpi-critical">
            {result.stats.criticalFailures}
          </div>
          <span className="kpi-sub">Triggers REJECT</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Major Failures</span>
          <div className={`kpi-value tabular ${result.stats.majorFailures > 0 ? 'revise' : ''}`} id="kpi-major">
            {result.stats.majorFailures}
          </div>
          <span className="kpi-sub">Triggers REVISE</span>
        </div>
      </section>

      {/* Project Specs Bar */}
      <section className="spec-strip">
        <div className="spec-item">
          <span>Project:</span>
          <strong>{result.project.name}</strong>
        </div>
        {result.project.location && (
          <div className="spec-item">
            <span>Location:</span>
            <strong>{result.project.location}</strong>
          </div>
        )}
        <div className="spec-item">
          <span>Exposure:</span>
          <strong>{result.project.exposure}</strong>
        </div>
        <div className="spec-item">
          <span>PCC Grade:</span>
          <strong className="mono">{result.project.pccGrade}</strong>
        </div>
        <div className="spec-item">
          <span>RCC Grade:</span>
          <strong className="mono">{result.project.rccGrade}</strong>
        </div>
        <div className="spec-item">
          <span>Steel:</span>
          <strong className="mono">
            {result.project.steelGrade}
            {result.project.barsLapped ? ' (Lapped)' : ''}
          </strong>
        </div>
      </section>

      {/* Combined Logic Gate — Holistic Element Assessment */}
      {result.elementGates.length > 0 && (
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Layers size={17} />
                Combined Logic Gate — Holistic Element Safety
              </h3>
              <p className="card-subtitle">
                Evaluates Concrete Grade, Nominal Cover, Longitudinal Steel &amp; Transverse Confinement together per
                member
              </p>
            </div>
            {result.compoundedElements.length > 0 && (
              <span className="badge badge-reject">
                <ShieldAlert size={12} />
                {result.compoundedElements.length} Compounded Deficienc
                {result.compoundedElements.length > 1 ? 'ies' : 'y'}
              </span>
            )}
          </div>
          <div className="card-body">
            <div className="gates-grid">
              {result.elementGates.map((gate) => (
                <div key={`${gate.type}-${gate.id}`} className={`gate-card ${gate.compounded ? 'compounded' : ''}`}>
                  <div className="gate-top">
                    <div className="gate-title">
                      <h4>
                        {gate.type} {gate.id}
                      </h4>
                      <span>{gate.dimensions}</span>
                    </div>
                    <span className={`badge ${statusBadgeClass(gate.overall)}`}>{gate.overall}</span>
                  </div>

                  <div className="gate-body">
                    <SectionDiagram gate={gate} />
                    <div>
                      <div className="gate-matrix">
                        <div className={`gate-pill ${gate.gradeGate}`}>
                          <span>Grade</span>
                          <strong>{gate.gradeGate}</strong>
                        </div>
                        <div className={`gate-pill ${gate.coverGate}`}>
                          <span>Cover</span>
                          <strong>{gate.coverGate}</strong>
                        </div>
                        <div className={`gate-pill ${gate.longitudinalGate}`}>
                          <span>Long. Steel</span>
                          <strong>{gate.longitudinalGate}</strong>
                        </div>
                        <div className={`gate-pill ${gate.transverseGate}`}>
                          <span>Transverse</span>
                          <strong>{gate.transverseGate}</strong>
                        </div>
                      </div>
                      <p className={`gate-note ${gate.compounded ? 'compound' : ''}`} style={{ marginTop: 8 }}>
                        {gate.note}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Clause-Wise Violation Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Clause-Wise IS 456:2000 Verification Table</h3>
            <p className="card-subtitle">
              Showing {filteredChecks.length} of {result.checks.length} deterministic checks with exact clauses &amp;
              remediation
            </p>
          </div>

          <div className="table-controls no-print">
            <div className="segmented" role="group" aria-label="Filter checks">
              <button
                type="button"
                id="filter-all"
                className={filterMode === 'all' ? 'active' : ''}
                onClick={() => setFilterMode('all')}
              >
                All Checks ({result.checks.length})
              </button>
              <button
                type="button"
                id="filter-failures"
                className={filterMode === 'failures' ? 'active' : ''}
                onClick={() => setFilterMode('failures')}
              >
                Failures Only ({result.stats.totalViolations})
              </button>
            </div>

            <div className="filter-pills">
              {['All', 'Project', 'Beam', 'Column'].map((el) => (
                <button
                  key={el}
                  type="button"
                  className={`filter-pill ${elementFilter === el ? 'active' : ''}`}
                  onClick={() => setElementFilter(el)}
                >
                  {el === 'All' ? 'All Elements' : `${el}s`}
                </button>
              ))}
            </div>

            <div className="search-input">
              <Search size={14} />
              <input
                type="text"
                placeholder="Search rule or clause..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="compliance-table" id="clause-table">
            <thead>
              <tr>
                <th style={{ width: '108px' }}>Status</th>
                <th>Element &amp; Rule</th>
                <th>Required</th>
                <th>Provided</th>
                <th>IS Clause</th>
                <th>Suggested Fix</th>
              </tr>
            </thead>
            <tbody>
              {filteredChecks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    {filterMode === 'failures'
                      ? 'Zero violations found — every applicable IS 456:2000 check passed.'
                      : 'No checks match your current filters.'}
                  </td>
                </tr>
              ) : (
                filteredChecks.map((check) => (
                  <tr
                    key={check.id}
                    className={
                      check.status === 'FAIL'
                        ? 'row-fail'
                        : check.status === 'REVISE'
                          ? 'row-revise'
                          : ''
                    }
                  >
                    <td>
                      <span className={`badge ${statusBadgeClass(check.status)}`}>{check.status}</span>
                      {check.severity !== 'PASS' && (
                        <div
                          className="mono"
                          style={{
                            fontSize: '0.65rem',
                            marginTop: 3,
                            color: check.severity === 'CRITICAL' ? 'var(--reject-dark)' : 'var(--revise-dark)',
                            fontWeight: 600,
                          }}
                        >
                          {check.severity}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="rule-name">{check.rule}</div>
                      <span className="rule-formula">{check.formula}</span>
                    </td>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                      {check.required}
                    </td>
                    <td className="mono" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {check.provided}
                    </td>
                    <td>
                      <span className="clause-tag">{check.clause}</span>
                    </td>
                    <td>
                      <div className={`fix-text ${check.status !== 'PASS' ? 'action' : ''}`}>{check.suggestedFix}</div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
