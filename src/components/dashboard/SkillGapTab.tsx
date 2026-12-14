import React, { useState } from 'react';
import { CheckSquare, Info, Square } from 'lucide-react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { CareerAnalysisRecord, SkillCategory } from '../../types/career';

interface SkillGapTabProps {
  analysis: CareerAnalysisRecord;
  onToggleSkill: (skillName: string) => void;
}

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  strong: 'Strong',
  intermediate: 'Intermediate',
  beginner: 'Beginner',
  missing: 'Missing',
};

export const SkillGapTab: React.FC<SkillGapTabProps> = ({ analysis, onToggleSkill }) => {
  const report = analysis.skillGapReport;
  const completedSkills = new Set(analysis.completedItems?.skills || []);
  const [filter, setFilter] = useState<'all' | SkillCategory>('all');

  if (!report) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
        Skill gap diagnostic is not available for this analysis.
      </div>
    );
  }

  const filteredSkills =
    filter === 'all' ? report.skills : report.skills.filter((s) => s.category === filter);

  const radarData = report.skills.slice(0, 8).map((s) => ({
    skill: s.skill.length > 14 ? `${s.skill.slice(0, 13)}…` : s.skill,
    Current: completedSkills.has(s.skill)
      ? Math.max(s.currentProficiency, s.requiredProficiency)
      : s.currentProficiency,
    Required: s.requiredProficiency,
  }));

  return (
    <div className="space-y-6">
      {/* Methodology & Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Skill Gap Profile: {report.targetRoleEvaluated}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Current Readiness:{' '}
                <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                  {report.readinessScore}%
                </span>{' '}
                · Overall Gap:{' '}
                <span className="font-mono tabular-nums text-violet-300 font-semibold">
                  {report.overallGapPercentage}%
                </span>
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#070B14] p-3.5 text-xs text-slate-300 leading-relaxed">
            <Info className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
            <div>
              <span className="font-semibold text-white">Scoring Methodology: </span>
              {report.methodologyExplanation}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
              <p className="text-xs text-emerald-400">Strong</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                {report.counts.strong}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
              <p className="text-xs text-cyan-400">Intermediate</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                {report.counts.intermediate}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
              <p className="text-xs text-amber-300">Beginner</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                {report.counts.beginner}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
              <p className="text-xs text-rose-400">Missing</p>
              <p className="mt-1 font-mono tabular-nums text-xl font-bold text-white">
                {report.counts.missing}
              </p>
            </div>
          </div>

          {report.transferableStrengths.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-800/80">
              <p className="text-xs font-semibold text-slate-300">Transferable Strengths</p>
              <p className="mt-1 text-xs text-slate-400">
                {report.transferableStrengths.join(' · ')}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            Current vs. Target Proficiency Radar
          </h3>
          <div className="mt-3 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#1E293B" />
                <PolarAngleAxis dataKey="skill" stroke="#94A3B8" fontSize={11} />
                <PolarRadiusAxis domain={[0, 100]} stroke="#475569" fontSize={10} />
                <Radar
                  name="Current"
                  dataKey="Current"
                  stroke="#06B6D4"
                  fill="#06B6D4"
                  fillOpacity={0.3}
                />
                <Radar
                  name="Required"
                  dataKey="Required"
                  stroke="#8B5CF6"
                  fill="#8B5CF6"
                  fillOpacity={0.2}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070B14',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Priority Matrix & Interactive Skill Checklist */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Skill Gap Priority Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Mark skills complete as you finish studying them to update your readiness tracker.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#070B14] p-1 border border-slate-800">
            {(['all', 'missing', 'beginner', 'intermediate', 'strong'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === cat
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cat === 'all' ? 'All Skills' : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Done</th>
                <th className="py-2.5 pr-4 font-medium">Skill &amp; Action</th>
                <th className="py-2.5 pr-4 font-medium">Category</th>
                <th className="py-2.5 pr-4 font-medium">Priority</th>
                <th className="py-2.5 pr-4 text-right font-medium">Current</th>
                <th className="py-2.5 pr-4 text-right font-medium">Target</th>
                <th className="py-2.5 text-right font-medium">Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSkills.map((sk) => {
                const isDone = completedSkills.has(sk.skill);
                return (
                  <tr key={sk.skill} className="hover:bg-[#111A2E]/60 transition-colors">
                    <td className="py-3.5 pr-3 align-top">
                      <button
                        type="button"
                        onClick={() => onToggleSkill(sk.skill)}
                        aria-label={`Mark ${sk.skill} as complete`}
                        className="text-slate-400 hover:text-cyan-300 transition-colors mt-0.5"
                      >
                        {isDone ? (
                          <CheckSquare className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 pr-4 align-top max-w-md">
                      <p
                        className={`font-medium ${
                          isDone ? 'text-slate-400 line-through' : 'text-white'
                        }`}
                      >
                        {sk.skill}
                      </p>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                        {sk.recommendation}
                      </p>
                      {sk.transferableFrom && (
                        <p className="mt-1 text-[11px] text-cyan-400">
                          Transferable from: {sk.transferableFrom}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 align-top whitespace-nowrap text-xs">
                      <span
                        className={
                          sk.category === 'strong'
                            ? 'text-emerald-400'
                            : sk.category === 'intermediate'
                              ? 'text-cyan-300'
                              : sk.category === 'beginner'
                                ? 'text-amber-300'
                                : 'text-rose-400'
                        }
                      >
                        {CATEGORY_LABELS[sk.category]}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 align-top whitespace-nowrap text-xs text-slate-300">
                      {sk.priority}
                    </td>
                    <td className="py-3.5 pr-4 align-top text-right font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                      {sk.currentProficiency}%
                    </td>
                    <td className="py-3.5 pr-4 align-top text-right font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                      {sk.requiredProficiency}%
                    </td>
                    <td className="py-3.5 align-top text-right font-mono tabular-nums text-xs font-semibold text-violet-300 whitespace-nowrap">
                      {isDone ? '0%' : `${sk.gapPercentage}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
