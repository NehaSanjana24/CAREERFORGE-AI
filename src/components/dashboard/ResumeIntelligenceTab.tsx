import React from 'react';
import { AlertTriangle, CheckCircle2, FileText, Info } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CareerAnalysisRecord } from '../../types/career';

interface ResumeIntelligenceTabProps {
  analysis: CareerAnalysisRecord;
}

const PROFICIENCY_SCORE: Record<string, number> = {
  Beginner: 25,
  Intermediate: 55,
  Advanced: 80,
  Expert: 95,
};

export const ResumeIntelligenceTab: React.FC<ResumeIntelligenceTabProps> = ({ analysis }) => {
  const resumeIntel = analysis.resumeIntelligence;
  const extracted = analysis.profile?.extractedResume;

  if (!resumeIntel) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
        Resume intelligence report is not available for this analysis.
      </div>
    );
  }

  const skillChartData = (extracted?.technicalSkills || []).slice(0, 10).map((s) => ({
    name: s.name.length > 14 ? `${s.name.slice(0, 13)}…` : s.name,
    level: PROFICIENCY_SCORE[s.proficiency] ?? 50,
    proficiencyLabel: s.proficiency,
  }));

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-medium">
              <FileText className="h-4 w-4" />
              <span>
                {analysis.profile?.resumeFileName
                  ? `Source Document: ${analysis.profile.resumeFileName}`
                  : 'Source: Manual Profile Input'}
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-white">
              {extracted?.fullName || analysis.profile?.fullName || 'Candidate Profile'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {resumeIntel.candidateSummary}
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="text-xs text-slate-400">Estimated Experience</p>
            <p className="mt-1 font-mono tabular-nums text-base font-semibold text-white">
              {resumeIntel.experienceYearsEstimate}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              <span className="font-mono tabular-nums">{resumeIntel.totalTechnicalSkills}</span>{' '}
              technical ·{' '}
              <span className="font-mono tabular-nums">{resumeIntel.totalSoftSkills}</span> soft
              skills
            </p>
          </div>
        </div>
      </div>

      {/* Skills Visualization + ATS Compatibility */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            Extracted Technical Skills Proficiency
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Mapped strictly from stated resume evidence or user-confirmed proficiencies.
          </p>
          {skillChartData.length > 0 ? (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillChartData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} stroke="#64748B" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={100}
                    stroke="#94A3B8"
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070B14',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="level" fill="#06B6D4" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-slate-800 bg-[#070B14] p-6 text-center text-xs text-slate-400">
              No technical skills were listed on the profile yet.
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1424] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-base font-semibold text-white">
                ATS Compatibility Analysis
              </h3>
              <span
                className={`text-xs font-semibold ${
                  resumeIntel.atsCompatibilityAnalysis.estimatedAlignmentBand === 'Strong'
                    ? 'text-emerald-400'
                    : resumeIntel.atsCompatibilityAnalysis.estimatedAlignmentBand === 'Moderate'
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                Alignment: {resumeIntel.atsCompatibilityAnalysis.estimatedAlignmentBand}
              </span>
            </div>

            <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#070B14] p-3 text-xs text-slate-400">
              <Info className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
              <span>{resumeIntel.atsCompatibilityAnalysis.disclaimer}</span>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-slate-300">Formatting &amp; Structure</h4>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                  {resumeIntel.atsCompatibilityAnalysis.formattingFindings.map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-300">Keyword Alignment</h4>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                  {resumeIntel.atsCompatibilityAnalysis.keywordAlignmentFindings.map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-800/80 pt-3">
            <h4 className="text-xs font-semibold text-cyan-300">Actionable ATS Fixes</h4>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
              {resumeIntel.atsCompatibilityAnalysis.actionableFixes.map((fix) => (
                <li key={fix}>· {fix}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Strengths, Improvements, and Missing Info */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <h3 className="font-display text-base font-semibold text-white">Resume Strengths</h3>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
            {resumeIntel.strengths.map((s) => (
              <li key={s} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <h3 className="font-display text-base font-semibold text-white">
            Improvement Suggestions
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
            {resumeIntel.improvementSuggestions.map((imp) => (
              <li key={imp} className="flex items-start gap-2.5">
                <span className="font-mono text-xs text-violet-400 mt-0.5">→</span>
                <span>{imp}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <h3 className="font-display text-base font-semibold text-white">
            Missing / Unverified Details
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
            {resumeIntel.missingInformation.length === 0 ? (
              <li className="text-slate-400">No critical omissions flagged.</li>
            ) : (
              resumeIntel.missingInformation.map((m) => (
                <li key={m} className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>{m}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Education & Experience Timeline */}
      {extracted && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
            <h3 className="font-display text-base font-semibold text-white">
              Education Summary
            </h3>
            <div className="mt-4 space-y-3">
              {extracted.education.length === 0 ? (
                <p className="text-sm text-slate-400">
                  {analysis.profile?.educationLevel || 'No formal education entries extracted.'}
                </p>
              ) : (
                extracted.education.map((edu, idx) => (
                  <div
                    key={`${edu.degree}-${idx}`}
                    className="border-b border-slate-800/70 pb-3 last:border-0 last:pb-0"
                  >
                    <p className="text-sm font-semibold text-white">{edu.degree}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {edu.institution || 'Institution not stated'}
                      {edu.field ? ` · ${edu.field}` : ''}
                      {edu.year ? ` · ${edu.year}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
            <h3 className="font-display text-base font-semibold text-white">
              Experience Summary
            </h3>
            <div className="mt-4 space-y-4">
              {extracted.experience.length === 0 ? (
                <p className="text-sm text-slate-400">
                  {analysis.profile?.experienceLevel || 'No work experience entries extracted.'}
                </p>
              ) : (
                extracted.experience.map((exp, idx) => (
                  <div
                    key={`${exp.role}-${idx}`}
                    className="border-b border-slate-800/70 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white">{exp.role}</p>
                      <span className="text-xs text-slate-400">{exp.duration}</span>
                    </div>
                    <p className="text-xs text-cyan-300 mt-0.5">{exp.company}</p>
                    <ul className="mt-2 space-y-1 text-xs text-slate-400">
                      {exp.highlights.slice(0, 3).map((h) => (
                        <li key={h}>· {h}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
