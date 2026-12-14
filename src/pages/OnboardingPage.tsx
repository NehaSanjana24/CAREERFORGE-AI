import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { AgentPipelineRunner } from '../components/AgentPipelineRunner';
import { useAuth } from '../context/AuthContext';
import type {
  AgentTraceEntry,
  ExtractedResumeData,
  PreferredDuration,
  UserCareerProfileInput,
} from '../types/career';
import { runSseAnalysisStream } from '../utils/sseClient';

const DOMAIN_OPTIONS = [
  'Software Engineering',
  'Data Science & Analytics',
  'AI / Machine Learning',
  'Cloud & DevOps',
  'Product Management',
  'Cybersecurity',
  'UI/UX & Product Design',
  'Full-Stack Web Development',
];

const DURATION_OPTIONS: Array<{ value: PreferredDuration; label: string }> = [
  { value: '30_days', label: '30 Days' },
  { value: '60_days', label: '60 Days' },
  { value: '90_days', label: '90 Days' },
  { value: '6_months', label: '6 Months' },
  { value: '12_months', label: '12 Months' },
];

export const OnboardingPage: React.FC = () => {
  const { user, aiAvailable, getAuthToken } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<'intake' | 'review' | 'running'>('intake');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserCareerProfileInput>({
    title: 'My Career Strategy',
    fullName: user?.displayName || '',
    email: user?.email || '',
    educationLevel: "Bachelor's Degree in Computer Science",
    experienceLevel: '1-3 Years Experience',
    preferredDomains: ['Software Engineering'],
    careerGoals: '',
    dailyLearningHours: 2,
    preferredDuration: '90_days',
    learningStyle: 'Hands-on Projects & Structured Practice',
    locationMarket: 'Global / Remote',
    resumeFileName: null,
    resumeRawText: null,
    extractedResume: null,
  });

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillProf, setNewSkillProf] = useState<
    'Beginner' | 'Intermediate' | 'Advanced' | 'Expert'
  >('Intermediate');
  const [newCert, setNewCert] = useState('');
  const [agentTrace, setAgentTrace] = useState<AgentTraceEntry[]>([]);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setParseError(null);
    setParsing(true);

    try {
      const token = await getAuthToken();
      const formData = new FormData();
      formData.append('resume', file);

      const res = await fetch('/api/resume/parse', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse uploaded resume.');
      }

      const extracted = data.extracted as ExtractedResumeData;
      setProfile((prev) => ({
        ...prev,
        fullName: extracted.fullName || prev.fullName,
        email: extracted.email || prev.email,
        locationMarket: extracted.location || prev.locationMarket,
        resumeFileName: data.fileName,
        resumeRawText: data.rawText,
        extractedResume: extracted,
        title: extracted.headline
          ? `${extracted.headline.slice(0, 42)} Strategy`
          : prev.title,
      }));
      setStep('review');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to process resume.');
    } finally {
      setParsing(false);
    }
  };

  const handleManualContinue = () => {
    setParseError(null);
    if (!profile.extractedResume) {
      setProfile((prev) => ({
        ...prev,
        extractedResume: {
          fullName: prev.fullName,
          email: prev.email,
          phone: '',
          location: prev.locationMarket,
          headline: prev.careerGoals || '',
          summary: '',
          technicalSkills: [],
          softSkills: [],
          education: prev.educationLevel
            ? [{ degree: prev.educationLevel, institution: '', year: '', field: '' }]
            : [],
          experience: [],
          certifications: [],
          projects: [],
          missingInformation: ['No resume uploaded; using manual profile input'],
          extractionConfidenceNote: 'Manual entry provided by user.',
        },
      }));
    }
    setStep('review');
  };

  const toggleDomain = (domain: string) => {
    setProfile((prev) => {
      const exists = prev.preferredDomains.includes(domain);
      return {
        ...prev,
        preferredDomains: exists
          ? prev.preferredDomains.filter((d) => d !== domain)
          : [...prev.preferredDomains, domain],
      };
    });
  };

  const addManualSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    setProfile((prev) => {
      const current = prev.extractedResume || {
        fullName: prev.fullName,
        email: prev.email,
        phone: '',
        location: prev.locationMarket,
        headline: '',
        summary: '',
        technicalSkills: [],
        softSkills: [],
        education: [],
        experience: [],
        certifications: [],
        projects: [],
        missingInformation: [],
        extractionConfidenceNote: 'User-edited profile',
      };
      return {
        ...prev,
        extractedResume: {
          ...current,
          technicalSkills: [
            ...current.technicalSkills,
            {
              name: trimmed,
              proficiency: newSkillProf,
              evidence: 'Confirmed by user during profile review',
            },
          ],
        },
      };
    });
    setNewSkillName('');
  };

  const removeSkill = (idx: number) => {
    setProfile((prev) => {
      if (!prev.extractedResume) return prev;
      return {
        ...prev,
        extractedResume: {
          ...prev.extractedResume,
          technicalSkills: prev.extractedResume.technicalSkills.filter((_, i) => i !== idx),
        },
      };
    });
  };

  const addCertification = () => {
    const trimmed = newCert.trim();
    if (!trimmed) return;
    setProfile((prev) => {
      if (!prev.extractedResume) return prev;
      return {
        ...prev,
        extractedResume: {
          ...prev.extractedResume,
          certifications: [...prev.extractedResume.certifications, trimmed],
        },
      };
    });
    setNewCert('');
  };

  const launchMultiAgentAnalysis = async () => {
    setRunError(null);
    if (!profile.careerGoals.trim() && profile.preferredDomains.length === 0) {
      setRunError('Please enter your target career goal or select at least one preferred domain.');
      return;
    }

    setStep('running');
    setAgentTrace([
      {
        agentId: 'resume_intelligence',
        agentName: 'Resume Intelligence Engine',
        role: 'Document audit, strengths & ATS alignment',
        status: 'running',
        startedAt: new Date().toISOString(),
        summary: 'Initializing...',
      },
      {
        agentId: 'skill_gap',
        agentName: 'Agent 1 · Skill Gap Analysis',
        role: 'Proficiency matrix & readiness scoring',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting to start',
      },
      {
        agentId: 'career_path',
        agentName: 'Agent 2 · Career Path',
        role: 'Role compatibility & trajectory ranking',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting to start',
      },
      {
        agentId: 'roadmap',
        agentName: 'Agent 3 · Roadmap Generation',
        role: '6-phase structured timeline & milestones',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting to start',
      },
      {
        agentId: 'resource',
        agentName: 'Agent 4 · Resource Recommendation',
        role: 'Search-grounded verified learning catalog',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting to start',
      },
      {
        agentId: 'coordinator',
        agentName: 'Agent 5 · Coordinator Agent',
        role: 'Cross-agent validation & strategy synthesis',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting to start',
      },
    ]);

    try {
      const token = await getAuthToken();
      const completed = await runSseAnalysisStream({
        url: '/api/analyses/run',
        token,
        body: { profile },
        onProgress: (trace) => setAgentTrace(trace),
      });
      navigate(`/dashboard?analysisId=${completed.id}`, { replace: true });
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Analysis pipeline failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-6 py-4">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            CAREERFORGE AI
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link
              to="/dashboard"
              className="text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            >
              Saved Reports
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        {aiAvailable === false && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-100">AI Provider Not Configured</p>
              <p className="mt-1 text-amber-200/90">
                Server environment variable GEMINI_API_KEY is missing. Please add it in Settings
                &gt; Secrets before running resume extraction or multi-agent analysis.
              </p>
            </div>
          </div>
        )}

        {/* Step Indicator */}
        <div className="mb-8 flex flex-wrap items-center gap-4 border-b border-slate-800 pb-5 text-sm">
          <button
            type="button"
            onClick={() => step !== 'running' && setStep('intake')}
            className={`font-medium transition-colors ${
              step === 'intake' ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            01. Resume Upload &amp; Intake
          </button>
          <span className="text-slate-700">/</span>
          <button
            type="button"
            onClick={() => step !== 'running' && setStep('review')}
            className={`font-medium transition-colors ${
              step === 'review' ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            02. Review Extracted Profile &amp; Goals
          </button>
          <span className="text-slate-700">/</span>
          <span className={step === 'running' ? 'font-medium text-cyan-300' : 'text-slate-500'}>
            03. Multi-Agent Execution
          </span>
        </div>

        {step === 'intake' && (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1424] p-7">
              <h1 className="font-display text-2xl font-bold text-white">
                Upload your resume for factual extraction
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Upload a PDF or DOCX file. CAREERFORGE AI extracts skills, education,
                experience, and certifications—never inventing unstated qualifications—and lets you
                edit everything before analysis.
              </p>

              <label className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#070B14] px-6 py-12 text-center hover:border-violet-500/70 transition-colors">
                {parsing ? (
                  <>
                    <Loader2 className="h-9 w-9 animate-spin text-violet-400" />
                    <p className="mt-3 text-sm font-medium text-slate-200">
                      Extracting structured resume data...
                    </p>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-9 w-9 text-cyan-400" />
                    <p className="mt-3 text-sm font-semibold text-white">
                      Click to upload PDF or DOCX resume
                    </p>
                    <p className="mt-1 text-xs text-slate-400">Maximum file size 10 MB</p>
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  disabled={parsing}
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
              </label>

              {profile.resumeFileName && (
                <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-sm">
                  <div className="flex items-center gap-2.5 text-emerald-300">
                    <FileText className="h-4 w-4" />
                    <span>Parsed: {profile.resumeFileName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('review')}
                    className="text-xs font-semibold text-emerald-200 underline"
                  >
                    Review Extracted Data
                  </button>
                </div>
              )}

              {parseError && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0D1424] p-7">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Prefer manual profile entry?
                </h2>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                  Skip uploading a document and enter your current education, skills, experience
                  level, preferred career domains, and learning availability directly.
                </p>
              </div>
              <button
                type="button"
                onClick={handleManualContinue}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#070B14] px-5 py-3 text-sm font-medium text-white hover:border-violet-500 transition-colors"
              >
                Continue with Manual Entry
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 'review' && (
          <div className="space-y-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Review &amp; Configure Career Profile
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Verify extracted resume details and set your target career goals and study schedule.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep('intake')}
                className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white self-start"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Upload
              </button>
            </div>

            {runError && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
                <span>{runError}</span>
              </div>
            )}

            {/* Profile & Career Goals Form */}
            <section className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                01. Career Goals &amp; Learning Preferences
              </h2>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Strategy Title
                  </label>
                  <input
                    type="text"
                    value={profile.title}
                    onChange={(e) => setProfile({ ...profile, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profile.fullName}
                    onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Target Career Goal / Role Objective
                  </label>
                  <textarea
                    rows={2}
                    value={profile.careerGoals}
                    onChange={(e) => setProfile({ ...profile, careerGoals: e.target.value })}
                    placeholder="e.g., Transition from Frontend Developer to Machine Learning Engineer or Staff Full-Stack AI Engineer"
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Current Education Level
                  </label>
                  <select
                    value={profile.educationLevel}
                    onChange={(e) => setProfile({ ...profile, educationLevel: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  >
                    <option value="High School / Self-Taught">High School / Self-Taught</option>
                    <option value="Associate Degree / Bootcamp">Associate Degree / Bootcamp</option>
                    <option value="Bachelor's Degree in Computer Science">
                      Bachelor&apos;s Degree (CS / STEM)
                    </option>
                    <option value="Bachelor's Degree (Non-STEM)">
                      Bachelor&apos;s Degree (Non-STEM)
                    </option>
                    <option value="Master's Degree">Master&apos;s Degree</option>
                    <option value="PhD / Doctorate">PhD / Doctorate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Experience Level
                  </label>
                  <select
                    value={profile.experienceLevel}
                    onChange={(e) => setProfile({ ...profile, experienceLevel: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  >
                    <option value="Student / Entry Level (0-1 years)">
                      Student / Entry Level (0-1 years)
                    </option>
                    <option value="1-3 Years Experience">1-3 Years Experience</option>
                    <option value="3-6 Years Experience">3-6 Years Experience</option>
                    <option value="6+ Years / Senior Professional">
                      6+ Years / Senior Professional
                    </option>
                    <option value="Career Switcher from Another Field">
                      Career Switcher from Another Field
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Daily Learning Hours
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={profile.dailyLearningHours}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        dailyLearningHours: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 font-mono tabular-nums text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Preferred Learning Style
                  </label>
                  <select
                    value={profile.learningStyle}
                    onChange={(e) => setProfile({ ...profile, learningStyle: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  >
                    <option value="Hands-on Projects & Structured Practice">
                      Hands-on Projects &amp; Structured Practice
                    </option>
                    <option value="Video Courses & Guided Walkthroughs">
                      Video Courses &amp; Guided Walkthroughs
                    </option>
                    <option value="Official Documentation & Technical Books">
                      Official Documentation &amp; Technical Books
                    </option>
                    <option value="Balanced Mix (Courses + Projects)">
                      Balanced Mix (Courses + Projects)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Location / Preferred Job Market
                  </label>
                  <input
                    type="text"
                    value={profile.locationMarket}
                    onChange={(e) => setProfile({ ...profile, locationMarket: e.target.value })}
                    placeholder="e.g., United States, Europe, Remote, India"
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Preferred Roadmap Duration
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setProfile({ ...profile, preferredDuration: opt.value })}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          profile.preferredDuration === opt.value
                            ? 'bg-violet-600 text-white'
                            : 'border border-slate-700 bg-[#070B14] text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Preferred Career Domains
                </label>
                <div className="flex flex-wrap gap-2">
                  {DOMAIN_OPTIONS.map((domain) => {
                    const selected = profile.preferredDomains.includes(domain);
                    return (
                      <button
                        key={domain}
                        type="button"
                        onClick={() => toggleDomain(domain)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                            : 'border border-slate-700 bg-[#070B14] text-slate-400 hover:text-white'
                        }`}
                      >
                        {domain}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Extracted Resume Verification & Editing */}
            {profile.extractedResume && (
              <section className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 space-y-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      02. Verified Skills &amp; Extracted Qualifications
                    </h2>
                    <p className="text-xs text-slate-400">
                      {profile.extractedResume.extractionConfidenceNote}
                    </p>
                  </div>
                  {profile.extractedResume.missingInformation.length > 0 && (
                    <span className="text-xs text-amber-300">
                      Missing details noted: {profile.extractedResume.missingInformation.join(' · ')}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Professional Summary
                  </label>
                  <textarea
                    rows={3}
                    value={profile.extractedResume.summary}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        extractedResume: {
                          ...profile.extractedResume!,
                          summary: e.target.value,
                        },
                      })
                    }
                    placeholder="Briefly describe your background or edit the extracted summary..."
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>

                {/* Technical Skills Editor */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">
                    Technical Skills ({profile.extractedResume.technicalSkills.length})
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {profile.extractedResume.technicalSkills.map((sk, idx) => (
                      <div
                        key={`${sk.name}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{sk.name}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {sk.proficiency} · {sk.evidence}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSkill(idx)}
                          aria-label={`Remove ${sk.name}`}
                          className="text-slate-500 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder="Add skill (e.g., Python, PostgreSQL, Docker)"
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    <select
                      value={newSkillProf}
                      onChange={(e) =>
                        setNewSkillProf(
                          e.target.value as 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert',
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                      <option value="Expert">Expert</option>
                    </select>
                    <button
                      type="button"
                      onClick={addManualSkill}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:border-cyan-400 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Add Skill
                    </button>
                  </div>
                </div>

                {/* Certifications */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">
                    Certifications ({profile.extractedResume.certifications.length})
                  </label>
                  <div className="flex flex-wrap gap-3 text-sm text-slate-300 mb-2">
                    {profile.extractedResume.certifications.length === 0 ? (
                      <span className="text-xs text-slate-500">None listed yet</span>
                    ) : (
                      profile.extractedResume.certifications.map((cert, i) => (
                        <span key={`${cert}-${i}`} className="inline-flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          {cert}
                          {i < profile.extractedResume!.certifications.length - 1 && (
                            <span className="text-slate-700">·</span>
                          )}
                        </span>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCert}
                      onChange={(e) => setNewCert(e.target.value)}
                      placeholder="Add verified certification"
                      className="flex-1 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addCertification}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:border-cyan-400 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>
                </div>
              </section>
            )}

            <div className="flex items-center justify-end gap-4">
              <button
                type="button"
                onClick={launchMultiAgentAnalysis}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500 transition-colors"
              >
                Run 5-Agent Career Analysis
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 'running' && (
          <div className="space-y-6">
            <AgentPipelineRunner trace={agentTrace} error={runError} />
            {runError && (
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setStep('review')}
                  className="rounded-lg border border-slate-700 bg-[#0D1424] px-4 py-2 text-sm font-medium text-white hover:border-slate-500"
                >
                  Return to Profile Review
                </button>
                <button
                  type="button"
                  onClick={launchMultiAgentAnalysis}
                  className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-colors"
                >
                  Retry Analysis
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
