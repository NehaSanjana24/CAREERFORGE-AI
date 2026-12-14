import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  addAssistantMessage,
  createCareerAnalysisRecord,
  createOrUpdateCareerProfile,
  deleteAnalysisForUser,
  findUserByEmail,
  findUserByUid,
  getAnalysesForUser,
  getAnalysisByIdForUser,
  getAssistantMessagesForAnalysis,
  updateCareerAnalysisRecord,
  upsertUserByUid,
} from './src/db/repository.ts';
import {
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  chatWithCareerAssistant,
  orchestrateCareerAnalysis,
  runCoordinatorAgent,
  runResourceAgent,
  runRoadmapAgent,
  runSkillGapAgent,
} from './src/services/agents.ts';
import { isGeminiConfigured } from './src/services/geminiClient.ts';
import {
  extractRawTextFromBuffer,
  parseResumeWithAI,
} from './src/services/resumeParser.ts';
import type {
  AgentTraceEntry,
  AssistantMessageRecord,
  CareerPathsReport,
  CompletedItemsState,
  CoordinatorReport,
  ExtractedResumeData,
  PreferredDuration,
  ResumeIntelligenceReport,
  SkillGapReport,
  UserCareerProfileInput,
} from './src/types/career.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    const ok =
      file.mimetype === 'application/pdf' ||
      file.mimetype ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.mimetype.startsWith('text/') ||
      lower.endsWith('.pdf') ||
      lower.endsWith('.docx') ||
      lower.endsWith('.txt');
    if (ok) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Please upload a PDF or DOCX resume.'));
    }
  },
});

function sendSseEvent(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function resolveDbUser(req: AuthRequest) {
  const principal = req.principal!;
  let dbUser = await findUserByUid(principal.uid);
  if (!dbUser) {
    dbUser = await upsertUserByUid({
      uid: principal.uid,
      email: principal.email,
      displayName: principal.displayName ?? null,
      authProvider: principal.provider,
    });
  }
  return dbUser;
}

// ============================================================================
// HEALTH & CAPABILITIES
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiAvailable: isGeminiConfigured(),
  });
});

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================
app.post('/api/auth/register', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error:
          existing.authProvider === 'google'
            ? 'An account with this email already exists via Google Sign-In.'
            : 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const uid = `local:${crypto.randomUUID()}`;
    const passwordHash = hashPassword(password);
    const created = await upsertUserByUid({
      uid,
      email,
      displayName: displayName || email.split('@')[0],
      authProvider: 'email',
      passwordHash,
    });

    const token = signSessionToken({
      uid: created.uid,
      email: created.email,
      displayName: created.displayName ?? undefined,
    });

    res.status(201).json({
      token,
      user: {
        uid: created.uid,
        email: created.email,
        displayName: created.displayName,
        authProvider: created.authProvider,
      },
    });
  } catch (error) {
    console.error('Register failed:', error);
    res.status(500).json({ error: 'Unable to create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const existing = await findUserByEmail(email);
    if (!existing || !existing.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!verifyPassword(password, existing.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      uid: existing.uid,
      email: existing.email,
      displayName: existing.displayName ?? undefined,
    });

    res.json({
      token,
      user: {
        uid: existing.uid,
        email: existing.email,
        displayName: existing.displayName,
        authProvider: existing.authProvider,
      },
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Unable to sign in. Please try again.' });
  }
});

app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const principal = req.principal!;
    const user = await upsertUserByUid({
      uid: principal.uid,
      email: principal.email,
      displayName: principal.displayName ?? null,
      authProvider: principal.provider,
    });
    res.json({
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider,
      },
    });
  } catch (error) {
    console.error('Auth sync failed:', error);
    res.status(500).json({ error: 'Failed to synchronize account.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    res.json({
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider,
      },
    });
  } catch (error) {
    console.error('Auth me failed:', error);
    res.status(500).json({ error: 'Failed to retrieve account details.' });
  }
});

