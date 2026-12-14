import { relations } from 'drizzle-orm';
import { integer, jsonb, pgTable, real, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name'),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('google'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const careerProfiles = pgTable('career_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  fullName: text('full_name'),
  email: text('email'),
  educationLevel: text('education_level').notNull().default(''),
  experienceLevel: text('experience_level').notNull().default(''),
  preferredDomains: jsonb('preferred_domains').$type<string[]>().notNull().default([]),
  careerGoals: text('career_goals').notNull().default(''),
  dailyLearningHours: real('daily_learning_hours').notNull().default(2),
  preferredDuration: text('preferred_duration').notNull().default('90_days'),
  learningStyle: text('learning_style').notNull().default('Hands-on Projects'),
  locationMarket: text('location_market').notNull().default('Global / Remote'),
  resumeFileName: text('resume_file_name'),
  resumeRawText: text('resume_raw_text'),
  extractedResume: jsonb('extracted_resume').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const careerAnalyses = pgTable('career_analyses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  profileId: integer('profile_id')
    .references(() => careerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  selectedCareerPath: text('selected_career_path'),
  preferredDuration: text('preferred_duration').notNull().default('90_days'),
  status: text('status').notNull().default('pending'),
  agentTrace: jsonb('agent_trace').$type<Record<string, unknown>[]>().notNull().default([]),
  resumeIntelligence: jsonb('resume_intelligence').$type<Record<string, unknown>>(),
  skillGapReport: jsonb('skill_gap_report').$type<Record<string, unknown>>(),
  careerPathsReport: jsonb('career_paths_report').$type<Record<string, unknown>>(),
  roadmapReport: jsonb('roadmap_report').$type<Record<string, unknown>>(),
  resourceLibrary: jsonb('resource_library').$type<Record<string, unknown>>(),
  coordinatorReport: jsonb('coordinator_report').$type<Record<string, unknown>>(),
  completedItems: jsonb('completed_items')
    .$type<{
      skills: string[];
      milestones: string[];
      tasks: string[];
      bookmarkedResources: string[];
      weeklyGoalHours: number;
    }>()
    .notNull()
    .default({
      skills: [],
      milestones: [],
      tasks: [],
      bookmarkedResources: [],
      weeklyGoalHours: 14,
    }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assistantMessages = pgTable('assistant_messages', {
  id: serial('id').primaryKey(),
  analysisId: integer('analysis_id')
    .references(() => careerAnalyses.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  profiles: many(careerProfiles),
  analyses: many(careerAnalyses),
  messages: many(assistantMessages),
}));

export const careerProfilesRelations = relations(careerProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [careerProfiles.userId],
    references: [users.id],
  }),
  analyses: many(careerAnalyses),
}));

export const careerAnalysesRelations = relations(careerAnalyses, ({ one, many }) => ({
  user: one(users, {
    fields: [careerAnalyses.userId],
    references: [users.id],
  }),
  profile: one(careerProfiles, {
    fields: [careerAnalyses.profileId],
    references: [careerProfiles.id],
  }),
  messages: many(assistantMessages),
}));
