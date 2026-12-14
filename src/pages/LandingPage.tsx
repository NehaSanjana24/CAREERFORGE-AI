import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  FileSearch,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const HERO_IMAGE_PATH = '/src/assets/images/hero_career_topology_1797239764554.jpg';

const AGENTS = [
  {
    num: '01',
    title: 'Skill Gap Analysis Agent',
    summary:
      'Extracts technical and soft skills from your resume, benchmarks them against target role competencies, and scores readiness with transparent weighted formulas.',
    icon: FileSearch,
  },
  {
    num: '02',
    title: 'Career Path Agent',
    summary:
      'Evaluates your education, interests, and experience to rank at least three compatible career tracks across difficulty, growth potential, and preparation time.',
    icon: Compass,
  },
  {
    num: '03',
    title: 'Roadmap Generation Agent',
    summary:
      'Builds a 6-phase learning strategy calibrated to your daily study hours and chosen horizon—from 30-day sprints to 12-month deep transitions.',
    icon: GitBranch,
  },
  {
    num: '04',
    title: 'Resource Recommendation Agent',
    summary:
      'Uses live search grounding to surface active courses, official documentation, repositories, books, practice platforms, and certifications for every gap.',
    icon: Layers,
  },
  {
    num: '05',
    title: 'Coordinator Agent',
    summary:
      'Cross-checks outputs from all specialized agents against your factual resume and time budget, resolves conflicts, and validates the final career plan.',
    icon: ShieldCheck,
  },
];

