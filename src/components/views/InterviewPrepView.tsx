import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Mic,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, ApiRequestError } from '../../lib/api';
import type { InterviewSession, UserProfile } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog';

interface InterviewPrepViewProps {
  token: string;
  user: UserProfile;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

export function InterviewPrepView({
  token,
  user,
  onNotify,
  onDataChanged,
}: InterviewPrepViewProps) {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [loadingList, setLoadingList] = useState(true);

  // Builder form state
  const [jobRole, setJobRole] = useState(user.targetRole);
  const [category, setCategory] = useState<'TECHNICAL' | 'HR' | 'MIXED'>('MIXED');
  const [difficulty, setDifficulty] = useState<'ENTRY' | 'MID' | 'SENIOR'>('MID');
  const [questionCount, setQuestionCount] = useState(4);
  const [skillsInput, setSkillsInput] = useState(user.skills.join(', '));
  const [starting, setStarting] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);

  // Answer state
  const [answerDraft, setAnswerDraft] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<InterviewSession | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await apiRequest<{ sessions: InterviewSession[] }>('/interviews', { token });
      setSessions(res.sessions);
      if (res.sessions.length > 0 && !activeSession) {
        const first = res.sessions[0];
        setActiveSession(first);
        const firstUnanswered = first.questions.findIndex((q) => !q.userAnswer);
        setActiveQuestionIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to load interview sessions.'
      );
    } finally {
      setLoadingList(false);
    }
  }, [token, activeSession, onNotify]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  async function handleStartSession(e: FormEvent) {
    e.preventDefault();
    setBuilderError(null);

    const parsedSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setStarting(true);
    try {
      const res = await apiRequest<{ session: InterviewSession }>('/interviews/start', {
        method: 'POST',
        token,
        body: {
          jobRole: jobRole.trim() || user.targetRole,
          category,
          difficulty,
          questionCount,
          skills: parsedSkills,
        },
      });
      setSessions((prev) => [res.session, ...prev]);
      setActiveSession(res.session);
      setActiveQuestionIdx(0);
      setAnswerDraft('');
      setAnswerError(null);
      onNotify('success', 'Interview questions generated.');
      onDataChanged();
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to generate interview session.';
      setBuilderError(msg);
      onNotify('error', msg);
    } finally {
      setStarting(false);
    }
  }

  async function handleSubmitAnswer(e: FormEvent) {
    e.preventDefault();
    if (!activeSession) return;
    const currentQ = activeSession.questions[activeQuestionIdx];
    if (!currentQ) return;

    setAnswerError(null);
    if (answerDraft.trim().length < 10) {
      setAnswerError('Please write at least 10 characters so the AI can evaluate your response.');
      return;
    }

    setSubmittingAnswer(true);
    try {
      const res = await apiRequest<{ session: InterviewSession }>(
        `/interviews/${activeSession.id}/answer`,
        {
          method: 'POST',
          token,
          body: {
            questionId: currentQ.id,
            answer: answerDraft.trim(),
          },
        }
      );

      setActiveSession(res.session);
      setSessions((prev) =>
        prev.map((s) => (s.id === res.session.id ? res.session : s))
      );
      setAnswerDraft('');
      onNotify('success', 'Answer evaluated and saved.');
      onDataChanged();
    } catch (err) {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to evaluate answer.';
      setAnswerError(msg);
      onNotify('error', msg);
    } finally {
      setSubmittingAnswer(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/interviews/${deleteTarget.id}`, {
        method: 'DELETE',
        token,
      });
      const updated = sessions.filter((s) => s.id !== deleteTarget.id);
      setSessions(updated);
      if (activeSession?.id === deleteTarget.id) {
        setActiveSession(updated[0] ?? null);
        setActiveQuestionIdx(0);
      }
      setDeleteTarget(null);
      onNotify('success', 'Interview session deleted.');
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to delete session.'
      );
    } finally {
      setDeleting(false);
    }
  }

  const currentQuestion = activeSession?.questions[activeQuestionIdx] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          AI Interview Preparation
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate Technical and HR mock interviews tailored to your role, submit written
          answers, and receive structured AI coaching.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Session Builder & History */}
        <div className="space-y-6 lg:col-span-4">
          <form
            onSubmit={handleStartSession}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-700" />
              <h2 className="text-base font-semibold text-slate-900">
                New Interview Drill
              </h2>
            </div>

            {builderError && (
              <div
                role="alert"
                className="mt-4 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{builderError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBuilderError(null)}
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
                  htmlFor="int-role"
                  className="block text-xs font-medium text-slate-700"
                >
                  Target Role
                </label>
                <input
                  id="int-role"
                  type="text"
                  required
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700">Category</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {(['TECHNICAL', 'HR', 'MIXED'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        category === cat
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="int-difficulty"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Seniority
                  </label>
                  <select
                    id="int-difficulty"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as 'ENTRY' | 'MID' | 'SENIOR')
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    <option value="ENTRY">Entry</option>
                    <option value="MID">Mid-Level</option>
                    <option value="SENIOR">Senior</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="int-count"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Questions
                  </label>
                  <select
                    id="int-count"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    <option value={3}>3 Questions</option>
                    <option value={4}>4 Questions</option>
                    <option value={5}>5 Questions</option>
                    <option value={6}>6 Questions</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="int-skills"
                  className="block text-xs font-medium text-slate-700"
                >
                  Focus Skills (comma separated)
                </label>
                <input
                  id="int-skills"
                  type="text"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="Java, Spring Boot, MySQL, System Design"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <button
                type="submit"
                disabled={starting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {starting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Questions...
                  </>
                ) : (
                  'Generate Mock Interview'
                )}
              </button>
            </div>
          </form>

          {/* Session History */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Session History</h2>
            {loadingList ? (
              <div className="mt-4 space-y-2">
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : sessions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No interview sessions yet. Configure a drill above to begin practicing.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {sessions.map((s) => {
                  const answeredCount = s.questions.filter((q) => q.userAnswer).length;
                  const isActive = activeSession?.id === s.id;
                  return (
                    <li
                      key={s.id}
                      className={`flex items-center justify-between gap-2 py-3 ${
                        isActive ? 'bg-blue-50/60 -mx-3 px-3 rounded-lg' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSession(s);
                          const nextUnanswered = s.questions.findIndex((q) => !q.userAnswer);
                          setActiveQuestionIdx(nextUnanswered >= 0 ? nextUnanswered : 0);
                          setAnswerDraft('');
                          setAnswerError(null);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-sm font-medium text-slate-900">
                          {s.jobRole}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {s.category} · {answeredCount}/{s.questions.length} answered
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {s.overallScore !== null ? `${s.overallScore}%` : 'Open'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          aria-label={`Delete ${s.jobRole} session`}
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

        {/* Active Interview Workspace */}
        <div className="lg:col-span-8">
          {!activeSession || !currentQuestion ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Mic className="h-9 w-9 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Start or select an interview session
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Generate tailored Technical or HR questions on the left, submit your answers,
                and review AI-scored feedback with model answers.
              </p>
            </div>
          ) : (
            <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
              {/* Session Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {activeSession.category} · {activeSession.difficulty} ·{' '}
                    {activeSession.status === 'COMPLETED' ? 'Completed' : 'In Progress'}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {activeSession.jobRole}
                  </h2>
                </div>

                {activeSession.overallScore !== null && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-right">
                    <div className="text-xs text-slate-500">Session Score</div>
                    <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {activeSession.overallScore}/100
                    </div>
                  </div>
                )}
              </div>

              {/* Question Selector Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                {activeSession.questions.map((q, idx) => {
                  const isCurrent = idx === activeQuestionIdx;
                  const isAnswered = Boolean(q.userAnswer);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setActiveQuestionIdx(idx);
                        setAnswerDraft('');
                        setAnswerError(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isCurrent
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : isAnswered
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono tabular-nums">Q{idx + 1}</span>
                      <span>· {q.category}</span>
                      {isAnswered && !isCurrent && (
                        <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Current Question Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Question {activeQuestionIdx + 1} of {activeSession.questions.length} ·{' '}
                    {currentQuestion.category}
                  </span>
                  {currentQuestion.aiScore !== null && (
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Score: {currentQuestion.aiScore}/100
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-base font-semibold leading-relaxed text-slate-900">
                  {currentQuestion.questionText}
                </p>
              </div>

              {/* Either Answer Form or Evaluated Feedback */}
              {!currentQuestion.userAnswer ? (
                <form onSubmit={handleSubmitAnswer} className="space-y-4">
                  {answerError && (
                    <div
                      role="alert"
                      className="flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        <span>{answerError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAnswerError(null)}
                        className="rounded p-0.5 text-red-600 hover:bg-red-100"
                        aria-label="Dismiss error"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="interview-answer-input"
                        className="text-xs font-medium text-slate-700"
                      >
                        Your Answer
                      </label>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {answerDraft.trim().length} chars
                      </span>
                    </div>
                    <textarea
                      id="interview-answer-input"
                      rows={6}
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      placeholder="Structure your explanation clearly with concrete technical details, trade-offs, or STAR examples..."
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      Evaluated against {currentQuestion.expectedPoints.length} role criteria
                    </p>
                    <button
                      type="submit"
                      disabled={submittingAnswer}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {submittingAnswer ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Scoring Answer...
                        </>
                      ) : (
                        <>
                          Submit Answer
                          <Send className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500">Your Submitted Answer</h3>
                    <p className="mt-1.5 rounded-lg border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800">
                      {currentQuestion.userAnswer}
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">AI Evaluation</h3>
                      <span className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                        {currentQuestion.aiScore}/100
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {currentQuestion.aiFeedback}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-700">Strengths</h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                        {currentQuestion.strengths.map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-slate-700">Areas to Improve</h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                        {currentQuestion.improvements.map((imp, i) => (
                          <li key={i}>{imp}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {currentQuestion.suggestedAnswer && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <h4 className="text-xs font-semibold text-slate-700">
                        Model Reference Answer
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                        {currentQuestion.suggestedAnswer}
                      </p>
                    </div>
                  )}

                  {activeQuestionIdx < activeSession.questions.length - 1 && (
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveQuestionIdx((prev) => prev + 1);
                          setAnswerDraft('');
                          setAnswerError(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                      >
                        Next Question
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete interview session?"
        description={`This will permanently delete the "${deleteTarget?.jobRole ?? ''}" mock interview and all its recorded answers.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