// ============================================================================
// RESUME UPLOAD & STRUCTURED EXTRACTION
// ============================================================================
app.post(
  '/api/resume/parse',
  requireAuth,
  upload.single('resume'),
  async (req: AuthRequest, res) => {
    try {
      if (!isGeminiConfigured()) {
        res.status(503).json({
          error:
            'AI resume analysis is unavailable because GEMINI_API_KEY is not configured on the server.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Please select a PDF or DOCX resume file to upload.' });
        return;
      }

      const { text, needsMultimodalFallback } = await extractRawTextFromBuffer({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
      });

      if (!text && !needsMultimodalFallback) {
        res.status(400).json({
          error:
            'No readable text could be extracted from the uploaded file. Please try another PDF or DOCX file.',
        });
        return;
      }

      const extracted = await parseResumeWithAI({
        rawText: text,
        fileBuffer: needsMultimodalFallback ? req.file.buffer : undefined,
        mimeType: req.file.mimetype,
      });

      res.json({
        fileName: req.file.originalname,
        rawText: text,
        extracted,
      });
    } catch (error) {
      console.error('Resume parse error:', error);
      const message =
        error instanceof Error ? error.message : 'Failed to parse uploaded resume.';
      res.status(500).json({ error: message });
    }
  },
);

// ============================================================================
// MULTI-AGENT CAREER ANALYSES CRUD & ORCHESTRATION
// ============================================================================
app.get('/api/analyses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    const analyses = await getAnalysesForUser(dbUser.id);
    res.json({ analyses });
  } catch (error) {
    console.error('List analyses failed:', error);
    res.status(500).json({ error: 'Failed to load saved career analyses.' });
  }
});

app.get('/api/analyses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const analysisId = Number(req.params['id']);
    if (!Number.isInteger(analysisId) || analysisId <= 0) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const analysis = await getAnalysisByIdForUser(dbUser.id, analysisId);
    if (!analysis) {
      res.status(404).json({ error: 'Career analysis not found.' });
      return;
    }
    res.json({ analysis });
  } catch (error) {
    console.error('Get analysis failed:', error);
    res.status(500).json({ error: 'Failed to load career analysis.' });
  }
});