const WORKFLOW_STEPS = [
  'Upload PDF or DOCX resume, or enter your profile manually',
  'Review and refine extracted skills, education, and experience',
  'Execute Skill Gap & Career Path agents in parallel',
  'Select your preferred career path and preparation timeline',
  'Generate 6-phase roadmap and search-verified resource catalog',
  'Track skills, milestones, chat with AI Assistant, and export PDF',
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CAREERFORGE AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#agents"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#workflow"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#dashboard-capabilities"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <Link
              to={user ? '/dashboard' : '/auth'}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workspace
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to={user ? '/onboarding' : '/auth'}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Start Career Audit'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split Section */}
        <section className="mx-auto max-w-6xl px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-cyan-400">
                Multi-Agent Career Intelligence Platform
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-white"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.08, textWrap: 'balance' }}
              >
                Turn your resume into a verified, measurable career roadmap.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
                CAREERFORGE AI coordinates five specialized agents to diagnose exact skill gaps,
                compare compatible career paths, generate a 6-phase preparation timeline, and verify
                real learning resources—without inventing credentials or market hype.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={user ? '/onboarding' : '/auth'}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
                >
                  Analyze Your Resume
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#agents"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect Five Agents
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                <span>PDF &amp; DOCX extraction</span>
                <span aria-hidden="true">·</span>
                <span>30-day to 12-month roadmaps</span>
                <span aria-hidden="true">·</span>
                <span>Search-grounded resources</span>
                <span aria-hidden="true">·</span>
                <span>PDF strategy export</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full overflow-hidden rounded-xl border border-slate-800 bg-[#0D1424]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Isometric multi-agent career trajectory and skill topology visualization"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover min-h-[280px] lg:min-h-[380px]"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-[#0D1424] via-[#131C35] to-[#0A101D] p-8 text-center">
                    <Sparkles className="h-10 w-10 text-cyan-400" />
                    <p className="mt-4 font-display text-lg font-semibold text-slate-200">
                      Coordinated Career Topology
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Five specialized agents aligned by a central Coordinator Agent.
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14]/70 via-transparent to-transparent" />
              </div>
            </div>
          </div>

          {/* 4-Column Proof Strip */}
          <div className="mt-14 grid gap-4 border-t border-slate-800/80 pt-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-800/80 bg-[#0D1424] p-5">
              <p className="font-mono tabular-nums text-2xl font-semibold text-white">5 Agents</p>
              <p className="mt-1 text-sm text-slate-400">
                Dedicated prompts, strict schemas, and Coordinator consistency audits.
              </p>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#0D1424] p-5">
              <p className="font-mono tabular-nums text-2xl font-semibold text-cyan-300">6 Phases</p>
              <p className="mt-1 text-sm text-slate-400">
                Foundations through projects, portfolio polish, and interview readiness.
              </p>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#0D1424] p-5">
              <p className="font-mono tabular-nums text-2xl font-semibold text-violet-300">
                9 Categories
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Courses, docs, books, repos, and practice platforms verified via search.
              </p>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-[#0D1424] p-5">
              <p className="font-mono tabular-nums text-2xl font-semibold text-white">
                30d – 12m
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Dynamic timelines calibrated to your daily learning hours budget.
              </p>
            </div>
          </div>
        </section>

        {/* Multi-Agent Architecture */}
        <section id="agents" className="border-t border-slate-800/80 bg-[#090E1A] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-cyan-400">Multi-Agent Architecture</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Five specialized agents working in a coordinated pipeline
              </h2>
              <p className="mt-3 text-base text-slate-400">
                Rather than a single generic prompt, each stage runs an isolated analytical agent
                with typed schemas and deterministic validation.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {AGENTS.map((agent, idx) => {
                const Icon = agent.icon;
                return (
                  <div
                    key={agent.num}
                    className={`rounded-xl border border-slate-800 bg-[#0D1424] p-6 ${
                      idx === 4 ? 'md:col-span-2 lg:col-span-1' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono tabular-nums text-xs font-semibold text-cyan-400">
                        {agent.num}.
                      </span>
                      <Icon className="h-5 w-5 text-violet-400" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-white">
                      {agent.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">{agent.summary}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workflow & Dashboard Capabilities */}
        <section id="workflow" className="border-t border-slate-800/80 py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-violet-400">Guided Workflow</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                  From raw resume to daily execution plan
                </h2>
                <p className="mt-3 text-base text-slate-400">
                  Review every extracted detail before analysis runs, switch target career paths at
                  any time, and save multiple career strategies to your PostgreSQL workspace.
                </p>
                <div className="mt-8">
                  <Link
                    to={user ? '/onboarding' : '/auth'}
                    className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors"
                  >
                    Launch Onboarding Studio
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-3">
                {WORKFLOW_STEPS.map((step, i) => (
                  <div
                    key={step}
                    className="flex items-center gap-4 rounded-xl border border-slate-800/90 bg-[#0D1424] px-5 py-4"
                  >
                    <span className="font-mono tabular-nums text-sm font-semibold text-cyan-400">
                      0{i + 1}
                    </span>
                    <p className="text-sm font-medium text-slate-200">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          id="dashboard-capabilities"
          className="border-t border-slate-800/80 bg-[#090E1A] py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-sm font-medium text-cyan-400">Interactive Workspace</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                  Seven integrated intelligence modules
                </h2>
              </div>
              <Link
                to={user ? '/dashboard' : '/auth'}
                className="text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
              >
                Explore Dashboard →
              </Link>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: 'Overview & Readiness',
                  desc: 'Profile completion, career readiness score, missing skill counts, and live agent execution trace.',
                },
                {
                  title: 'Resume Intelligence',
                  desc: 'Factual skill extraction, strengths, improvement recommendations, and transparent ATS alignment checks.',
                },
                {
                  title: 'Skill Gap Matrix',
                  desc: 'Radar and bar visualizations comparing current vs. required proficiency with methodology notes.',
                },
                {
                  title: 'Career Explorer',
                  desc: 'Ranked role compatibility scores, growth trajectories, and one-click roadmap recalibration.',
                },
                {
                  title: 'Personalized Roadmap',
                  desc: 'Interactive 6-phase curriculum, weekly tasks, milestone checkboxes, and Markdown export.',
                },
                {
                  title: 'Resource Library & AI Assistant',
                  desc: 'Category-filtered verified resources with bookmarking plus a context-aware Career Assistant.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-800 bg-[#0D1424] p-5"
                >
                  <h3 className="font-display text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500">
          <span className="font-display font-semibold text-slate-300">CAREERFORGE AI</span>
          <span>
            Resume Intelligence · Multi-Agent Career Strategy · Grounded Learning Roadmaps
          </span>
        </div>
      </footer>
    </div>
  );
};
