import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Compass,
  Download,
  FileText,
  GitBranch,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { AgentPipelineRunner } from '../components/AgentPipelineRunner';
import { CareerAssistantTab } from '../components/dashboard/CareerAssistantTab';
import { CareerExplorerTab } from '../components/dashboard/CareerExplorerTab';
import { OverviewTab } from '../components/dashboard/OverviewTab';
import { ResourceLibraryTab } from '../components/dashboard/ResourceLibraryTab';
import { ResumeIntelligenceTab } from '../components/dashboard/ResumeIntelligenceTab';
import { RoadmapTab } from '../components/dashboard/RoadmapTab';
import { SkillGapTab } from '../components/dashboard/SkillGapTab';
import { useAuth } from '../context/AuthContext';
import type {
  AgentTraceEntry,
  CareerAnalysisRecord,
  CompletedItemsState,
  PreferredDuration,
  UserCareerProfileInput,
} from '../types/career';
import { exportCareerReportPdf } from '../utils/pdfExport';
import { runSseAnalysisStream } from '../utils/sseClient';

type DashboardSection =
  | 'overview'
  | 'resume'
  | 'skill_gap'
  | 'career_paths'
  | 'roadmap'
  | 'resources'
  | 'assistant';

const DEFAULT_AVATAR = '/src/assets/images/avatar_default_member_1797239764497.jpg';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Intelligence', icon: FileText },
  { id: 'skill_gap', label: 'Skill Gap Matrix', icon: Target },
  { id: 'career_paths', label: 'Career Explorer', icon: Compass },
  { id: 'roadmap', label: 'Roadmap', icon: GitBranch },
  { id: 'resources', label: 'Resource Library', icon: BookOpen },
  { id: 'assistant', label: 'AI Career Assistant', icon: MessageSquare },
];

