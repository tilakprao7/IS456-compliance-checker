import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  UploadCloud,
  FileText,
  FileSpreadsheet,
  PenLine,
  Download,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { SAMPLE_CASES } from '../data/sampleCases';
import { downloadSampleExcel, downloadSampleInputPdf } from '../reports/pdfGenerator';

const BADGE_ICON = {
  ACCEPT: CheckCircle2,
  REVISE: AlertTriangle,
  REJECT: XCircle,
};

export default function UploadZone({ onFileSelected, onLoadSample, onStartManual, isParsing, error }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    onFileSelected(fileList[0]);
  };

  return (
    <div className="upload-layout">
      <div className="intro-strip">
        <div>
          <h2>Upload Structural Notes or Schedules</h2>
          <p>
            Automatically extract PCC/RCC grades, exposure class, beam reinforcement, and column ties from PDF drawings
            or Excel spreadsheets, verify values side-by-side, and run deterministic IS 456:2000 checks.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onStartManual} id="btn-manual-entry">
          <PenLine size={16} />
          Start Blank Manual Entry
        </button>
      </div>

      {/* Unified Drag & Drop Upload Zone */}
      <div
        id="unified-dropzone"
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          id="file-upload-input"
          type="file"
          accept=".pdf,.xlsx,.xls,.csv"
          hidden
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="dropzone-icon">
          {isParsing ? <Loader2 size={28} className="spin" /> : <UploadCloud size={28} />}
        </div>
        <h3>{isParsing ? 'Extracting structural parameters...' : 'Drag & drop PDF or Excel file here'}</h3>
        <p>
          or click to browse from your device. Processing runs 100% locally in your browser — your structural drawings
          never leave this machine.
        </p>
        <div className="format-pills">
          <span className="format-pill">.PDF (Structural Notes)</span>
          <span className="format-pill">.XLSX / .XLS (Schedules)</span>
          <span className="format-pill">.CSV (Tabular Data)</span>
        </div>

        {error && (
          <div className="upload-error" role="alert" onClick={(e) => e.stopPropagation()}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* 3 Sample Outputs (ACCEPT / REVISE / REJECT) */}
      <section>
        <div className="section-heading">
          <h3>Sample Test Cases — All 3 Compliance Verdicts</h3>
          <span>Inspect immediately or download sample PDF / Excel files to test the upload parser</span>
        </div>

        <div className="sample-grid">
          {Object.values(SAMPLE_CASES).map((sample) => {
            const Icon = BADGE_ICON[sample.badge];
            const badgeClass = sample.badge.toLowerCase();
            return (
              <div key={sample.key} className="sample-card" id={`sample-card-${sample.key}`}>
                <div className="sample-card-top">
                  <span className={`badge badge-${badgeClass}`}>
                    <Icon size={12} />
                    {sample.badge}
                  </span>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--slate-500)' }}>
                    {sample.beams.length}B · {sample.columns.length}C
                  </span>
                </div>

                <div>
                  <h4>{sample.project.name}</h4>
                  <p style={{ marginTop: 4 }}>{sample.description}</p>
                </div>

                <div className="sample-meta">
                  <span>{sample.project.exposure}</span>
                  <span>PCC: {sample.project.pccGrade}</span>
                  <span>RCC: {sample.project.rccGrade}</span>
                  <span>{sample.project.steelGrade}</span>
                </div>

                <div className="sample-actions">
                  <button
                    type="button"
                    id={`btn-load-${sample.key}`}
                    className="btn btn-primary btn-sm"
                    onClick={() => onLoadSample(sample.key)}
                  >
                    Run {sample.badge} Case
                    <ArrowRight size={14} />
                  </button>
                  <div className="sample-dl-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => downloadSampleInputPdf(sample.key)}
                      title="Download sample structural notes PDF"
                    >
                      <FileText size={12} />
                      Sample PDF
                      <Download size={11} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => downloadSampleExcel(sample.key)}
                      title="Download multi-sheet Excel schedule"
                    >
                      <FileSpreadsheet size={12} />
                      Sample XLSX
                      <Download size={11} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Standards Coverage Summary */}
      <section className="standards-grid">
        <div className="std-tile">
          <strong>Concrete Grades (Table 5)</strong>
          <span>Separate PCC &amp; RCC exposure checks from Mild through Extreme (Cl. 6.1.2, 8.2.4.1).</span>
        </div>
        <div className="std-tile">
          <strong>Cover &amp; Bar Link (Table 16)</strong>
          <span>Durability cover linked against longitudinal bar dia &amp; column minimums (Cl. 26.4.2).</span>
        </div>
        <div className="std-tile">
          <strong>RCC Beam Rules (Cl. 26.5.1)</strong>
          <span>Effective depth, min tension steel with bar count fix, 4% max steel, stirrup spacing.</span>
        </div>
        <div className="std-tile">
          <strong>RCC Column Rules (Cl. 26.5.3)</strong>
          <span>0.8%–6.0% steel (4% lapped), ≥4 bars, ≥Ø12 mm, lateral tie dia &amp; spacing limits.</span>
        </div>
      </section>
    </div>
  );
}
