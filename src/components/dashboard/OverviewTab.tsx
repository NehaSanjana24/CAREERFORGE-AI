import React from 'react';
import {
  CheckCircle2,
  Compass,
  FileCheck2,
  GitBranch,
  Layers,
  ShieldCheck,
  Target,
} from 'lucide-react';
import type { CareerAnalysisRecord } from '../../types/career';

interface OverviewTabProps {
  analysis: CareerAnalysisRecord;
  onNavigateTab: (
    tab:
      | 'overview'
      | 'resume'
      | 'skill_gap'
      | 'career_paths'
      | 'roadmap'
      | 'resources'
      | 'assistant',
  ) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ analysis, onNavigateTab }) => {
  const profile = analysis.profile;
  const resumeIntel = analysis.resumeIntelligence;
  const skillGap = analysis.skillGapReport;
  const careerPaths = analysis.careerPathsReport;
  const roadmap = analysis.roadmapReport;
  const coordinator = analysis.coordinatorReport;
  const completed = analysis.completedItems;

  // Profile completion calculation
  const profileChecks = [
    Boolean(profile?.fullName),
    Boolean(profile?.educationLevel),
    Boolean(profile?.experienceLevel),
    Boolean(profile?.careerGoals),
    Boolean(profile?.preferredDomains && profile.preferredDomains.length > 0),
    Boolean(profile?.extractedResume && profile.extractedResume.technicalSkills.length > 0),
  ];
  const profileCompletionPct = Math.round(
    (profileChecks.filter(Boolean).length / profileChecks.length) * 100,
  );

  // Roadmap completion calculation
  const totalMilestones =
    roadmap?.phases.reduce((acc, p) => acc + p.milestones.length, 0) || 0;
  const totalWeeklyTasks =
    roadmap?.weeklyPlan.reduce((acc, w) => acc + w.tasks.length, 0) || 0;
  const totalTrackable = totalMilestones + totalWeeklyTasks;
  const doneTrackable =
    (completed?.milestones?.length || 0) + (completed?.tasks?.length || 0);
  const roadmapProgressPct =
    totalTrackable > 0 ? Math.round((doneTrackable / totalTrackable) * 100) : 0;

  const totalIdentifiedSkills =
    (profile?.extractedResume?.technicalSkills.length || 0) +
    (profile?.extractedResume?.softSkills.length || 0);

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Career Readiness</span>
            <Target className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-white">
            {skillGap?.readinessScore ?? 0}%
          </p>
          <p className="mt-1.5 text-xs text-slate-400 truncate">
            Target: {analysis.selectedCareerPath || skillGap?.targetRoleEvaluated || 'Not set'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Profile Completion</span>
            <FileCheck2 className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-white">
            {profileCompletionPct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            <span className="font-mono tabular-nums">{totalIdentifiedSkills}</span> extracted skills
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">
              {profile?.dailyLearningHours ?? 2}h/day
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Missing &amp; Beginner Skills</span>
            <Layers className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-white">
            {(skillGap?.counts.missing ?? 0) + (skillGap?.counts.beginner ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            <span className="font-mono tabular-nums">{skillGap?.counts.missing ?? 0}</span> missing
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">{skillGap?.counts.beginner ?? 0}</span>{' '}
            beginner
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Roadmap Progress</span>
            <GitBranch className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-bold text-white">
            {roadmapProgressPct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            <span className="font-mono tabular-nums">{doneTrackable}</span> of{' '}
            <span className="font-mono tabular-nums">{totalTrackable}</span> items completed
          </p>
        </div>
      </div>

      {/* Coordinator Strategy & Next Steps */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-violet-400" />
              <h2 className="font-display text-lg font-semibold text-white">
                Coordinator Agent Strategy Synthesis
              </h2>
            </div>
            <span className="text-xs font-medium text-emerald-400 whitespace-nowrap">
              {coordinator?.validationStatus || 'Validated'}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {coordinator?.executiveStrategy || resumeIntel?.candidateSummary}
          </p>

          {coordinator && coordinator.immediateNextSteps.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-semibold text-slate-400">Immediate Next Actions</h3>
              <ul className="mt-3 space-y-2.5">
                {coordinator.immediateNextSteps.map((step, i) => (
                  <li key={step} className="flex items-start gap-3 text-sm text-slate-200">
                    <span className="font-mono tabular-nums text-xs font-semibold text-cyan-400 mt-0.5">
                      0{i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => onNavigateTab('roadmap')}
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors"
            >
              Open Personalized Roadmap
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('skill_gap')}
              className="rounded-lg border border-slate-700 bg-[#070B14] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors"
            >
              Inspect Skill Gaps
            </button>
          </div>
        </div>

        {/* Recommended Career Paths Summary */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-cyan-400" />
              <h2 className="font-display text-lg font-semibold text-white">
                Recommended Career Paths
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('career_paths')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
            >
              Compare All →
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-800/80">
            {careerPaths?.paths.map((cp) => {
              const isSelected = cp.title === analysis.selectedCareerPath;
              return (
                <div key={cp.id || cp.title} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-white truncate">{cp.title}</p>
                    <span className="font-mono tabular-nums text-sm font-semibold text-cyan-300 shrink-0">
                      {cp.compatibilityScore}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {isSelected ? 'Active Roadmap Path' : 'Recommended Alternative'}
                    <span aria-hidden="true"> · </span>
                    Prep: {cp.estimatedPreparationTime}
                    <span aria-hidden="true"> · </span>
                    Difficulty: {cp.learningDifficulty}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Consistency Audit & Multi-Agent Trace */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            Coordinator Validation &amp; Conflict Resolution
          </h3>
          <div className="mt-4 space-y-3">
            {coordinator?.consistencyChecks.map((chk) => (
              <div
                key={chk.check}
                className="flex items-start justify-between gap-4 border-b border-slate-800/60 pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-slate-200">{chk.check}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{chk.detail}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {chk.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            Multi-Agent Execution Log
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2 font-medium">Agent</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Runtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {analysis.agentTrace.map((entry) => (
                  <tr key={entry.agentId}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-200">{entry.agentName}</p>
                      <p className="text-[11px] text-slate-400">{entry.summary}</p>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={
                          entry.status === 'completed'
                            ? 'text-emerald-400'
                            : entry.status === 'failed'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {entry.durationMs !== undefined
                        ? `${(entry.durationMs / 1000).toFixed(2)}s`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
