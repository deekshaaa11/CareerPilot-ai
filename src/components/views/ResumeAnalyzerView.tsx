import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, ApiRequestError } from '../../lib/api';
import type { ResumeAnalysis, UserProfile } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog';

interface ResumeAnalyzerViewProps {
  token: string;
  user: UserProfile;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

export function ResumeAnalyzerView({
  token,
  user,
  onNotify,
  onDataChanged,
}: ResumeAnalyzerViewProps) {
  const [analyses, setAnalyses] = useState<ResumeAnalysis[]>([]);
  const [selected, setSelected] = useState<ResumeAnalysis | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [inputMode, setInputMode] = useState<'pdf' | 'text'>('pdf');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [targetRole, setTargetRole] = useState(user.targetRole);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ResumeAnalysis | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await apiRequest<{ analyses: ResumeAnalysis[] }>('/resumes', { token });
      setAnalyses(res.analyses);
      if (res.analyses.length > 0 && !selected) {
        setSelected(res.analyses[0]);
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to load resume history.'
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [token, selected, onNotify]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function handleAnalyze(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (inputMode === 'pdf' && !selectedFile) {
      setError('Please select a PDF resume file to upload.');
      return;
    }
    if (inputMode === 'text' && pastedText.trim().length < 40) {
      setError('Please paste at least 40 characters of resume text.');
      return;
    }

    setAnalyzing(true);
    try {
      let result: { analysis: ResumeAnalysis };
      if (inputMode === 'pdf' && selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('targetRole', targetRole.trim() || user.targetRole);
        result = await apiRequest<{ analysis: ResumeAnalysis }>('/resumes/analyze', {
          method: 'POST',
          token,
          formData,
        });
      } else {
        result = await apiRequest<{ analysis: ResumeAnalysis }>('/resumes/analyze', {
          method: 'POST',
          token,
          body: {
            resumeText: pastedText.trim(),
            fileName: 'pasted-resume.txt',
            targetRole: targetRole.trim() || user.targetRole,
          },
        });
      }

      setAnalyses((prev) => [result.analysis, ...prev]);
      setSelected(result.analysis);
      setSelectedFile(null);
      setPastedText('');
      onNotify('success', `Resume analyzed (${result.analysis.overallScore}/100).`);
      onDataChanged();
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to analyze resume. Please try again.';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/resumes/${deleteTarget.id}`, {
        method: 'DELETE',
        token,
      });
      const updated = analyses.filter((a) => a.id !== deleteTarget.id);
      setAnalyses(updated);
      if (selected?.id === deleteTarget.id) {
        setSelected(updated[0] ?? null);
      }
      setDeleteTarget(null);
      onNotify('success', 'Resume analysis deleted.');
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to delete resume analysis.'
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          AI Resume Analyzer
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload a PDF resume to extract text, evaluate skill coverage against your target role,
          and inspect ATS improvement recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload & History Column */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleAnalyze}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">New Audit</h2>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setInputMode('pdf')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    inputMode === 'pdf'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  PDF File
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('text')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    inputMode === 'text'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start justify-between gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="rounded p-0.5 text-red-600 hover:bg-red-100"
                  aria-label="Dismiss error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="resume-target-role"
                  className="block text-xs font-medium text-slate-700"
                >
                  Target Job Role
                </label>
                <input
                  id="resume-target-role"
                  type="text"
                  required
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Java Spring Boot Backend Engineer"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              {inputMode === 'pdf' ? (
                <div>
                  <label
                    htmlFor="resume-pdf-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Resume Document (.pdf, max 5 MB)
                  </label>
                  <label
                    htmlFor="resume-pdf-input"
                    className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-blue-700 hover:bg-blue-50/40"
                  >
                    <Upload className="h-6 w-6 text-slate-500" />
                    <span className="mt-2 text-sm font-medium text-slate-700">
                      {selectedFile ? selectedFile.name : 'Choose a PDF file to upload'}
                    </span>
                    <span className="mt-1 text-xs text-slate-500 tabular-nums">
                      {selectedFile
                        ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                        : 'Select PDF resume from your computer'}
                    </span>
                    <input
                      id="resume-pdf-input"
                      type="file"
                      accept=".pdf,application/pdf"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setSelectedFile(file);
                        setError(null);
                      }}
                    />
                  </label>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="resume-paste-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Resume Content
                  </label>
                  <textarea
                    id="resume-paste-input"
                    rows={7}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste your resume sections (education, skills, projects, experience)..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={analyzing}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing with Gemini AI...
                  </>
                ) : (
                  'Run Resume Analysis'
                )}
              </button>
            </div>
          </form>

          {/* Saved Resume Analyses History */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Analysis History</h2>
            {loadingHistory ? (
              <div className="mt-4 space-y-2">
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : analyses.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No resume audits saved yet. Upload a PDF above to generate your first report.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {analyses.map((item) => {
                  const isActive = selected?.id === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-3 py-3 transition-colors ${
                        isActive ? 'bg-blue-50/60 -mx-3 px-3 rounded-lg' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {item.fileName}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {item.targetRole}
                        </p>
                      </button>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {item.overallScore}/100
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                          aria-label={`Delete ${item.fileName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Report Detail Column */}
        <div className="lg:col-span-7">
          {!selected ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <FileText className="h-9 w-9 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Select or upload a resume to inspect diagnostics
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Extracted skills, missing target keywords, education/experience summaries, and ATS
                suggestions will appear here once analyzed.
              </p>
            </div>
          ) : (
            <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
              {/* Top Score Summary */}
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {selected.targetRole} · {selected.fileName}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    Resume Diagnostic Report
                  </h2>
                </div>

                <div className="flex items-baseline gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 shrink-0">
                  <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                    {selected.overallScore}
                  </span>
                  <span className="font-mono text-xs text-slate-500">/ 100</span>
                  <span
                    className={`ml-2 text-xs font-semibold ${
                      selected.overallScore >= 75
                        ? 'text-emerald-700'
                        : selected.overallScore >= 55
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {selected.overallScore >= 75
                      ? 'Strong'
                      : selected.overallScore >= 55
                      ? 'Needs Tuning'
                      : 'Major Gaps'}
                  </span>
                </div>
              </div>

              {/* Education & Experience */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                    Education Summary
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {selected.educationSummary}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                    Experience Summary
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {selected.experienceSummary}
                  </p>
                </div>
              </div>

              {/* Skills Matrix */}
              <div className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-5 md:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Detected Skills ({selected.extractedSkills.length})
                  </h3>
                  {selected.extractedSkills.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">No specific technical skills extracted.</p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {selected.extractedSkills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Missing Skills for Role ({selected.missingSkills.length})
                  </h3>
                  {selected.missingSkills.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      All core skills for this role appear covered.
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {selected.missingSkills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900"
                        >
                          <span>Missing:</span>
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Strengths & Improvements */}
              <div className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-5 md:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Key Strengths</h3>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                    {selected.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Improvement Suggestions
                  </h3>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                    {selected.improvements.map((imp, idx) => (
                      <li key={idx}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* ATS Feedback */}
              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  ATS Formatting & Keyword Notes
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {selected.atsFeedback}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete resume analysis?"
        description={`This will permanently remove "${deleteTarget?.fileName ?? ''}" and its diagnostic report from your history.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
