import React from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import type { AgentTraceEntry } from '../types/career';

interface AgentPipelineRunnerProps {
  trace: AgentTraceEntry[];
  title?: string;
  error?: string | null;
}

export const AgentPipelineRunner: React.FC<AgentPipelineRunnerProps> = ({
  trace,
  title = 'Multi-Agent Career Orchestration',
  error,
}) => {
  const completedCount = trace.filter((t) => t.status === 'completed').length;
  const totalCount = trace.length || 6;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800/80 pb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
          <p className="text-sm text-slate-400">
            Coordinator Agent executing specialized resume, skill-gap, career path, roadmap, and search-grounded resource agents.
          </p>
        </div>
        <div className="text-right font-mono tabular-nums text-sm text-cyan-300 whitespace-nowrap shrink-0">
          {completedCount} / {totalCount} Completed ({progressPct}%)
        </div>
      </div>

      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
          style={{ width: `${Math.max(8, progressPct)}%` }}
        />
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
          <div>
            <p className="font-medium text-rose-100">Pipeline Execution Interrupted</p>
            <p className="mt-1 text-rose-200/90">{error}</p>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {trace.map((agent) => {
          const isRunning = agent.status === 'running';
          const isDone = agent.status === 'completed';
          const isFailed = agent.status === 'failed';

          return (
            <div
              key={agent.agentId}
              className={`rounded-lg border p-4 transition-colors ${
                isRunning
                  ? 'border-violet-500/60 bg-violet-950/20'
                  : isDone
                    ? 'border-slate-800 bg-[#111A2E]/80'
                    : isFailed
                      ? 'border-rose-500/50 bg-rose-950/20'
                      : 'border-slate-800/60 bg-[#0A101D]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100 truncate">
                    {agent.agentName}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">{agent.role}</p>
                </div>
                <div className="shrink-0">
                  {isRunning && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Running
                    </span>
                  )}
                  {isDone && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Done
                    </span>
                  )}
                  {isFailed && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Failed
                    </span>
                  )}
                  {agent.status === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      Queued
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{agent.summary}</p>
              {agent.durationMs !== undefined && (
                <p className="mt-2 font-mono tabular-nums text-[11px] text-slate-500">
                  {(agent.durationMs / 1000).toFixed(2)}s
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
