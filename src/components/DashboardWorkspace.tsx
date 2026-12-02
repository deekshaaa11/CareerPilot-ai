import { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  User,
  X,
} from 'lucide-react';
import { apiRequest, ApiRequestError } from '../lib/api';
import type { DashboardData, UserProfile, WorkspaceTab } from '../types';
import { CareerRoadmapView } from './views/CareerRoadmapView';
import { InterviewPrepView } from './views/InterviewPrepView';
import { OverviewView } from './views/OverviewView';
import { ProfileView } from './views/ProfileView';
import { ResumeAnalyzerView } from './views/ResumeAnalyzerView';

interface DashboardWorkspaceProps {
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Analyzer', icon: FileText },
  { id: 'interview', label: 'Interview Prep', icon: Mic },
  { id: 'career', label: 'Career Roadmap', icon: Compass },
  { id: 'profile', label: 'Profile Settings', icon: User },
];

export function DashboardWorkspace({
  token,
  user,
  onUserUpdated,
  onLogout,
  onNotify,
}: DashboardWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(true);
  const [dashError, setDashError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    setLoadingDash(true);
    setDashError(null);
    try {
      const data = await apiRequest<DashboardData>('/dashboard', { token });
      setDashboard(data);
    } catch (err) {
      setDashError(
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to load dashboard metrics.'
      );
    } finally {
      setLoadingDash(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  function selectTab(tab: WorkspaceTab) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 lg:flex">
        <div className="flex h-16 items-center border-b border-slate-800 px-6">
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
            CareerPilot AI
          </span>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 px-2">
            <div className="truncate text-sm font-medium text-white">{user.fullName}</div>
            <div className="truncate text-xs text-slate-400">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex w-[260px] flex-col bg-slate-900 text-slate-100">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <span className="text-base font-bold tracking-tight text-white">
                CareerPilot AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">Workspace</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => selectTab('resume')}
              className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              New Resume Audit
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-6 lg:p-8">
          {activeTab === 'overview' && (
            <OverviewView
              user={user}
              dashboard={dashboard}
              loading={loadingDash}
              error={dashError}
              onRefresh={() => void fetchDashboard()}
              onNavigate={selectTab}
            />
          )}

          {activeTab === 'resume' && (
            <ResumeAnalyzerView
              token={token}
              user={user}
              onNotify={onNotify}
              onDataChanged={() => void fetchDashboard()}
            />
          )}

          {activeTab === 'interview' && (
            <InterviewPrepView
              token={token}
              user={user}
              onNotify={onNotify}
              onDataChanged={() => void fetchDashboard()}
            />
          )}

          {activeTab === 'career' && (
            <CareerRoadmapView
              token={token}
              user={user}
              onNotify={onNotify}
              onDataChanged={() => void fetchDashboard()}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              token={token}
              user={user}
              onUserUpdated={onUserUpdated}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