export const DashboardPage: React.FC = () => {
  const { user, signOut, authFetch, getAuthToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [analyses, setAnalyses] = useState<CareerAnalysisRecord[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<CareerAnalysisRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [recalibrating, setRecalibrating] = useState(false);
  const [liveTrace, setLiveTrace] = useState<AgentTraceEntry[] | null>(null);

  // Profile Editor Drawer State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState<UserCareerProfileInput | null>(null);

  const loadAnalyses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/analyses');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load saved analyses.');
      }
      const list = (data.analyses || []) as CareerAnalysisRecord[];
      setAnalyses(list);

      const requestedId = Number(searchParams.get('analysisId'));
      const matched =
        (requestedId ? list.find((a) => a.id === requestedId) : null) || list[0] || null;
      setActiveAnalysis(matched);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, searchParams]);

  useEffect(() => {
    loadAnalyses();
  }, [loadAnalyses]);

  const persistProgress = async (nextCompleted: CompletedItemsState) => {
    if (!activeAnalysis) return;
    setActiveAnalysis({ ...activeAnalysis, completedItems: nextCompleted });
    try {
      await authFetch(`/api/analyses/${activeAnalysis.id}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ completedItems: nextCompleted }),
      });
    } catch (err) {
      console.error('Failed to save progress:', err);
    }
  };

  const toggleInArray = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const handleToggleSkill = (skillName: string) => {
    if (!activeAnalysis) return;
    const curr = activeAnalysis.completedItems;
    persistProgress({
      ...curr,
      skills: toggleInArray(curr.skills || [], skillName),
    });
  };

  const handleToggleMilestone = (milestoneId: string) => {
    if (!activeAnalysis) return;
    const curr = activeAnalysis.completedItems;
    persistProgress({
      ...curr,
      milestones: toggleInArray(curr.milestones || [], milestoneId),
    });
  };

  const handleToggleTask = (taskId: string) => {
    if (!activeAnalysis) return;
    const curr = activeAnalysis.completedItems;
    persistProgress({
      ...curr,
      tasks: toggleInArray(curr.tasks || [], taskId),
    });
  };

  const handleToggleBookmark = (resourceId: string) => {
    if (!activeAnalysis) return;
    const curr = activeAnalysis.completedItems;
    persistProgress({
      ...curr,
      bookmarkedResources: toggleInArray(curr.bookmarkedResources || [], resourceId),
    });
  };

  const handleUpdateWeeklyGoal = (hours: number) => {
    if (!activeAnalysis) return;
    const curr = activeAnalysis.completedItems;
    persistProgress({ ...curr, weeklyGoalHours: hours });
  };

  const handleSelectPath = async (careerPath: string, duration: PreferredDuration) => {
    if (!activeAnalysis) return;
    setRecalibrating(true);
    setError(null);
    setLiveTrace([]);
    try {
      const token = await getAuthToken();
      const updated = await runSseAnalysisStream({
        url: `/api/analyses/${activeAnalysis.id}/select-path`,
        token,
        body: { careerPath, preferredDuration: duration },
        onProgress: (trace) => setLiveTrace(trace),
      });
      setActiveAnalysis(updated);
      setAnalyses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setLiveTrace(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update career path.');
    } finally {
      setRecalibrating(false);
    }
  };

  const handleRegenerate = async (overrideProfile?: UserCareerProfileInput) => {
    if (!activeAnalysis) return;
    setRecalibrating(true);
    setEditingProfile(false);
    setError(null);
    setLiveTrace([]);
    try {
      const token = await getAuthToken();
      const updated = await runSseAnalysisStream({
        url: `/api/analyses/${activeAnalysis.id}/regenerate`,
        token,
        body: overrideProfile ? { profile: overrideProfile } : {},
        onProgress: (trace) => setLiveTrace(trace),
      });
      setActiveAnalysis(updated);
      setAnalyses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setLiveTrace(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate recommendations.');
    } finally {
      setRecalibrating(false);
    }
  };

  const handleDeleteAnalysis = async (id: number) => {
    try {
      const res = await authFetch(`/api/analyses/${id}`, { method: 'DELETE' });
      if (!res.ok) return;
      const nextList = analyses.filter((a) => a.id !== id);
      setAnalyses(nextList);
      if (activeAnalysis?.id === id) {
        setActiveAnalysis(nextList[0] || null);
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const openProfileEditor = () => {
    if (!activeAnalysis?.profile) return;
    setProfileDraft({
      ...activeAnalysis.profile,
      preferredDuration: activeAnalysis.preferredDuration,
    });
    setEditingProfile(true);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col lg:border-r lg:border-slate-800/80 bg-[#090E1A] shrink-0">
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <Link to="/" className="font-display text-base font-bold tracking-tight text-white">
            CAREERFORGE AI
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-violet-600/20 text-white border border-violet-500/40'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {/* Saved Reports Switcher */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 px-1">
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-xs font-semibold text-slate-400">Saved Reports</span>
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </Link>
            </div>
            <div className="space-y-1">
              {analyses.map((a) => {
                const isCurrent = activeAnalysis?.id === a.id;
                return (
                  <div
                    key={a.id}
                    className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      isCurrent
                        ? 'bg-[#111A2E] text-white'
                        : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAnalysis(a);
                        setSearchParams({ analysisId: String(a.id) });
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate font-medium">
                        {a.selectedCareerPath || a.profile?.title || `Report #${a.id}`}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(a.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnalysis(a.id)}
                      aria-label="Delete saved report"
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition-opacity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </nav>

        {/* User Profile Footer */}
        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center gap-3">
            <img
              src={user?.photoURL || DEFAULT_AVATAR}
              alt={user?.displayName || 'Account avatar'}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR;
              }}
              className="h-9 w-9 rounded-full object-cover border border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {user?.displayName || user?.email}
              </p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/');
              }}
              aria-label="Sign out"
              className="rounded-md p-1.5 text-slate-400 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-[#090E1A] border-r border-slate-800 flex flex-col p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-display text-base font-bold text-white">CAREERFORGE AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-1 flex-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      activeTab === item.id
                        ? 'bg-violet-600/20 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb & Primary Action Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md px-5 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-md p-1.5 text-slate-300 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-700 hidden sm:inline">/</span>
              <span className="font-medium text-white truncate">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeAnalysis && (
              <>
                <button
                  type="button"
                  onClick={openProfileEditor}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Edit Profile
                </button>
                <button
                  type="button"
                  disabled={recalibrating}
                  onClick={() => handleRegenerate()}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400 transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${recalibrating ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
                <button
                  type="button"
                  onClick={() => exportCareerReportPdf(activeAnalysis)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </>
            )}
            <Link
              to="/onboarding"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-400 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              New Analysis
            </Link>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {liveTrace && liveTrace.length > 0 && (
            <AgentPipelineRunner
              trace={liveTrace}
              title="Recalibrating Multi-Agent Strategy"
            />
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
              <p className="mt-3 text-sm">Loading your career intelligence workspace...</p>
            </div>
          ) : !activeAnalysis ? (
            <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-12 text-center">
              <h1 className="font-display text-2xl font-bold text-white">
                No career analyses saved yet
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                Upload your resume or enter your profile details to launch the 5-agent analysis
                pipeline and generate your personalized roadmap.
              </p>
              <Link
                to="/onboarding"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Start First Career Analysis
              </Link>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab analysis={activeAnalysis} onNavigateTab={setActiveTab} />
              )}
              {activeTab === 'resume' && <ResumeIntelligenceTab analysis={activeAnalysis} />}
              {activeTab === 'skill_gap' && (
                <SkillGapTab analysis={activeAnalysis} onToggleSkill={handleToggleSkill} />
              )}
              {activeTab === 'career_paths' && (
                <CareerExplorerTab
                  analysis={activeAnalysis}
                  recalibrating={recalibrating}
                  onSelectPath={handleSelectPath}
                />
              )}
              {activeTab === 'roadmap' && (
                <RoadmapTab
                  analysis={activeAnalysis}
                  recalibrating={recalibrating}
                  onChangeDuration={(dur) =>
                    handleSelectPath(activeAnalysis.selectedCareerPath || 'Target Role', dur)
                  }
                  onToggleMilestone={handleToggleMilestone}
                  onToggleTask={handleToggleTask}
                  onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
                />
              )}
              {activeTab === 'resources' && (
                <ResourceLibraryTab
                  analysis={activeAnalysis}
                  onToggleBookmark={handleToggleBookmark}
                />
              )}
              {activeTab === 'assistant' && <CareerAssistantTab analysis={activeAnalysis} />}
            </>
          )}
        </main>
      </div>

      {/* Editable Profile Modal */}
      {editingProfile && profileDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-800 bg-[#0D1424] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                Edit Career Profile &amp; Regenerate
              </h3>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Target Career Goals
                </label>
                <textarea
                  rows={3}
                  value={profileDraft.careerGoals}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, careerGoals: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Daily Learning Hours
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={profileDraft.dailyLearningHours}
                    onChange={(e) =>
                      setProfileDraft({
                        ...profileDraft,
                        dailyLearningHours: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono tabular-nums text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Location / Job Market
                  </label>
                  <input
                    type="text"
                    value={profileDraft.locationMarket}
                    onChange={(e) =>
                      setProfileDraft({ ...profileDraft, locationMarket: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleRegenerate(profileDraft)}
                className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                Save &amp; Regenerate All Agents
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
