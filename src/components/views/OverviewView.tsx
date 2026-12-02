import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Compass,
  FileText,
  Mic,
  RefreshCw,
} from 'lucide-react';
import type { DashboardData, UserProfile, WorkspaceTab } from '../../types';

interface OverviewViewProps {
  user: UserProfile;
  dashboard: DashboardData | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

function formatDateShort(iso: string): string {
  const date = new Date(iso.includes('T') ? iso : `${iso}Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function ScoreTrendChart({
  resumes,
  interviews,
}: {
  resumes: DashboardData['recentResumes'];
  interviews: DashboardData['recentInterviews'];
}) {
  const points = [
    ...resumes.map((r) => ({
      label: formatDateShort(r.createdAt),
      score: r.overallScore,
      kind: 'Resume' as const,
      title: r.fileName,
      ts: new Date(r.createdAt).getTime() || r.id,
    })),
    ...interviews
      .filter((i) => typeof i.overallScore === 'number')
      .map((i) => ({
        label: formatDateShort(i.createdAt),
        score: i.overallScore as number,
        kind: 'Interview' as const,
        title: i.jobRole,
        ts: new Date(i.createdAt).getTime() || i.id,
      })),
  ]
    .sort((a, b) => a.ts - b.ts)
    .slice(-10);

  if (points.length === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-6 text-center">
        <BarChart3 className="h-7 w-7 text-slate-400" />
        <p className="mt-2 text-sm font-medium text-slate-700">
          No performance scores recorded yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Analyze a PDF resume or complete an interview session to plot your progression.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + ((100 - pt.score) / 100) * plotH;
    return { ...pt, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full min-w-[460px]"
        role="img"
        aria-label="Resume and interview score progression chart"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padTop + ((100 - tick) / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={polylinePoints}
          />
        )}

        {coords.map((pt, idx) => (
          <g key={`${pt.kind}-${idx}`}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={5}
              fill={pt.kind === 'Resume' ? '#1D4ED8' : '#0F766E'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text
              x={pt.x}
              y={pt.y - 10}
              textAnchor="middle"
              className="fill-slate-700 font-mono text-[10px] font-semibold"
            >
              {pt.score}
            </text>
            <text
              x={pt.x}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[10px]"
            >
              {pt.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-2 flex items-center gap-6 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-700" />
          Resume Audit Score
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-700" />
          Mock Interview Score
        </span>
      </div>
    </div>
  );
}

export function OverviewView({
  user,
  dashboard,
  loading,
  error,
  onRefresh,
  onNavigate,
}: OverviewViewProps) {
  if (loading && !dashboard) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
      </div>
    );
  }

  const stats = dashboard?.stats ?? {
    totalResumes: 0,
    avgResumeScore: null,
    totalInterviews: 0,
    completedInterviews: 0,
    avgInterviewScore: null,
    totalRoadmaps: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Target Role: <span className="font-medium text-slate-900">{user.targetRole}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{user.skills.length} tracked profile skills</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Stats
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* 4-column metric grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resume Analyses</span>
            <FileText className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {stats.avgResumeScore !== null ? `${stats.avgResumeScore}%` : '—'}
            </span>
            <span className="text-xs text-slate-500">avg score</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {stats.totalResumes} {stats.totalResumes === 1 ? 'document' : 'documents'} audited
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Interview Prep</span>
            <Mic className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {stats.avgInterviewScore !== null ? `${stats.avgInterviewScore}%` : '—'}
            </span>
            <span className="text-xs text-slate-500">avg score</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {stats.completedInterviews} of {stats.totalInterviews} sessions completed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Career Roadmaps</span>
            <Compass className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {stats.totalRoadmaps}
            </span>
            <span className="text-xs text-slate-500">saved plans</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 truncate">
            {dashboard?.latestCareer?.recommendedRoles?.[0]?.title
              ? `Top match: ${dashboard.latestCareer.recommendedRoles[0].title}`
              : 'Generate a role recommendation'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Profile Readiness</span>
            <Briefcase className="h-4 w-4 text-slate-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {user.skills.length}
            </span>
            <span className="text-xs text-slate-500">listed skills</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {user.experienceYears} {user.experienceYears === 1 ? 'year' : 'years'} experience
          </p>
        </div>
      </div>

      {/* Main Chart + Recommended Career Paths */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Score Progression Ledger
              </h2>
              <p className="text-xs text-slate-500">
                Chronological resume audit and mock interview scores
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                Analyze Resume
              </button>
              <button
                type="button"
                onClick={() => onNavigate('interview')}
                className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                Start Interview
              </button>
            </div>
          </div>

          <div className="mt-5">
            <ScoreTrendChart
              resumes={dashboard?.recentResumes ?? []}
              interviews={dashboard?.recentInterviews ?? []}
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recommended Roles
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Open advisor
            </button>
          </div>

          {dashboard?.latestCareer && dashboard.latestCareer.recommendedRoles.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {dashboard.latestCareer.recommendedRoles.slice(0, 3).map((role, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {role.title}
                    </span>
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                      {role.matchScore}% match
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{role.salaryRange}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
              <p className="text-sm font-medium text-slate-700">No career roadmap yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Generate role matches and a learning sequence based on your skills.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('career')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                Generate Roadmap
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* History Tables + Recent Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Resume & Interview History
            </h2>
          </div>

          {(dashboard?.recentResumes.length ?? 0) === 0 &&
          (dashboard?.recentInterviews.length ?? 0) === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <p className="text-sm font-medium text-slate-700">
                Your preparation history is empty
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Upload a PDF resume or begin a mock interview session to see your records here.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('resume')}
                  className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                >
                  Upload First Resume
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('interview')}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Start Mock Interview
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Activity</th>
                    <th className="py-2.5 pr-4">Target / Category</th>
                    <th className="py-2.5 pr-4 text-right">Score</th>
                    <th className="py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard?.recentResumes.slice(0, 4).map((r) => (
                    <tr
                      key={`res-${r.id}`}
                      onClick={() => onNavigate('resume')}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="py-2.5 pr-4 font-medium text-slate-900">
                        Resume · {r.fileName}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{r.targetRole}</td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {r.overallScore}/100
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {formatDateShort(r.createdAt)}
                      </td>
                    </tr>
                  ))}
                  {dashboard?.recentInterviews.slice(0, 4).map((i) => (
                    <tr
                      key={`int-${i.id}`}
                      onClick={() => onNavigate('interview')}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="py-2.5 pr-4 font-medium text-slate-900">
                        Interview · {i.jobRole}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {i.category} · {i.status === 'COMPLETED' ? 'Completed' : 'In Progress'}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {i.overallScore !== null ? `${i.overallScore}/100` : 'Pending'}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {formatDateShort(i.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">Recent Activities</h2>
          {(dashboard?.recentActivities.length ?? 0) === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No recorded activities yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {dashboard?.recentActivities.slice(0, 6).map((act) => (
                <li key={act.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-900">{act.title}</span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {formatDateShort(act.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {act.activityType} · {act.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