app.post('/api/analyses/run', requireAuth, async (req: AuthRequest, res) => {
  if (!isGeminiConfigured()) {
    res.status(503).json({
      error:
        'AI analysis is unavailable because GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const profileInput = req.body?.profile as UserCareerProfileInput | undefined;
  if (!profileInput || (!profileInput.careerGoals && !profileInput.extractedResume && !profileInput.preferredDomains?.length)) {
    res.status(400).json({
      error: 'Please provide career goals, preferred domains, or an extracted resume before running analysis.',
    });
    return;
  }

  // Stream live SSE progress
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let draftAnalysisId: number | null = null;
  let dbUserId: number | null = null;

  try {
    const dbUser = await resolveDbUser(req);
    dbUserId = dbUser.id;
    const savedProfile = await createOrUpdateCareerProfile(dbUser.id, profileInput);
    const hydratedInput: UserCareerProfileInput = {
      ...profileInput,
      id: savedProfile.id,
      extractedResume: savedProfile.extractedResume as ExtractedResumeData | null,
    };

    const draftAnalysis = await createCareerAnalysisRecord({
      userId: dbUser.id,
      profileId: savedProfile.id,
      selectedCareerPath: null,
      preferredDuration: hydratedInput.preferredDuration,
      status: 'running',
      agentTrace: [],
      resumeIntelligence: null,
      skillGapReport: null,
      careerPathsReport: null,
      roadmapReport: null,
      resourceLibrary: null,
      coordinatorReport: null,
    });
    draftAnalysisId = draftAnalysis.id;

    sendSseEvent(res, 'started', { analysisId: draftAnalysis.id, profileId: savedProfile.id });

    const result = await orchestrateCareerAnalysis({
      profile: hydratedInput,
      preferredDurationOverride: hydratedInput.preferredDuration,
      onProgress: (trace) => {
        sendSseEvent(res, 'progress', { agentTrace: trace });
      },
    });

    await updateCareerAnalysisRecord(dbUser.id, draftAnalysis.id, {
      selectedCareerPath: result.selectedCareerPath,
      preferredDuration: result.preferredDuration,
      status: 'completed',
      agentTrace: result.agentTrace,
      resumeIntelligence: result.resumeIntelligence,
      skillGapReport: result.skillGapReport,
      careerPathsReport: result.careerPathsReport,
      roadmapReport: result.roadmapReport,
      resourceLibrary: result.resourceLibrary,
      coordinatorReport: result.coordinatorReport,
    });

    const fullAnalysis = await getAnalysisByIdForUser(dbUser.id, draftAnalysis.id);
    sendSseEvent(res, 'completed', { analysis: fullAnalysis });
    res.end();
  } catch (error) {
    console.error('Multi-agent pipeline failed:', error);
    if (dbUserId && draftAnalysisId) {
      await updateCareerAnalysisRecord(dbUserId, draftAnalysisId, {
        status: 'failed',
      }).catch((dbErr) => console.error('Failed to mark draft analysis as failed:', dbErr));
    }
    const message =
      error instanceof Error ? error.message : 'Multi-agent analysis failed.';
    sendSseEvent(res, 'error', { error: message });
    res.end();
  }
});

app.post('/api/analyses/:id/select-path', requireAuth, async (req: AuthRequest, res) => {
  if (!isGeminiConfigured()) {
    res.status(503).json({
      error:
        'AI analysis is unavailable because GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const analysisId = Number(req.params['id']);
  if (!Number.isInteger(analysisId) || analysisId <= 0) {
    res.status(400).json({ error: 'Invalid analysis ID.' });
    return;
  }

  const targetPath =
    typeof req.body?.careerPath === 'string' ? req.body.careerPath.trim() : '';
  const preferredDuration = (req.body?.preferredDuration || '90_days') as PreferredDuration;

  if (!targetPath) {
    res.status(400).json({ error: 'Career path title is required.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const dbUser = await resolveDbUser(req);
    const existing = await getAnalysisByIdForUser(dbUser.id, analysisId);
    if (!existing || !existing.profile) {
      sendSseEvent(res, 'error', { error: 'Career analysis not found.' });
      res.end();
      return;
    }

    const profileInput: UserCareerProfileInput = {
      id: existing.profile.id,
      title: existing.profile.title,
      fullName: existing.profile.fullName || '',
      email: existing.profile.email || '',
      educationLevel: existing.profile.educationLevel,
      experienceLevel: existing.profile.experienceLevel,
      preferredDomains: existing.profile.preferredDomains as string[],
      careerGoals: existing.profile.careerGoals,
      dailyLearningHours: existing.profile.dailyLearningHours,
      preferredDuration,
      learningStyle: existing.profile.learningStyle,
      locationMarket: existing.profile.locationMarket,
      resumeFileName: existing.profile.resumeFileName,
      resumeRawText: existing.profile.resumeRawText,
      extractedResume: existing.profile.extractedResume,
    };

    const existingTrace = (existing.agentTrace || []) as unknown as AgentTraceEntry[];
    const resumeEntry = existingTrace.find((t) => t.agentId === 'resume_intelligence');
    const pathEntry = existingTrace.find((t) => t.agentId === 'career_path');

    const trace: AgentTraceEntry[] = [
      resumeEntry || {
        agentId: 'resume_intelligence',
        agentName: 'Resume Intelligence Engine',
        role: 'Document audit, strengths & ATS alignment',
        status: 'completed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        summary: 'Preserved validated resume audit',
      },
      {
        agentId: 'skill_gap',
        agentName: 'Agent 1 · Skill Gap Analysis',
        role: `Recalibrating gaps for ${targetPath}`,
        status: 'running',
        startedAt: new Date().toISOString(),
        summary: `Evaluating proficiency against ${targetPath}...`,
      },
      pathEntry || {
        agentId: 'career_path',
        agentName: 'Agent 2 · Career Path',
        role: 'Role compatibility & trajectory ranking',
        status: 'completed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        summary: `Selected career path: ${targetPath}`,
      },
      {
        agentId: 'roadmap',
        agentName: 'Agent 3 · Roadmap Generation',
        role: '6-phase structured timeline & milestones',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting for calibrated skill gaps',
      },
      {
        agentId: 'resource',
        agentName: 'Agent 4 · Resource Recommendation',
        role: 'Search-grounded verified learning catalog',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting for calibrated skill gaps',
      },
      {
        agentId: 'coordinator',
        agentName: 'Agent 5 · Coordinator Agent',
        role: 'Cross-agent validation & strategy synthesis',
        status: 'pending',
        startedAt: new Date().toISOString(),
        summary: 'Waiting for Agents 1–4',
      },
    ];

    sendSseEvent(res, 'progress', { agentTrace: trace });

    const sStart = Date.now();
    const skillGap = await runSkillGapAgent(profileInput, targetPath);
    const sEntry = trace.find((t) => t.agentId === 'skill_gap')!;
    sEntry.status = 'completed';
    sEntry.completedAt = new Date().toISOString();
    sEntry.durationMs = Date.now() - sStart;
    sEntry.summary = `Calibrated to ${targetPath} · Readiness ${skillGap.readinessScore}%`;

    const rmEntry = trace.find((t) => t.agentId === 'roadmap')!;
    const rlEntry = trace.find((t) => t.agentId === 'resource')!;
    rmEntry.status = 'running';
    rmEntry.startedAt = new Date().toISOString();
    rmEntry.summary = 'Building personalized 6-phase roadmap...';
    rlEntry.status = 'running';
    rlEntry.startedAt = new Date().toISOString();
    rlEntry.summary = 'Verifying learning resources via Google Search...';
    sendSseEvent(res, 'progress', { agentTrace: [...trace] });

    const rmStart = Date.now();
    const rlStart = Date.now();
    const [roadmap, resourceLibrary] = await Promise.all([
      runRoadmapAgent({
        profile: profileInput,
        selectedCareerPath: targetPath,
        preferredDuration,
        skillGap,
      }).then((resRm) => {
        rmEntry.status = 'completed';
        rmEntry.completedAt = new Date().toISOString();
        rmEntry.durationMs = Date.now() - rmStart;
        rmEntry.summary = `Built ${resRm.phases.length}-phase roadmap & ${resRm.weeklyPlan.length}-week sprint plan`;
        sendSseEvent(res, 'progress', { agentTrace: [...trace] });
        return resRm;
      }),
      runResourceAgent({
        selectedCareerPath: targetPath,
        skillGap,
        learningStyle: profileInput.learningStyle,
      }).then((resRl) => {
        rlEntry.status = 'completed';
        rlEntry.completedAt = new Date().toISOString();
        rlEntry.durationMs = Date.now() - rlStart;
        rlEntry.summary = `Verified ${resRl.resources.length} learning resources`;
        sendSseEvent(res, 'progress', { agentTrace: [...trace] });
        return resRl;
      }),
    ]);

    const cEntry = trace.find((t) => t.agentId === 'coordinator')!;
    cEntry.status = 'running';
    cEntry.startedAt = new Date().toISOString();
    cEntry.summary = 'Validating cross-agent consistency...';
    sendSseEvent(res, 'progress', { agentTrace: [...trace] });

    const cStart = Date.now();
    const careerPathsReport = {
      ...(existing.careerPathsReport as unknown as CareerPathsReport),
      selectedCareerPath: targetPath,
    };
    const resumeIntelligence =
      existing.resumeIntelligence as unknown as ResumeIntelligenceReport;

    const coordinator = await runCoordinatorAgent({
      profile: profileInput,
      resumeIntelligence,
      skillGap,
      careerPaths: careerPathsReport,
      roadmap,
      resourceLibrary,
    });
    cEntry.status = 'completed';
    cEntry.completedAt = new Date().toISOString();
    cEntry.durationMs = Date.now() - cStart;
    cEntry.summary = `${coordinator.validationStatus} · Strategy updated for ${targetPath}`;
    sendSseEvent(res, 'progress', { agentTrace: [...trace] });

    await updateCareerAnalysisRecord(dbUser.id, analysisId, {
      selectedCareerPath: targetPath,
      preferredDuration,
      status: 'completed',
      agentTrace: trace,
      skillGapReport: skillGap,
      careerPathsReport,
      roadmapReport: roadmap,
      resourceLibrary,
      coordinatorReport: coordinator,
    });

    const updated = await getAnalysisByIdForUser(dbUser.id, analysisId);
    sendSseEvent(res, 'completed', { analysis: updated });
    res.end();
  } catch (error) {
    console.error('Path selection regeneration failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to update career path.';
    sendSseEvent(res, 'error', { error: message });
    res.end();
  }
});

app.post('/api/analyses/:id/regenerate', requireAuth, async (req: AuthRequest, res) => {
  if (!isGeminiConfigured()) {
    res.status(503).json({
      error:
        'AI analysis is unavailable because GEMINI_API_KEY is not configured on the server.',
    });
    return;
  }

  const analysisId = Number(req.params['id']);
  if (!Number.isInteger(analysisId) || analysisId <= 0) {
    res.status(400).json({ error: 'Invalid analysis ID.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const dbUser = await resolveDbUser(req);
    const existing = await getAnalysisByIdForUser(dbUser.id, analysisId);
    if (!existing || !existing.profile) {
      sendSseEvent(res, 'error', { error: 'Career analysis not found.' });
      res.end();
      return;
    }

    const profileOverride = req.body?.profile as UserCareerProfileInput | undefined;
    let savedProfile = existing.profile;
    if (profileOverride) {
      const updatedProf = await createOrUpdateCareerProfile(dbUser.id, {
        ...profileOverride,
        id: existing.profile.id,
      });
      savedProfile = {
        ...updatedProf,
        extractedResume: updatedProf.extractedResume as ExtractedResumeData | null,
      };
    }

    const hydratedInput: UserCareerProfileInput = {
      id: savedProfile.id,
      title: savedProfile.title,
      fullName: savedProfile.fullName || '',
      email: savedProfile.email || '',
      educationLevel: savedProfile.educationLevel,
      experienceLevel: savedProfile.experienceLevel,
      preferredDomains: savedProfile.preferredDomains as string[],
      careerGoals: savedProfile.careerGoals,
      dailyLearningHours: savedProfile.dailyLearningHours,
      preferredDuration: (savedProfile.preferredDuration || '90_days') as PreferredDuration,
      learningStyle: savedProfile.learningStyle,
      locationMarket: savedProfile.locationMarket,
      resumeFileName: savedProfile.resumeFileName,
      resumeRawText: savedProfile.resumeRawText,
      extractedResume: savedProfile.extractedResume,
    };

    const result = await orchestrateCareerAnalysis({
      profile: hydratedInput,
      targetCareerPathOverride: existing.selectedCareerPath,
      preferredDurationOverride: hydratedInput.preferredDuration,
      onProgress: (trace) => {
        sendSseEvent(res, 'progress', { agentTrace: trace });
      },
    });

    await updateCareerAnalysisRecord(dbUser.id, analysisId, {
      selectedCareerPath: result.selectedCareerPath,
      preferredDuration: result.preferredDuration,
      status: 'completed',
      agentTrace: result.agentTrace,
      resumeIntelligence: result.resumeIntelligence,
      skillGapReport: result.skillGapReport,
      careerPathsReport: result.careerPathsReport,
      roadmapReport: result.roadmapReport,
      resourceLibrary: result.resourceLibrary,
      coordinatorReport: result.coordinatorReport,
    });

    const refreshed = await getAnalysisByIdForUser(dbUser.id, analysisId);
    sendSseEvent(res, 'completed', { analysis: refreshed });
    res.end();
  } catch (error) {
    console.error('Regenerate analysis failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to regenerate analysis.';
    sendSseEvent(res, 'error', { error: message });
    res.end();
  }
});

app.patch('/api/analyses/:id/progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    const analysisId = Number(req.params['id']);
    if (!Number.isInteger(analysisId) || analysisId <= 0) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const completedItems = req.body?.completedItems as CompletedItemsState | undefined;
    if (!completedItems) {
      res.status(400).json({ error: 'completedItems payload is required.' });
      return;
    }

    const sanitized: CompletedItemsState = {
      skills: Array.isArray(completedItems.skills) ? completedItems.skills.map(String) : [],
      milestones: Array.isArray(completedItems.milestones)
        ? completedItems.milestones.map(String)
        : [],
      tasks: Array.isArray(completedItems.tasks) ? completedItems.tasks.map(String) : [],
      bookmarkedResources: Array.isArray(completedItems.bookmarkedResources)
        ? completedItems.bookmarkedResources.map(String)
        : [],
      weeklyGoalHours:
        typeof completedItems.weeklyGoalHours === 'number' && completedItems.weeklyGoalHours > 0
          ? Math.min(80, Math.max(1, completedItems.weeklyGoalHours))
          : 14,
    };

    const updated = await updateCareerAnalysisRecord(dbUser.id, analysisId, {
      completedItems: sanitized,
    });
    if (!updated) {
      res.status(404).json({ error: 'Career analysis not found.' });
      return;
    }
    res.json({ completedItems: updated.completedItems });
  } catch (error) {
    console.error('Update progress failed:', error);
    res.status(500).json({ error: 'Failed to save progress.' });
  }
});

app.delete('/api/analyses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const analysisId = Number(req.params['id']);
    if (!Number.isInteger(analysisId) || analysisId <= 0) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const deleted = await deleteAnalysisForUser(dbUser.id, analysisId);
    if (!deleted) {
      res.status(404).json({ error: 'Career analysis not found.' });
      return;
    }
    res.json({ deletedId: analysisId });
  } catch (error) {
    console.error('Delete analysis failed:', error);
    res.status(500).json({ error: 'Failed to delete analysis.' });
  }
});

// ============================================================================
// AI CAREER ASSISTANT CHAT
// ============================================================================
app.get('/api/analyses/:id/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const analysisId = Number(req.params['id']);
    if (!Number.isInteger(analysisId) || analysisId <= 0) {
      res.status(400).json({ error: 'Invalid analysis ID.' });
      return;
    }
    const dbUser = await resolveDbUser(req);
    const analysis = await getAnalysisByIdForUser(dbUser.id, analysisId);
    if (!analysis) {
      res.status(404).json({ error: 'Career analysis not found.' });
      return;
    }
    const messages = await getAssistantMessagesForAnalysis(dbUser.id, analysisId);
    res.json({ messages });
  } catch (error) {
    console.error('Get chat messages failed:', error);
    res.status(500).json({ error: 'Failed to load chat history.' });
  }
});

app.post('/api/analyses/:id/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'AI Career Assistant is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const analysisId = Number(req.params['id']);
    const question = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!Number.isInteger(analysisId) || analysisId <= 0 || !question) {
      res.status(400).json({ error: 'Valid analysis ID and question message are required.' });
      return;
    }

    const dbUser = await resolveDbUser(req);
    const analysis = await getAnalysisByIdForUser(dbUser.id, analysisId);
    if (!analysis || !analysis.profile) {
      res.status(404).json({ error: 'Career analysis not found.' });
      return;
    }

    const historyRows = await getAssistantMessagesForAnalysis(dbUser.id, analysisId);
    const history: AssistantMessageRecord[] = historyRows.map((m) => ({
      id: m.id,
      analysisId: m.analysisId,
      role: m.role as 'user' | 'assistant',
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    }));

    const userMsg = await addAssistantMessage({
      analysisId,
      userId: dbUser.id,
      role: 'user',
      content: question,
    });

    const answer = await chatWithCareerAssistant({
      question,
      history,
      profile: {
        id: analysis.profile.id,
        title: analysis.profile.title,
        fullName: analysis.profile.fullName || '',
        email: analysis.profile.email || '',
        educationLevel: analysis.profile.educationLevel,
        experienceLevel: analysis.profile.experienceLevel,
        preferredDomains: analysis.profile.preferredDomains as string[],
        careerGoals: analysis.profile.careerGoals,
        dailyLearningHours: analysis.profile.dailyLearningHours,
        preferredDuration: analysis.preferredDuration as PreferredDuration,
        learningStyle: analysis.profile.learningStyle,
        locationMarket: analysis.profile.locationMarket,
        extractedResume: analysis.profile.extractedResume,
      },
      selectedCareerPath: analysis.selectedCareerPath || 'Target Role',
      skillGap: analysis.skillGapReport as unknown as SkillGapReport | null,
      roadmap: analysis.roadmapReport as unknown as import('./src/types/career.ts').RoadmapReport | null,
      resumeIntelligence: analysis.resumeIntelligence as unknown as ResumeIntelligenceReport | null,
      coordinator: analysis.coordinatorReport as unknown as CoordinatorReport | null,
      completedItems: analysis.completedItems as CompletedItemsState,
    });

    const assistantMsg = await addAssistantMessage({
      analysisId,
      userId: dbUser.id,
      role: 'assistant',
      content: answer,
    });

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (error) {
    console.error('Assistant chat failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to process message.';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
// ============================================================================
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CAREERFORGE AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
