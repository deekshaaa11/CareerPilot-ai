import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Compass,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, ApiRequestError } from '../../lib/api';
import type { CareerRecommendation, UserProfile } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog';

interface CareerRoadmapViewProps {
  token: string;
  user: UserProfile;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

export function CareerRoadmapView({
  token,
  user,
  onNotify,
  onDataChanged,
}: CareerRoadmapViewProps) {
  const [roadmaps, setRoadmaps] = useState<CareerRecommendation[]>([]);
  const [selected, setSelected] = useState<CareerRecommendation | null>(null);
  const [loadingList, setLoadingList] = useState(true);

  const [careerGoal, setCareerGoal] = useState(user.targetRole);
  const [skillsInput, setSkillsInput] = useState(user.skills.join(', '));
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<CareerRecommendation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRoadmaps = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await apiRequest<{ recommendations: CareerRecommendation[] }>('/careers', {
        token,
      });
      setRoadmaps(res.recommendations);
      if (res.recommendations.length > 0 && !selected) {
        setSelected(res.recommendations[0]);
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to load career roadmaps.'
      );
    } finally {
      setLoadingList(false);
    }
  }, [token, selected, onNotify]);

  useEffect(() => {
    void loadRoadmaps();
  }, [loadRoadmaps]);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!careerGoal.trim()) {
      setError('Please enter a career goal or target job title.');
      return;
    }

    setGenerating(true);
    try {
      const res = await apiRequest<{ recommendation: CareerRecommendation }>(
        '/careers/recommend',
        {
          method: 'POST',
          token,
          body: {
            careerGoal: careerGoal.trim(),
            skills: parsedSkills,
          },
        }
      );
      setRoadmaps((prev) => [res.recommendation, ...prev]);
      setSelected(res.recommendation);
      onNotify('success', 'Career roadmap generated and saved.');
      onDataChanged();
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to generate career recommendation.';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setGenerating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/careers/${deleteTarget.id}`, {
        method: 'DELETE',
        token,
      });
      const updated = roadmaps.filter((r) => r.id !== deleteTarget.id);
      setRoadmaps(updated);
      if (selected?.id === deleteTarget.id) {
        setSelected(updated[0] ?? null);
      }
      setDeleteTarget(null);
      onNotify('success', 'Career roadmap deleted.');
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiRequestError ? err.message : 'Failed to delete roadmap.'
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          AI Career Recommendations & Roadmap
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Match your technical profile to suitable engineering roles, uncover skill gaps, and
          sequence a multi-phase learning plan.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form + Saved Roadmaps */}
        <div className="space-y-6 lg:col-span-4">
          <form
            onSubmit={handleGenerate}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Generate Career Plan
            </h2>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                <div className="flex items-start gap-2">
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
                  htmlFor="career-goal"
                  className="block text-xs font-medium text-slate-700"
                >
                  Career Goal / Target Role
                </label>
                <input
                  id="career-goal"
                  type="text"
                  required
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                  placeholder="e.g. Senior Java Backend Engineer"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="career-skills"
                  className="block text-xs font-medium text-slate-700"
                >
                  Current Skills (comma separated)
                </label>
                <textarea
                  id="career-skills"
                  rows={4}
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="Java, Spring Boot, MySQL, React, Docker"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <button
                type="submit"
                disabled={generating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Mapping Career Path...
                  </>
                ) : (
                  'Generate Career Roadmap'
                )}
              </button>
            </div>
          </form>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Saved Roadmaps</h2>
            {loadingList ? (
              <div className="mt-4 space-y-2">
                <div className="h-14 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : roadmaps.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No saved career roadmaps yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {roadmaps.map((item) => {
                  const isActive = selected?.id === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-2 py-3 ${
                        isActive ? 'bg-blue-50/60 -mx-3 px-3 rounded-lg' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-sm font-medium text-slate-900">
                          {item.careerGoal}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {item.recommendedRoles.length} roles · {item.learningRoadmap.length} phases
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                        aria-label={`Delete ${item.careerGoal}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Selected Roadmap Detail */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Compass className="h-9 w-9 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Generate a personalized career roadmap
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Enter your career goal and current skills to inspect matched engineering roles,
                prioritized skill gaps, and a phased learning sequence.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary */}
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <p className="text-xs font-medium text-slate-500">
                  Target Direction · {selected.careerGoal}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Strategic Career Assessment
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {selected.summary}
                </p>
              </section>

              {/* Recommended Roles */}
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Recommended Job Roles
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {selected.recommendedRoles.map((role, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="text-sm font-semibold text-slate-900">
                          {role.title}
                        </h4>
                        <span className="font-mono text-xs font-bold text-blue-700 tabular-nums shrink-0">
                          {role.matchScore}% match
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-slate-500">
                        {role.salaryRange}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {role.reasoning}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-600 font-mono">
                        {role.requiredSkills.map((sk, sIdx) => (
                          <span
                            key={sIdx}
                            className="rounded border border-slate-200 bg-white px-2 py-0.5"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Skill Gaps & Technologies to Learn */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <h3 className="text-base font-semibold text-slate-900">
                    Identified Skill Gaps
                  </h3>
                  <div className="mt-4 divide-y divide-slate-100">
                    {selected.skillGaps.map((gap, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900">
                            {gap.skill}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              gap.priority === 'HIGH'
                                ? 'text-red-700'
                                : gap.priority === 'MEDIUM'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                            }`}
                          >
                            Priority: {gap.priority}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {gap.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <h3 className="text-base font-semibold text-slate-900">
                    Technologies to Learn
                  </h3>
                  <div className="mt-4 divide-y divide-slate-100">
                    {selected.technologiesToLearn.map((tech, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900">
                            {tech.name}
                          </span>
                          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                            ~{tech.estimatedWeeks}w · {tech.category}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {tech.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Phased Learning Roadmap */}
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Personalized Learning Roadmap
                </h3>
                <div className="mt-4 divide-y divide-slate-200">
                  {selected.learningRoadmap.map((phase, idx) => (
                    <div key={idx} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-900">
                          <span className="mr-2 font-mono text-blue-700 tabular-nums">
                            0{idx + 1}.
                          </span>
                          {phase.phase}
                        </h4>
                        <span className="font-mono text-xs text-slate-500">
                          {phase.duration}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-600">
                        Focus: {phase.focus}
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-700">
                            Milestones
                          </div>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                            {phase.milestones.map((m, mIdx) => (
                              <li key={mIdx}>{m}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-700">
                            Study Topics & Resources
                          </div>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                            {phase.resources.map((r, rIdx) => (
                              <li key={rIdx}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete career roadmap?"
        description={`This will permanently remove the saved roadmap for "${deleteTarget?.careerGoal ?? ''}".`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
