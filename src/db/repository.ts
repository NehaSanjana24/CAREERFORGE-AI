import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  assistantMessages,
  careerAnalyses,
  careerProfiles,
  users,
} from './schema.ts';
import type {
  AgentTraceEntry,
  CareerPathsReport,
  CompletedItemsState,
  CoordinatorReport,
  ExtractedResumeData,
  PreferredDuration,
  ResourceLibraryReport,
  ResumeIntelligenceReport,
  RoadmapReport,
  SkillGapReport,
  UserCareerProfileInput,
} from '../types/career.ts';

export async function upsertUserByUid(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  authProvider?: string;
  passwordHash?: string | null;
}) {
  try {
    const [row] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email.toLowerCase(),
        displayName: params.displayName ?? null,
        authProvider: params.authProvider ?? 'google',
        passwordHash: params.passwordHash ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email.toLowerCase(),
          displayName: params.displayName ?? undefined,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to synchronize user account.', { cause: error });
  }
}

export async function findUserByEmail(email: string) {
  try {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Unable to look up account.', { cause: error });
  }
}

export async function findUserByUid(uid: string) {
  try {
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Unable to look up account.', { cause: error });
  }
}

export async function createOrUpdateCareerProfile(
  userId: number,
  input: UserCareerProfileInput,
) {
  try {
    const payload = {
      userId,
      title: input.title || 'Career Strategy Profile',
      fullName: input.fullName || '',
      email: input.email || '',
      educationLevel: input.educationLevel || '',
      experienceLevel: input.experienceLevel || '',
      preferredDomains: input.preferredDomains || [],
      careerGoals: input.careerGoals || '',
      dailyLearningHours: Number(input.dailyLearningHours) || 2,
      preferredDuration: input.preferredDuration || '90_days',
      learningStyle: input.learningStyle || 'Hands-on Projects',
      locationMarket: input.locationMarket || 'Global / Remote',
      resumeFileName: input.resumeFileName ?? null,
      resumeRawText: input.resumeRawText ?? null,
      extractedResume: (input.extractedResume ?? null) as Record<string, unknown> | null,
      updatedAt: new Date(),
    };

    if (input.id) {
      const [updated] = await db
        .update(careerProfiles)
        .set(payload)
        .where(and(eq(careerProfiles.id, input.id), eq(careerProfiles.userId, userId)))
        .returning();
      if (updated) return updated;
    }

    const [created] = await db.insert(careerProfiles).values(payload).returning();
    return created;
  } catch (error) {
    console.error('Failed to save career profile:', error);
    throw new Error('Failed to save career profile.', { cause: error });
  }
}

export async function getProfilesForUser(userId: number) {
  try {
    return await db
      .select()
      .from(careerProfiles)
      .where(eq(careerProfiles.userId, userId))
      .orderBy(desc(careerProfiles.updatedAt));
  } catch (error) {
    console.error('Failed to fetch profiles:', error);
    throw new Error('Failed to load career profiles.', { cause: error });
  }
}

export async function getProfileByIdForUser(userId: number, profileId: number) {
  try {
    const [row] = await db
      .select()
      .from(careerProfiles)
      .where(and(eq(careerProfiles.id, profileId), eq(careerProfiles.userId, userId)))
      .limit(1);
    return row ?? null;
  } catch (error) {
    console.error('Failed to fetch profile:', error);
    throw new Error('Failed to load career profile.', { cause: error });
  }
}

