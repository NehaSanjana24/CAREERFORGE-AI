import React, { useState } from 'react';
import { CheckCircle2, Compass, Loader2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CareerAnalysisRecord, PreferredDuration } from '../../types/career';

interface CareerExplorerTabProps {
  analysis: CareerAnalysisRecord;
  recalibrating: boolean;
  onSelectPath: (careerPath: string, duration: PreferredDuration) => void;
}

const DURATION_OPTIONS: Array<{ value: PreferredDuration; label: string }> = [
  { value: '30_days', label: '30 Days' },
  { value: '60_days', label: '60 Days' },
  { value: '90_days', label: '90 Days' },
  { value: '6_months', label: '6 Months' },
  { value: '12_months', label: '12 Months' },
];

export const CareerExplorerTab: React.FC<CareerExplorerTabProps> = ({
  analysis,
  recalibrating,
  onSelectPath,
}) => {
  const report = analysis.careerPathsReport;
  const [chosenDuration, setChosenDuration] = useState<PreferredDuration>(
    analysis.preferredDuration || '90_days',
  );

  if (!report) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
        Career path recommendations are not available for this analysis.
      </div>
    );
  }

  const chartData = report.paths.map((p) => ({
    name: p.title.length > 22 ? `${p.title.slice(0, 21)}…` : p.title,
    compatibility: p.compatibilityScore,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-medium">
            <Compass className="h-4 w-4" />
            <span>Career Path Agent Comparison</span>
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            Recommended Career Trajectories
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">{report.comparisonSummary}</p>

          <div className="mt-5 pt-4 border-t border-slate-800">
            <label className="block text-xs font-medium text-slate-400 mb-2">
              Preparation Timeline for Path Selection
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setChosenDuration(d.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    chosenDuration === d.value
                      ? 'bg-violet-600 text-white'
                      : 'border border-slate-700 bg-[#070B14] text-slate-300 hover:text-white'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            Compatibility Score Comparison
          </h3>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ left: 0, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070B14',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="compatibility" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Career Path Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        {report.paths.map((cp) => {
          const isSelected = cp.title === analysis.selectedCareerPath;
          return (
            <div
              key={cp.id || cp.title}
              className={`rounded-xl border p-6 flex flex-col justify-between ${
                isSelected
                  ? 'border-violet-500/70 bg-[#10182C]'
                  : 'border-slate-800 bg-[#0D1424]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">{cp.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Difficulty: {cp.learningDifficulty}
                      <span aria-hidden="true"> · </span>
                      Prep: {cp.estimatedPreparationTime}
                      <span aria-hidden="true"> · </span>
                      {cp.skillCompatibilityRating}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-2xl font-bold text-cyan-300">
                      {cp.compatibilityScore}%
                    </p>
                    <p className="text-[11px] text-slate-400">Compatibility</p>
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-300 leading-relaxed">{cp.whyItMatches}</p>
                <p className="mt-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Scoring basis: </span>
                  {cp.compatibilityMethodology}
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 border-t border-slate-800/80 pt-4 text-xs">
                  <div>
                    <p className="font-semibold text-slate-300">Core Skills Required</p>
                    <p className="mt-1 text-slate-400 leading-relaxed">
                      {cp.coreSkillsRequired.join(' · ')}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-300">Required Qualifications</p>
                    <ul className="mt-1 space-y-1 text-slate-400">
                      {cp.requiredQualifications.slice(0, 3).map((q) => (
                        <li key={q}>· {q}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 text-xs">
                  <p className="font-semibold text-slate-300">Market Relevance &amp; Growth</p>
                  <p className="mt-1 text-slate-400">{cp.marketRelevanceNote}</p>
                  <p className="mt-1 text-cyan-300/90">
                    Growth tracks: {cp.growthOpportunities.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-4">
                {isSelected && analysis.preferredDuration === chosenDuration ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Active Roadmap Path
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">
                    Select to regenerate roadmap &amp; resources
                  </span>
                )}

                <button
                  type="button"
                  disabled={recalibrating}
                  onClick={() => onSelectPath(cp.title, chosenDuration)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSelected && analysis.preferredDuration === chosenDuration
                      ? 'border border-slate-700 bg-[#070B14] text-slate-200 hover:border-violet-500'
                      : 'bg-violet-600 text-white hover:bg-violet-500'
                  } disabled:opacity-60`}
                >
                  {recalibrating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isSelected ? 'Update Timeline' : 'Select This Path'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
