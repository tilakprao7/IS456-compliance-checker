
import { useState } from 'react';
import { ShieldCheck, Info } from 'lucide-react';
import UploadZone from './components/UploadZone';
import ReviewWorkbench from './components/ReviewWorkbench';
import ComplianceDashboard from './components/ComplianceDashboard';
import { parseUploadedFile } from './parsers/documentParser';
import { runComplianceCheck } from './engine/is456Engine';
import { cloneSample } from './data/sampleCases';

function createBlankSubmission() {
  return {
    sourceType: 'manual',
    sourceName: 'Manual Entry',
    sampleKey: null,
    rawText: '',
    rawRows: null,
    project: {
      name: '',
      location: '',
      exposure: 'Moderate',
      pccGrade: 'M15',
      rccGrade: 'M25',
      steelGrade: 'Fe 500',
      barsLapped: false,
    },
    beams: [
      {
        id: 'B1',
        width: '',
        depth: '',
        clearCover: '',
        numBars: '',
        barDia: '',
        stirrupDia: '',
        stirrupSpacing: '',
      },
    ],
    columns: [
      {
        id: 'C1',
        width: '',
        depth: '',
        clearCover: '',
        numBars: '',
        barDia: '',
        tieDia: '',
        tieSpacing: '',
      },
    ],
    uncertainFields: [],
  };
}

export default function App() {
  const [step, setStep] = useState('upload'); // 'upload' | 'review' | 'report'
  const [draft, setDraft] = useState(null);
  const [result, setResult] = useState(null);
  const [activeSampleKey, setActiveSampleKey] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFileSelected = async (file) => {
    setUploadError('');
    setIsParsing(true);
    try {
      const parsed = await parseUploadedFile(file);
      setDraft({ ...parsed, sampleKey: null });
      setActiveSampleKey(null);
      setResult(null);
      setStep('review');
    } catch (err) {
      setUploadError(err?.message || 'Unable to parse file. Please check the PDF or spreadsheet format.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSample = (sampleKey, goStraightToReport = true) => {
    const sampleData = cloneSample(sampleKey);
    if (!sampleData) return;
    setUploadError('');
    setDraft(sampleData);
    setActiveSampleKey(sampleKey);
    if (goStraightToReport) {
      setResult(runComplianceCheck(sampleData));
      setStep('report');
    } else {
      setResult(null);
      setStep('review');
    }
  };

  const handleStartManual = () => {
    setUploadError('');
    setDraft(createBlankSubmission());
    setActiveSampleKey(null);
    setResult(null);
    setStep('review');
  };

  const handleRunCheck = (currentDraft) => {
    const compliance = runComplianceCheck(currentDraft);
    setResult(compliance);
    setStep('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      {/* Crisp Navy Engineering Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="brand-title">IS 456:2000 Compliance Checker</h1>
              <div className="brand-subtitle">Plain (PCC) &amp; Reinforced Concrete (RCC) Plan Verification Engine</div>
            </div>
          </div>

          <nav className="step-nav no-print" aria-label="Workflow steps">
            <button
              type="button"
              id="nav-upload"
              className={`step-btn ${step === 'upload' ? 'active' : ''}`}
              onClick={() => setStep('upload')}
            >
              <span className="step-num">1</span>
              Upload
            </button>
            <button
              type="button"
              id="nav-review"
              className={`step-btn ${step === 'review' ? 'active' : ''}`}
              disabled={!draft}
              onClick={() => setStep('review')}
            >
              <span className="step-num">2</span>
              Review &amp; Edit
            </button>
            <button
              type="button"
              id="nav-report"
              className={`step-btn ${step === 'report' ? 'active' : ''}`}
              disabled={!result}
              onClick={() => setStep('report')}
            >
              <span className="step-num">3</span>
              Report
            </button>
          </nav>
        </div>
      </header>

      {/* Clear Engineering Liability Disclaimer */}
      <div className="disclaimer-bar" role="note">
        <div className="disclaimer-inner">
          <Info size={15} />
          <span>
            <strong>Engineering Liability Disclaimer:</strong> Automated screening aid strictly based on deterministic
            IS 456:2000 rules. Final structural design, load calculations, ductile detailing (IS 13920), and construction
            approval must be independently verified and stamped by a licensed Structural Engineer.
          </span>
        </div>
      </div>

      {/* Main Workspace */}
      <main className="app-main">
        {step === 'upload' && (
          <UploadZone
            onFileSelected={handleFileSelected}
            onLoadSample={(key) => handleLoadSample(key, true)}
            onStartManual={handleStartManual}
            isParsing={isParsing}
            error={uploadError}
          />
        )}

        {step === 'review' && draft && (
          <ReviewWorkbench
            data={draft}
            onChange={(next) => setDraft(next)}
            onRunCheck={handleRunCheck}
            onBack={() => setStep('upload')}
          />
        )}

        {step === 'report' && result && (
          <ComplianceDashboard
            result={result}
            activeSampleKey={activeSampleKey}
            onSwitchSample={(key) => handleLoadSample(key, true)}
            onEditInputs={() => setStep('review')}
            onUploadNew={() => setStep('upload')}
          />
        )}
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <span>IS 456:2000 Compliance Checker — Deterministic Client-Side Engine (Table 5, Table 16, Cl. 26.4, 26.5)</span>
          <span>All uploaded PDF &amp; Excel files are processed locally in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