export async function createCareerAnalysisRecord(params: {
  userId: number;
  profileId: number;
  selectedCareerPath: string | null;
  preferredDuration: PreferredDuration;
  status: string;
  agentTrace: AgentTraceEntry[];
  resumeIntelligence: ResumeIntelligenceReport | null;
  skillGapReport: SkillGapReport | null;
  careerPathsReport: CareerPathsReport | null;
  roadmapReport: RoadmapReport | null;
  resourceLibrary: ResourceLibraryReport | null;
  coordinatorReport: CoordinatorReport | null;
}) {
  try {
    const [created] = await db
      .insert(careerAnalyses)
      .values({
        userId: params.userId,
        profileId: params.profileId,
        selectedCareerPath: params.selectedCareerPath,
        preferredDuration: params.preferredDuration,
        status: params.status,
        agentTrace: params.agentTrace as unknown as Record<string, unknown>[],
        resumeIntelligence: params.resumeIntelligence as unknown as Record<string, unknown> | null,
        skillGapReport: params.skillGapReport as unknown as Record<string, unknown> | null,
        careerPathsReport: params.careerPathsReport as unknown as Record<string, unknown> | null,
        roadmapReport: params.roadmapReport as unknown as Record<string, unknown> | null,
        resourceLibrary: params.resourceLibrary as unknown as Record<string, unknown> | null,
        coordinatorReport: params.coordinatorReport as unknown as Record<string, unknown> | null,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create career analysis:', error);
    throw new Error('Failed to save career analysis.', { cause: error });
  }
}

export async function updateCareerAnalysisRecord(
  userId: number,
  analysisId: number,
  patch: Partial<{
    selectedCareerPath: string | null;
    preferredDuration: PreferredDuration;
    status: string;
    agentTrace: AgentTraceEntry[];
    resumeIntelligence: ResumeIntelligenceReport | null;
    skillGapReport: SkillGapReport | null;
    careerPathsReport: CareerPathsReport | null;
    roadmapReport: RoadmapReport | null;
    resourceLibrary: ResourceLibraryReport | null;
    coordinatorReport: CoordinatorReport | null;
    completedItems: CompletedItemsState;
  }>,
) {
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (patch.selectedCareerPath !== undefined) updatePayload['selectedCareerPath'] = patch.selectedCareerPath;
    if (patch.preferredDuration !== undefined) updatePayload['preferredDuration'] = patch.preferredDuration;
    if (patch.status !== undefined) updatePayload['status'] = patch.status;
    if (patch.agentTrace !== undefined) updatePayload['agentTrace'] = patch.agentTrace;
    if (patch.resumeIntelligence !== undefined) updatePayload['resumeIntelligence'] = patch.resumeIntelligence;
    if (patch.skillGapReport !== undefined) updatePayload['skillGapReport'] = patch.skillGapReport;
    if (patch.careerPathsReport !== undefined) updatePayload['careerPathsReport'] = patch.careerPathsReport;
    if (patch.roadmapReport !== undefined) updatePayload['roadmapReport'] = patch.roadmapReport;
    if (patch.resourceLibrary !== undefined) updatePayload['resourceLibrary'] = patch.resourceLibrary;
    if (patch.coordinatorReport !== undefined) updatePayload['coordinatorReport'] = patch.coordinatorReport;
    if (patch.completedItems !== undefined) updatePayload['completedItems'] = patch.completedItems;

    const [updated] = await db
      .update(careerAnalyses)
      .set(updatePayload)
      .where(and(eq(careerAnalyses.id, analysisId), eq(careerAnalyses.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update career analysis:', error);
    throw new Error('Failed to update career analysis.', { cause: error });
  }
}

export async function getAnalysesForUser(userId: number) {
  try {
    const rows = await db
      .select({
        analysis: careerAnalyses,
        profile: careerProfiles,
      })
      .from(careerAnalyses)
      .innerJoin(careerProfiles, eq(careerAnalyses.profileId, careerProfiles.id))
      .where(eq(careerAnalyses.userId, userId))
      .orderBy(desc(careerAnalyses.updatedAt));

    return rows.map((r) => ({
      ...r.analysis,
      profile: {
        ...r.profile,
        extractedResume: r.profile.extractedResume as ExtractedResumeData | null,
      },
    }));
  } catch (error) {
    console.error('Failed to list analyses:', error);
    throw new Error('Failed to load saved career analyses.', { cause: error });
  }
}

export async function getAnalysisByIdForUser(userId: number, analysisId: number) {
  try {
    const [row] = await db
      .select({
        analysis: careerAnalyses,
        profile: careerProfiles,
      })
      .from(careerAnalyses)
      .innerJoin(careerProfiles, eq(careerAnalyses.profileId, careerProfiles.id))
      .where(and(eq(careerAnalyses.id, analysisId), eq(careerAnalyses.userId, userId)))
      .limit(1);

    if (!row) return null;
    return {
      ...row.analysis,
      profile: {
        ...row.profile,
        extractedResume: row.profile.extractedResume as ExtractedResumeData | null,
      },
    };
  } catch (error) {
    console.error('Failed to fetch analysis:', error);
    throw new Error('Failed to load career analysis.', { cause: error });
  }
}

export async function deleteAnalysisForUser(userId: number, analysisId: number) {
  try {
    const [deleted] = await db
      .delete(careerAnalyses)
      .where(and(eq(careerAnalyses.id, analysisId), eq(careerAnalyses.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete analysis:', error);
    throw new Error('Failed to delete career analysis.', { cause: error });
  }
}

export async function getAssistantMessagesForAnalysis(userId: number, analysisId: number) {
  try {
    return await db
      .select()
      .from(assistantMessages)
      .where(and(eq(assistantMessages.analysisId, analysisId), eq(assistantMessages.userId, userId)))
      .orderBy(assistantMessages.createdAt);
  } catch (error) {
    console.error('Failed to fetch assistant messages:', error);
    throw new Error('Failed to load chat history.', { cause: error });
  }
}

export async function addAssistantMessage(params: {
  analysisId: number;
  userId: number;
  role: 'user' | 'assistant';
  content: string;
}) {
  try {
    const [row] = await db
      .insert(assistantMessages)
      .values({
        analysisId: params.analysisId,
        userId: params.userId,
        role: params.role,
        content: params.content,
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save assistant message:', error);
    throw new Error('Failed to save chat message.', { cause: error });
  }
}
