import React, { useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Download,
  Info,
  Loader2,
  Square,
} from 'lucide-react';
import type { CareerAnalysisRecord, PreferredDuration } from '../../types/career';
import { exportRoadmapMarkdown } from '../../utils/pdfExport';

interface RoadmapTabProps {
  analysis: CareerAnalysisRecord;
  recalibrating: boolean;
  onChangeDuration: (duration: PreferredDuration) => void;
  onToggleMilestone: (milestoneId: string) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateWeeklyGoal: (hours: number) => void;
}

const DURATION_OPTIONS: Array<{ value: PreferredDuration; label: string }> = [
  { value: '30_days', label: '30 Days' },
  { value: '60_days', label: '60 Days' },
  { value: '90_days', label: '90 Days' },
  { value: '6_months', label: '6 Months' },
  { value: '12_months', label: '12 Months' },
];

export const RoadmapTab: React.FC<RoadmapTabProps> = ({
  analysis,
  recalibrating,
  onChangeDuration,
  onToggleMilestone,
  onToggleTask,
  onUpdateWeeklyGoal,
}) => {
  const roadmap = analysis.roadmapReport;
  const completedMilestones = new Set(analysis.completedItems?.milestones || []);
  const completedTasks = new Set(analysis.completedItems?.tasks || []);
  const weeklyGoalHours = analysis.completedItems?.weeklyGoalHours || 14;

  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState(0);
  const [goalInput, setGoalInput] = useState(String(weeklyGoalHours));

  if (!roadmap) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
        Learning roadmap has not been generated yet.
      </div>
    );
  }

  const totalMilestones = roadmap.phases.reduce((sum, p) => sum + p.milestones.length, 0);
  const totalTasks = roadmap.weeklyPlan.reduce((sum, w) => sum + w.tasks.length, 0);
  const totalCount = totalMilestones + totalTasks;
  const doneCount =
    completedMilestones.size +
    roadmap.weeklyPlan.reduce(
      (sum, w) => sum + w.tasks.filter((_, i) => completedTasks.has(`${w.id}-t-${i}`)).length,
      0,
    );
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const activePhase = roadmap.phases[selectedPhaseIdx] || roadmap.phases[0];

  return (
    <div className="space-y-6">
      {/* Header & Progress Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {roadmap.targetCareerPath} — 6-Phase Roadmap
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Timeline: {roadmap.selectedDurationLabel}
              <span aria-hidden="true"> · </span>
              Study Budget:{' '}
              <span className="font-mono tabular-nums text-slate-200">
                {roadmap.dailyHoursBudget}h/day
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1 rounded-lg bg-[#070B14] p-1 border border-slate-800">
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  disabled={recalibrating}
                  onClick={() => onChangeDuration(d.value)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    analysis.preferredDuration === d.value
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => exportRoadmapMarkdown(analysis)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export Roadmap (.md)
            </button>
          </div>
        </div>

        {recalibrating && (
          <div className="mt-4 flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Recalibrating phases and weekly tasks for new timeline...</span>
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-8">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">Overall Roadmap Completion</span>
              <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                {doneCount} / {totalCount} ({progressPct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="sm:col-span-4 flex items-center justify-end gap-2">
            <label className="text-xs text-slate-400 whitespace-nowrap">Weekly Goal (hrs):</label>
            <input
              type="number"
              min={1}
              max={80}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              onBlur={() => {
                const parsed = Number(goalInput);
                if (Number.isFinite(parsed) && parsed > 0) {
                  onUpdateWeeklyGoal(Math.min(80, Math.max(1, parsed)));
                }
              }}
              className="w-16 rounded-md border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono tabular-nums text-xs text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#070B14] p-3 text-xs text-slate-400">
          <Info className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
          <span>{roadmap.pacingDisclaimer}</span>
        </div>
      </div>

      {/* Interactive Phase Stepper + Details */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-2.5">
          {roadmap.phases.map((phase, idx) => {
            const phaseDone = phase.milestones.filter((m) =>
              completedMilestones.has(m.id),
            ).length;
            const isSelected = idx === selectedPhaseIdx;
            return (
              <button
                key={phase.phaseNumber}
                type="button"
                onClick={() => setSelectedPhaseIdx(idx)}
                className={`w-full text-left rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-violet-500/70 bg-[#10182C]'
                    : 'border-slate-800 bg-[#0D1424] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono tabular-nums text-cyan-400 font-semibold">
                    Phase 0{phase.phaseNumber}
                  </span>
                  <span className="text-slate-400">{phase.estimatedDuration}</span>
                </div>
                <p className="mt-1.5 font-display text-sm font-semibold text-white">
                  {phase.phaseTitle}
                </p>
                <p className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
                  {phaseDone} / {phase.milestones.length} milestones complete
                </p>
              </button>
            );
          })}
        </div>

        {activePhase && (
          <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0D1424] p-6 space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <p className="font-mono text-xs text-cyan-400">
                Phase 0{activePhase.phaseNumber} · {activePhase.estimatedDuration}
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-white">
                {activePhase.phaseTitle}
              </h3>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h4 className="text-xs font-semibold text-slate-300">Learning Objectives</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                  {activePhase.learningObjectives.map((obj) => (
                    <li key={obj}>· {obj}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-300">Topics to Cover</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-400">
                  {activePhase.topicsToCover.map((topic) => (
                    <li key={topic}>· {topic}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-300">Skills to Acquire</h4>
              <p className="mt-1.5 text-sm text-cyan-200">
                {activePhase.skillsToAcquire.join(' · ')}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-300">Practical Assignments</h4>
              <ul className="mt-2 space-y-2 text-sm text-slate-300">
                {activePhase.practicalAssignments.map((assign) => (
                  <li
                    key={assign}
                    className="rounded-lg border border-slate-800 bg-[#070B14] px-4 py-2.5"
                  >
                    {assign}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-300">Phase Milestones</h4>
              <div className="mt-2 space-y-2">
                {activePhase.milestones.map((m) => {
                  const done = completedMilestones.has(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onToggleMilestone(m.id)}
                      className="flex w-full items-start gap-3 rounded-lg border border-slate-800 bg-[#070B14] px-4 py-3 text-left hover:border-slate-700 transition-colors"
                    >
                      {done ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
                      )}
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            done ? 'text-slate-400 line-through' : 'text-white'
                          }`}
                        >
                          {m.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">{m.deliverable}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-800 pt-4">
              <h4 className="text-xs font-semibold text-slate-300">Completion Criteria</h4>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-400">
                {activePhase.completionCriteria.map((crit) => (
                  <li key={crit} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{crit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Weekly Tasks Checklist */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
        <h3 className="font-display text-lg font-semibold text-white">
          Weekly Execution Sprints
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Target Weekly Pace: <span className="font-mono tabular-nums">{weeklyGoalHours}h/week</span>
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {roadmap.weeklyPlan.map((wk) => (
            <div
              key={wk.id}
              className="rounded-xl border border-slate-800 bg-[#070B14] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-cyan-400">{wk.weekLabel}</p>
                  <p className="text-sm font-semibold text-white">{wk.focusArea}</p>
                </div>
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  ~{wk.estimatedHours}h
                </span>
              </div>
              <div className="space-y-2">
                {wk.tasks.map((task, idx) => {
                  const taskId = `${wk.id}-t-${idx}`;
                  const done = completedTasks.has(taskId);
                  return (
                    <button
                      key={taskId}
                      type="button"
                      onClick={() => onToggleTask(taskId)}
                      className="flex w-full items-start gap-2.5 text-left text-xs text-slate-300 hover:text-white transition-colors"
                    >
                      {done ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
                      )}
                      <span className={done ? 'line-through text-slate-500' : ''}>{task}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
