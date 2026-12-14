export type PreferredDuration =
  | '30_days'
  | '60_days'
  | '90_days'
  | '6_months'
  | '12_months';

export type SkillCategory = 'strong' | 'intermediate' | 'beginner' | 'missing';

export interface ExtractedResumeData {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  technicalSkills: Array<{
    name: string;
    proficiency: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
    evidence: string;
  }>;
  softSkills: string[];
  education: Array<{
    degree: string;
    institution: string;
    year: string;
    field: string;
  }>;
  experience: Array<{
    role: string;
    company: string;
    duration: string;
    highlights: string[];
  }>;
  certifications: string[];
  projects: Array<{
    name: string;
    description: string;
    technologies: string[];
  }>;
  missingInformation: string[];
  extractionConfidenceNote: string;
}

export interface UserCareerProfileInput {
  id?: number;
  title: string;
  fullName: string;
  email: string;
  educationLevel: string;
  experienceLevel: string;
  preferredDomains: string[];
  careerGoals: string;
  dailyLearningHours: number;
  preferredDuration: PreferredDuration;
  learningStyle: string;
  locationMarket: string;
  resumeFileName?: string | null;
  resumeRawText?: string | null;
  extractedResume?: ExtractedResumeData | null;
}

export interface AgentTraceEntry {
  agentId: 'resume_intelligence' | 'skill_gap' | 'career_path' | 'roadmap' | 'resource' | 'coordinator';
  agentName: string;
  role: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  summary: string;
  error?: string;
}

export interface ResumeIntelligenceReport {
  candidateSummary: string;
  totalTechnicalSkills: number;
  totalSoftSkills: number;
  experienceYearsEstimate: string;
  strengths: string[];
  improvementSuggestions: string[];
  atsCompatibilityAnalysis: {
    estimatedAlignmentBand: 'Strong' | 'Moderate' | 'Needs Improvement';
    disclaimer: string;
    formattingFindings: string[];
    keywordAlignmentFindings: string[];
    actionableFixes: string[];
  };
  missingInformation: string[];
}

export interface SkillGapItem {
  skill: string;
  category: SkillCategory;
  currentProficiency: number; // 0-100
  requiredProficiency: number; // 0-100
  gapPercentage: number; // 0-100
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  transferableFrom?: string;
  recommendation: string;
}

export interface SkillGapReport {
  targetRoleEvaluated: string;
  readinessScore: number; // 0-100
  overallGapPercentage: number; // 0-100
  methodologyExplanation: string;
  counts: {
    strong: number;
    intermediate: number;
    beginner: number;
    missing: number;
  };
  skills: SkillGapItem[];
  transferableStrengths: string[];
}

export interface CareerPathOption {
  id: string;
  title: string;
  compatibilityScore: number; // 0-100
  compatibilityMethodology: string;
  whyItMatches: string;
  requiredQualifications: string[];
  coreSkillsRequired: string[];
  skillCompatibilityRating: string;
  learningDifficulty: 'Low' | 'Moderate' | 'High' | 'Very High';
  marketRelevanceNote: string;
  growthOpportunities: string[];
  estimatedPreparationTime: string;
}

export interface CareerPathsReport {
  selectedCareerPath: string;
  paths: CareerPathOption[];
  comparisonSummary: string;
}

export interface RoadmapPhase {
  phaseNumber: number;
  phaseTitle: string;
  estimatedDuration: string;
  learningObjectives: string[];
  topicsToCover: string[];
  skillsToAcquire: string[];
  practicalAssignments: string[];
  milestones: Array<{
    id: string;
    title: string;
    deliverable: string;
  }>;
  completionCriteria: string[];
}

export interface WeeklyTask {
  id: string;
  weekLabel: string;
  focusArea: string;
  tasks: string[];
  estimatedHours: number;
}

export interface RoadmapReport {
  targetCareerPath: string;
  selectedDurationLabel: string;
  dailyHoursBudget: number;
  pacingDisclaimer: string;
  phases: RoadmapPhase[];
  weeklyPlan: WeeklyTask[];
}

export type ResourceCategory =
  | 'Free Online Courses'
  | 'Paid Courses'
  | 'YouTube Tutorials'
  | 'Official Documentation'
  | 'Technical Books'
  | 'Practice Platforms'
  | 'GitHub Repositories'
  | 'Certifications'
  | 'Project Ideas';

export interface LearningResourceItem {
  id: string;
  skillGapTarget: string;
  category: ResourceCategory;
  name: string;
  platform: string;
  description: string;
  difficultyLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedLearningTime: string;
  costType: 'Free' | 'Paid' | 'Freemium';
  url: string;
  verifiedViaSearch: boolean;
}

export interface ResourceLibraryReport {
  resources: LearningResourceItem[];
  verificationNote: string;
  groundingSources: Array<{
    title: string;
    url: string;
  }>;
}

export interface CoordinatorReport {
  executiveStrategy: string;
  validationStatus: 'Validated' | 'Validated with Warnings';
  consistencyChecks: Array<{
    check: string;
    status: 'Passed' | 'Adjusted';
    detail: string;
  }>;
  conflictResolutions: string[];
  prioritizedSkillGaps: Array<{
    rank: number;
    skill: string;
    rationale: string;
  }>;
  immediateNextSteps: string[];
}

export interface CompletedItemsState {
  skills: string[];
  milestones: string[];
  tasks: string[];
  bookmarkedResources: string[];
  weeklyGoalHours: number;
}

export interface CareerAnalysisRecord {
  id: number;
  userId: number;
  profileId: number;
  selectedCareerPath: string | null;
  preferredDuration: PreferredDuration;
  status: 'pending' | 'running' | 'completed' | 'failed';
  agentTrace: AgentTraceEntry[];
  resumeIntelligence: ResumeIntelligenceReport | null;
  skillGapReport: SkillGapReport | null;
  careerPathsReport: CareerPathsReport | null;
  roadmapReport: RoadmapReport | null;
  resourceLibrary: ResourceLibraryReport | null;
  coordinatorReport: CoordinatorReport | null;
  completedItems: CompletedItemsState;
  createdAt: string;
  updatedAt: string;
  profile?: UserCareerProfileInput;
}

export interface AssistantMessageRecord {
  id: number;
  analysisId: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}
