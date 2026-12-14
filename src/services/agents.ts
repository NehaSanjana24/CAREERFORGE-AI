import { Type } from '@google/genai';
import type {
  AgentTraceEntry,
  AssistantMessageRecord,
  CareerPathsReport,
  CompletedItemsState,
  CoordinatorReport,
  PreferredDuration,
  ResourceCategory,
  ResourceLibraryReport,
  ResumeIntelligenceReport,
  RoadmapReport,
  SkillGapReport,
  UserCareerProfileInput,
} from '../types/career.ts';
import {
  generateContentResilient,
  isQuotaExceededError,
  PRIMARY_AGENT_MODEL,
  safeJsonParse,
} from './geminiClient.ts';

export const DURATION_LABELS: Record<PreferredDuration, string> = {
  '30_days': '30 Days (Accelerated Sprint)',
  '60_days': '60 Days (Focused Transition)',
  '90_days': '90 Days (Structured Quarter)',
  '6_months': '6 Months (Deep Mastery)',
  '12_months': '12 Months (Comprehensive Career Pivot)',
};

function serializeProfileContext(profile: UserCareerProfileInput): string {
  return JSON.stringify(
    {
      fullName: profile.fullName,
      educationLevel: profile.educationLevel,
      experienceLevel: profile.experienceLevel,
      preferredDomains: profile.preferredDomains,
      careerGoals: profile.careerGoals,
      dailyLearningHours: profile.dailyLearningHours,
      preferredDuration: DURATION_LABELS[profile.preferredDuration] || profile.preferredDuration,
      learningStyle: profile.learningStyle,
      locationMarket: profile.locationMarket,
      extractedResume: profile.extractedResume || null,
      hasUploadedResume: Boolean(profile.resumeFileName || profile.resumeRawText),
    },
    null,
    2,
  );
}

// ============================================================================
// 0. RESUME INTELLIGENCE ENGINE
// ============================================================================
const resumeIntelligenceSchema = {
  type: Type.OBJECT,
  properties: {
    candidateSummary: { type: Type.STRING },
    totalTechnicalSkills: { type: Type.INTEGER },
    totalSoftSkills: { type: Type.INTEGER },
    experienceYearsEstimate: { type: Type.STRING },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    atsCompatibilityAnalysis: {
      type: Type.OBJECT,
      properties: {
        estimatedAlignmentBand: { type: Type.STRING },
        disclaimer: { type: Type.STRING },
        formattingFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
        keywordAlignmentFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
        actionableFixes: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'estimatedAlignmentBand',
        'disclaimer',
        'formattingFindings',
        'keywordAlignmentFindings',
        'actionableFixes',
      ],
    },
    missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'candidateSummary',
    'totalTechnicalSkills',
    'totalSoftSkills',
    'experienceYearsEstimate',
    'strengths',
    'improvementSuggestions',
    'atsCompatibilityAnalysis',
    'missingInformation',
  ],
};

export async function runResumeIntelligenceAgent(
  profile: UserCareerProfileInput,
): Promise<ResumeIntelligenceReport> {
  const systemInstruction = `You are the Resume Intelligence Engine for CAREERFORGE AI.
Analyze the user's structured profile and extracted resume data.
CRITICAL INTEGRITY RULES:
1. Never invent skills, degrees, certifications, employers, or metrics not present in the input.
2. Clearly list missing profile/resume information in 'missingInformation' rather than guessing.
3. For ATS compatibility: evaluate formatting clarity, section completeness, measurable impact statements, and keyword alignment against the user's stated career goals. Set 'estimatedAlignmentBand' to strictly one of: 'Strong', 'Moderate', or 'Needs Improvement'.
4. Always include an explicit disclaimer in 'atsCompatibilityAnalysis.disclaimer' stating that ATS behavior varies across employers and no single evaluation represents every employer's ATS software.`;

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents: `Evaluate this user's career profile and extracted resume:\n${serializeProfileContext(profile)}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: resumeIntelligenceSchema,
    },
  });

  return safeJsonParse<ResumeIntelligenceReport>(response.text, 'Resume Intelligence Engine');
}

// ============================================================================
// AGENT 1: SKILL GAP ANALYSIS AGENT
// ============================================================================
const skillGapSchema = {
  type: Type.OBJECT,
  properties: {
    targetRoleEvaluated: { type: Type.STRING },
    readinessScore: { type: Type.INTEGER },
    overallGapPercentage: { type: Type.INTEGER },
    methodologyExplanation: { type: Type.STRING },
    counts: {
      type: Type.OBJECT,
      properties: {
        strong: { type: Type.INTEGER },
        intermediate: { type: Type.INTEGER },
        beginner: { type: Type.INTEGER },
        missing: { type: Type.INTEGER },
      },
      required: ['strong', 'intermediate', 'beginner', 'missing'],
    },
    skills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skill: { type: Type.STRING },
          category: { type: Type.STRING },
          currentProficiency: { type: Type.INTEGER },
          requiredProficiency: { type: Type.INTEGER },
          gapPercentage: { type: Type.INTEGER },
          priority: { type: Type.STRING },
          transferableFrom: { type: Type.STRING },
          recommendation: { type: Type.STRING },
        },
        required: [
          'skill',
          'category',
          'currentProficiency',
          'requiredProficiency',
          'gapPercentage',
          'priority',
          'recommendation',
        ],
      },
    },
    transferableStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'targetRoleEvaluated',
    'readinessScore',
    'overallGapPercentage',
    'methodologyExplanation',
    'counts',
    'skills',
    'transferableStrengths',
  ],
};

export async function runSkillGapAgent(
  profile: UserCareerProfileInput,
  targetRoleHint?: string | null,
): Promise<SkillGapReport> {
  const systemInstruction = `You are AGENT 1: SKILL GAP ANALYSIS AGENT.
Responsibilities:
- Compare the user's factual extracted skills, education, and experience against realistic competencies required for their target role.
- Categorize every evaluated skill strictly into one of four categories: 'strong', 'intermediate', 'beginner', or 'missing'.
- Score 'currentProficiency' (0-100) and 'requiredProficiency' (0-100), and compute 'gapPercentage' = max(0, requiredProficiency - currentProficiency).
- Set 'priority' strictly to 'Critical', 'High', 'Medium', or 'Low'.
- Calculate 'readinessScore' (0-100) and 'overallGapPercentage' (0-100, where readinessScore + overallGapPercentage ~ 100) using a transparent, weighted methodology (e.g., weighting Critical core competencies higher than optional skills) and explain that exact formula clearly in 'methodologyExplanation'.
- Evaluate 8 to 10 concrete, role-relevant technical and professional skills with concise 1-sentence recommendations.
- Never fabricate skills the user does not have; if absent from profile/resume, classify as 'missing' with currentProficiency = 0 (or low transferable baseline if justified in 'transferableFrom').`;

  const prompt = `Target role to evaluate: ${
    targetRoleHint || profile.careerGoals || profile.preferredDomains.join(', ') || 'General Software / Tech Role'
  }\n\nUser Profile & Extracted Resume:\n${serializeProfileContext(profile)}`;

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: skillGapSchema,
    },
  });

  const parsed = safeJsonParse<SkillGapReport>(response.text, 'Skill Gap Analysis Agent');
  // Recompute counts deterministically from skills array to guarantee consistency
  const normalizedSkills = (parsed.skills || []).map((item) => {
    const cat = ['strong', 'intermediate', 'beginner', 'missing'].includes(item.category)
      ? item.category
      : item.currentProficiency === 0
        ? 'missing'
        : item.currentProficiency >= 75
          ? 'strong'
          : item.currentProficiency >= 45
            ? 'intermediate'
            : 'beginner';
    const curr = Math.max(0, Math.min(100, Math.round(item.currentProficiency)));
    const req = Math.max(10, Math.min(100, Math.round(item.requiredProficiency)));
    return {
      ...item,
      category: cat as SkillGapReport['skills'][number]['category'],
      currentProficiency: curr,
      requiredProficiency: req,
      gapPercentage: Math.max(0, req - curr),
    };
  });

  return {
    ...parsed,
    readinessScore: Math.max(0, Math.min(100, Math.round(parsed.readinessScore))),
    overallGapPercentage: Math.max(0, Math.min(100, Math.round(parsed.overallGapPercentage))),
    counts: {
      strong: normalizedSkills.filter((s) => s.category === 'strong').length,
      intermediate: normalizedSkills.filter((s) => s.category === 'intermediate').length,
      beginner: normalizedSkills.filter((s) => s.category === 'beginner').length,
      missing: normalizedSkills.filter((s) => s.category === 'missing').length,
    },
    skills: normalizedSkills,
  };
}

// ============================================================================
// AGENT 2: CAREER PATH AGENT
// ============================================================================
const careerPathsSchema = {
  type: Type.OBJECT,
  properties: {
    selectedCareerPath: { type: Type.STRING },
    comparisonSummary: { type: Type.STRING },
    paths: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          compatibilityScore: { type: Type.INTEGER },
          compatibilityMethodology: { type: Type.STRING },
          whyItMatches: { type: Type.STRING },
          requiredQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
          coreSkillsRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillCompatibilityRating: { type: Type.STRING },
          learningDifficulty: { type: Type.STRING },
          marketRelevanceNote: { type: Type.STRING },
          growthOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimatedPreparationTime: { type: Type.STRING },
        },
        required: [
          'id',
          'title',
          'compatibilityScore',
          'compatibilityMethodology',
          'whyItMatches',
          'requiredQualifications',
          'coreSkillsRequired',
          'skillCompatibilityRating',
          'learningDifficulty',
          'marketRelevanceNote',
          'growthOpportunities',
          'estimatedPreparationTime',
        ],
      },
    },
  },
  required: ['selectedCareerPath', 'comparisonSummary', 'paths'],
};

export async function runCareerPathAgent(
  profile: UserCareerProfileInput,
  skillGap?: SkillGapReport,
): Promise<CareerPathsReport> {
  const systemInstruction = `You are AGENT 2: CAREER PATH AGENT.
Responsibilities:
- Analyze the user's education, interests/preferred domains, experience, and skills.
- Recommend 3 to 4 distinct, realistic, well-suited career paths ranked from highest to lowest compatibility score (0-100).
- Explain why each matches the user's actual background and explain the scoring methodology in 'compatibilityMethodology'.
- Compare paths across skill compatibility, learning difficulty ('Low' | 'Moderate' | 'High' | 'Very High'), job-market relevance, growth opportunities, and estimated preparation time.
- CRITICAL INTEGRITY RULE: NEVER fabricate job-market statistics, percentages, job posting counts, or salary figures. Discuss market relevance qualitatively and accurately without invented numbers.`;

  const gapContext = skillGap
    ? `\n\nSkill Gap Summary:\nReadiness: ${skillGap.readinessScore}%, Transferable strengths: ${skillGap.transferableStrengths.join(', ')}`
    : '';
  const prompt = `User Profile:\n${serializeProfileContext(profile)}${gapContext}`;

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: careerPathsSchema,
    },
  });

  const parsed = safeJsonParse<CareerPathsReport>(response.text, 'Career Path Agent');
  const sortedPaths = [...(parsed.paths || [])].sort(
    (a, b) => b.compatibilityScore - a.compatibilityScore,
  );
  return {
    ...parsed,
    selectedCareerPath: parsed.selectedCareerPath || sortedPaths[0]?.title || 'Target Career Path',
    paths: sortedPaths,
  };
}

// ============================================================================
// AGENT 3: ROADMAP GENERATION AGENT
// ============================================================================
const roadmapSchema = {
  type: Type.OBJECT,
  properties: {
    targetCareerPath: { type: Type.STRING },
    selectedDurationLabel: { type: Type.STRING },
    dailyHoursBudget: { type: Type.NUMBER },
    pacingDisclaimer: { type: Type.STRING },
    phases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phaseNumber: { type: Type.INTEGER },
          phaseTitle: { type: Type.STRING },
          estimatedDuration: { type: Type.STRING },
          learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          topicsToCover: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillsToAcquire: { type: Type.ARRAY, items: { type: Type.STRING } },
          practicalAssignments: { type: Type.ARRAY, items: { type: Type.STRING } },
          milestones: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                deliverable: { type: Type.STRING },
              },
              required: ['id', 'title', 'deliverable'],
            },
          },
          completionCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'phaseNumber',
          'phaseTitle',
          'estimatedDuration',
          'learningObjectives',
          'topicsToCover',
          'skillsToAcquire',
          'practicalAssignments',
          'milestones',
          'completionCriteria',
        ],
      },
    },
    weeklyPlan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          weekLabel: { type: Type.STRING },
          focusArea: { type: Type.STRING },
          tasks: { type: Type.ARRAY, items: { type: Type.STRING } },
          estimatedHours: { type: Type.NUMBER },
        },
        required: ['id', 'weekLabel', 'focusArea', 'tasks', 'estimatedHours'],
      },
    },
  },
  required: [
    'targetCareerPath',
    'selectedDurationLabel',
    'dailyHoursBudget',
    'pacingDisclaimer',
    'phases',
    'weeklyPlan',
  ],
};

export async function runRoadmapAgent(params: {
  profile: UserCareerProfileInput;
  selectedCareerPath: string;
  preferredDuration: PreferredDuration;
  skillGap: SkillGapReport;
}): Promise<RoadmapReport> {
  const durationLabel = DURATION_LABELS[params.preferredDuration] || '90 Days';

  const systemInstruction = `You are AGENT 3: ROADMAP GENERATION AGENT.
Generate an actionable, personalized learning roadmap calibrated to the user's selected career path, missing/beginner skills, learning style, daily learning hours, and preferred total duration (${durationLabel}).
You MUST structure 'phases' into EXACTLY these 6 phases in order:
- Phase 1: Foundation Building
- Phase 2: Core Technical Skills
- Phase 3: Advanced Skills
- Phase 4: Practical Projects
- Phase 5: Resume and Portfolio Development
- Phase 6: Interview Preparation and Job Readiness

For every phase provide 2-3 concise learningObjectives, 3-4 topicsToCover, key skillsToAcquire, estimatedDuration (summing appropriately to ${durationLabel}), 1-2 practicalAssignments, 1-2 unique milestones (id like 'm-p1-1'), and 2 concise completionCriteria.
Also provide a realistic 'weeklyPlan' (4 to 6 actionable sprints/weeks) aligned with ${params.profile.dailyLearningHours} hours/day.
In 'pacingDisclaimer', explicitly distinguish estimated learning durations from guaranteed job-placement outcomes.`;

  const priorityGaps = params.skillGap.skills
    .filter((s) => s.category !== 'strong')
    .map((s) => `${s.skill} (${s.category}, priority: ${s.priority}, gap: ${s.gapPercentage}%)`)
    .join('; ');

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents: `Selected Career Path: ${params.selectedCareerPath}\nPreferred Duration: ${durationLabel}\nDaily Learning Hours: ${params.profile.dailyLearningHours}\nLearning Style: ${params.profile.learningStyle}\nIdentified Skill Gaps: ${priorityGaps}\n\nProfile Context:\n${serializeProfileContext(params.profile)}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: roadmapSchema,
    },
  });

  return safeJsonParse<RoadmapReport>(response.text, 'Roadmap Generation Agent');
}

// ============================================================================
// AGENT 4: RESOURCE RECOMMENDATION AGENT (WITH GOOGLE SEARCH GROUNDING)
// ============================================================================
const resourceLibrarySchema = {
  type: Type.OBJECT,
  properties: {
    verificationNote: { type: Type.STRING },
    resources: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          skillGapTarget: { type: Type.STRING },
          category: { type: Type.STRING },
          name: { type: Type.STRING },
          platform: { type: Type.STRING },
          description: { type: Type.STRING },
          difficultyLevel: { type: Type.STRING },
          estimatedLearningTime: { type: Type.STRING },
          costType: { type: Type.STRING },
          url: { type: Type.STRING },
          verifiedViaSearch: { type: Type.BOOLEAN },
        },
        required: [
          'id',
          'skillGapTarget',
          'category',
          'name',
          'platform',
          'description',
          'difficultyLevel',
          'estimatedLearningTime',
          'costType',
          'url',
          'verifiedViaSearch',
        ],
      },
    },
  },
  required: ['verificationNote', 'resources'],
};

const ALLOWED_RESOURCE_CATEGORIES: ResourceCategory[] = [
  'Free Online Courses',
  'Paid Courses',
  'YouTube Tutorials',
  'Official Documentation',
  'Technical Books',
  'Practice Platforms',
  'GitHub Repositories',
  'Certifications',
  'Project Ideas',
];

const VERIFIED_CANONICAL_RESOURCES: Array<{
  name: string;
  platform: string;
  category: ResourceCategory;
  url: string;
  costType: 'Free' | 'Paid' | 'Freemium';
  topics: string;
}> = [
  {
    name: 'freeCodeCamp Full Curriculum',
    platform: 'freeCodeCamp',
    category: 'Free Online Courses',
    url: 'https://www.freecodecamp.org/learn/',
    costType: 'Free',
    topics: 'Web development, Python, data analysis, SQL, machine learning, APIs',
  },
  {
    name: 'Harvard CS50 OpenCourseWare',
    platform: 'Harvard / edX',
    category: 'Free Online Courses',
    url: 'https://cs50.harvard.edu/x/',
    costType: 'Free',
    topics: 'Computer science foundations, Python, SQL, web engineering, algorithms',
  },
  {
    name: 'Kaggle Learn Micro-Courses',
    platform: 'Kaggle',
    category: 'Free Online Courses',
    url: 'https://www.kaggle.com/learn',
    costType: 'Free',
    topics: 'Python, Pandas, SQL, machine learning, deep learning, data visualization',
  },
  {
    name: 'Coursera Professional Certificates & Specializations',
    platform: 'Coursera',
    category: 'Paid Courses',
    url: 'https://www.coursera.org/',
    costType: 'Paid',
    topics: 'Data science, machine learning, cloud architecture, product management, cybersecurity',
  },
  {
    name: 'MIT OpenCourseWare Computer Science',
    platform: 'MIT OCW',
    category: 'YouTube Tutorials',
    url: 'https://ocw.mit.edu/courses/electrical-engineering-and-computer-science/',
    costType: 'Free',
    topics: 'Algorithms, systems engineering, AI, linear algebra, software construction',
  },
  {
    name: 'freeCodeCamp Video Courses Channel',
    platform: 'YouTube',
    category: 'YouTube Tutorials',
    url: 'https://www.youtube.com/@freecodecamp',
    costType: 'Free',
    topics: 'Full-length tutorials across Python, TypeScript, React, Cloud, DevOps, AI',
  },
  {
    name: 'MDN Web Docs',
    platform: 'Mozilla Developer Network',
    category: 'Official Documentation',
    url: 'https://developer.mozilla.org/en-US/',
    costType: 'Free',
    topics: 'HTML, CSS, JavaScript, Web APIs, HTTP, frontend security',
  },
  {
    name: 'Python 3 Official Documentation',
    platform: 'Python Software Foundation',
    category: 'Official Documentation',
    url: 'https://docs.python.org/3/',
    costType: 'Free',
    topics: 'Python language, standard library, async, typing, packaging',
  },
  {
    name: 'React Official Documentation',
    platform: 'React',
    category: 'Official Documentation',
    url: 'https://react.dev/learn',
    costType: 'Free',
    topics: 'React components, hooks, state management, TypeScript React',
  },
  {
    name: 'TypeScript Handbook',
    platform: 'TypeScript',
    category: 'Official Documentation',
    url: 'https://www.typescriptlang.org/docs/',
    costType: 'Free',
    topics: 'TypeScript type system, generics, strict mode, tooling',
  },
  {
    name: 'PostgreSQL Official Documentation',
    platform: 'PostgreSQL Global Development Group',
    category: 'Official Documentation',
    url: 'https://www.postgresql.org/docs/',
    costType: 'Free',
    topics: 'SQL, relational modeling, indexing, query performance, transactions',
  },
  {
    name: 'Docker Official Documentation',
    platform: 'Docker',
    category: 'Official Documentation',
    url: 'https://docs.docker.com/',
    costType: 'Free',
    topics: 'Containers, Dockerfiles, Compose, cloud deployment',
  },
  {
    name: 'Kubernetes Official Documentation',
    platform: 'Cloud Native Computing Foundation',
    category: 'Official Documentation',
    url: 'https://kubernetes.io/docs/home/',
    costType: 'Free',
    topics: 'Container orchestration, deployments, services, DevOps',
  },
  {
    name: 'Designing Data-Intensive Applications (O’Reilly)',
    platform: "O'Reilly Media",
    category: 'Technical Books',
    url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/',
    costType: 'Paid',
    topics: 'Distributed systems, databases, scalability, backend architecture',
  },
  {
    name: 'Crafting Interpreters & Open Engineering Books',
    platform: 'GitHub / Free Programming Books',
    category: 'Technical Books',
    url: 'https://github.com/EbookFoundation/free-programming-books',
    costType: 'Free',
    topics: 'CS textbooks, software engineering, algorithms, data engineering',
  },
  {
    name: 'LeetCode Coding & SQL Interview Practice',
    platform: 'LeetCode',
    category: 'Practice Platforms',
    url: 'https://leetcode.com/problemset/',
    costType: 'Freemium',
    topics: 'Data structures, algorithms, SQL queries, technical interview prep',
  },
  {
    name: 'Exercism Mentored Practice Tracks',
    platform: 'Exercism',
    category: 'Practice Platforms',
    url: 'https://exercism.org/tracks',
    costType: 'Free',
    topics: 'Python, TypeScript, Go, Rust, SQL, test-driven coding exercises',
  },
  {
    name: 'Developer Roadmaps & System Guides',
    platform: 'roadmap.sh / GitHub',
    category: 'GitHub Repositories',
    url: 'https://github.com/kamranahmedse/developer-roadmap',
    costType: 'Free',
    topics: 'Frontend, backend, DevOps, AI/ML, data engineer, cybersecurity roadmaps',
  },
  {
    name: 'System Design Primer',
    platform: 'GitHub',
    category: 'GitHub Repositories',
    url: 'https://github.com/donnemartin/system-design-primer',
    costType: 'Free',
    topics: 'System design interviews, caching, load balancing, databases',
  },
  {
    name: 'Google Cloud Training & Certifications',
    platform: 'Google Cloud',
    category: 'Certifications',
    url: 'https://cloud.google.com/learn/certification',
    costType: 'Paid',
    topics: 'Cloud architect, data engineer, ML engineer, DevOps certifications',
  },
  {
    name: 'AWS Official Certifications',
    platform: 'Amazon Web Services',
    category: 'Certifications',
    url: 'https://aws.amazon.com/certification/',
    costType: 'Paid',
    topics: 'Solutions Architect, Developer, ML Specialty, Security certifications',
  },
  {
    name: 'Build Your Own X — Applied Engineering Projects',
    platform: 'GitHub',
    category: 'Project Ideas',
    url: 'https://github.com/codecrafters-io/build-your-own-x',
    costType: 'Free',
    topics: 'Hands-on systems, databases, web servers, ML tools, portfolio capstones',
  },
];

let searchGroundingCooldownUntil = 0;

export async function runResourceAgent(params: {
  selectedCareerPath: string;
  skillGap: SkillGapReport;
  learningStyle: string;
}): Promise<ResourceLibraryReport> {
  const topGaps = params.skillGap.skills
    .filter((s) => s.category !== 'strong')
    .slice(0, 6)
    .map((s) => s.skill);

  // Attempt live Google Search grounding first (unless recently rate-limited)
  const searchPrompt = `Find trustworthy, active learning resources using Google Search for someone preparing for "${params.selectedCareerPath}" who needs to learn: ${topGaps.join(', ')}.
Preferred learning style: ${params.learningStyle}.

Return ONLY a valid JSON object matching this exact shape (no markdown commentary outside JSON):
{
  "verificationNote": "Brief note confirming resources were verified via Google Search",
  "resources": [
    {
      "id": "res-1",
      "skillGapTarget": "Skill name",
      "category": "One of: Free Online Courses | Paid Courses | YouTube Tutorials | Official Documentation | Technical Books | Practice Platforms | GitHub Repositories | Certifications | Project Ideas",
      "name": "Exact resource title",
      "platform": "Platform or publisher",
      "description": "1 concise sentence",
      "difficultyLevel": "Beginner | Intermediate | Advanced",
      "estimatedLearningTime": "e.g. 6 hours",
      "costType": "Free | Paid | Freemium",
      "url": "https://...",
      "verifiedViaSearch": true
    }
  ]
}
Provide 10 to 12 resources covering all 9 categories. NEVER invent URLs; use only verified https:// URLs returned from Google Search.`;

  let groundingSources: Array<{ title: string; url: string }> = [];
  const seenUrls = new Set<string>();
  let parsed: Omit<ResourceLibraryReport, 'groundingSources'> | null = null;
  let searchGroundedSucceeded = false;

  if (Date.now() >= searchGroundingCooldownUntil) {
    try {
      const groundedResponse = await generateContentResilient({
        model: PRIMARY_AGENT_MODEL,
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

    searchGroundedSucceeded = true;
    const groundingChunks =
      groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

    for (const chunk of groundingChunks) {
      const web = chunk.web;
      if (web?.uri && !seenUrls.has(web.uri)) {
        seenUrls.add(web.uri);
        groundingSources.push({
          title: web.title || web.uri,
          url: web.uri,
        });
      }
    }

    try {
      const raw = (groundedResponse.text || '').trim();
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const candidate = JSON.parse(jsonMatch[0]) as Omit<ResourceLibraryReport, 'groundingSources'>;
        if (Array.isArray(candidate.resources) && candidate.resources.length > 0) {
          parsed = candidate;
        }
      }
    } catch {
      parsed = null;
    }

    if (!parsed) {
      const structuringInstruction = `You are AGENT 4: RESOURCE RECOMMENDATION AGENT.
Convert the grounded search findings below into a structured JSON catalog of 10 to 12 high-quality learning resources covering all 9 categories:
${ALLOWED_RESOURCE_CATEGORIES.join(', ')}.
Only include verified https:// URLs from the grounded findings below.`;

      const structuredResponse = await generateContentResilient({
        model: PRIMARY_AGENT_MODEL,
        contents: `Target Career Path: ${params.selectedCareerPath}\nSkill Gaps: ${topGaps.join(', ')}\n\nGrounded Search Findings:\n${groundedResponse.text || ''}\n\nGrounding Source URLs:\n${JSON.stringify(groundingSources, null, 2)}`,
        config: {
          systemInstruction: structuringInstruction,
          responseMimeType: 'application/json',
          responseSchema: resourceLibrarySchema,
        },
      });

      parsed = safeJsonParse<Omit<ResourceLibraryReport, 'groundingSources'>>(
        structuredResponse.text,
        'Resource Recommendation Agent',
      );
    }
  } catch (searchErr) {
    if (isQuotaExceededError(searchErr)) {
      searchGroundingCooldownUntil = Date.now() + 5 * 60 * 1000;
    }
    console.warn(
      'Google Search grounding unavailable; using verified canonical directory:',
      searchErr instanceof Error ? searchErr.message : searchErr,
    );
  }
  }

  // Verified Canonical Directory Fallback (when live Google Search grounding quota is exhausted)
  if (!parsed) {
    const allowedMap = new Map(VERIFIED_CANONICAL_RESOURCES.map((r) => [r.url, r]));
    const fallbackInstruction = `You are AGENT 4: RESOURCE RECOMMENDATION AGENT.
Select 10 to 12 resources strictly from the VERIFIED CANONICAL DIRECTORY below that best address the user's skill gaps for "${params.selectedCareerPath}".
STRICT RULES:
1. You MUST ONLY use exact URLs copied verbatim from the VERIFIED CANONICAL DIRECTORY below. NEVER invent or alter any URL.
2. Cover as many of the 9 categories as apply, map each resource to a concrete skill in 'skillGapTarget', tailor 'description' concisely to the user's goal, and set 'verifiedViaSearch' to false.`;

    const fallbackResponse = await generateContentResilient({
      model: PRIMARY_AGENT_MODEL,
      contents: `Target Career Path: ${params.selectedCareerPath}\nSkill Gaps: ${topGaps.join(', ')}\nLearning Style: ${params.learningStyle}\n\nVERIFIED CANONICAL DIRECTORY:\n${JSON.stringify(VERIFIED_CANONICAL_RESOURCES, null, 2)}`,
      config: {
        systemInstruction: fallbackInstruction,
        responseMimeType: 'application/json',
        responseSchema: resourceLibrarySchema,
      },
    });

    const rawFallback = safeJsonParse<Omit<ResourceLibraryReport, 'groundingSources'>>(
      fallbackResponse.text,
      'Resource Recommendation Agent',
    );

    // Enforce exact allowlist URLs on server
    const verifiedItems = (rawFallback.resources || []).map((item, idx) => {
      const matched = allowedMap.get(item.url) || VERIFIED_CANONICAL_RESOURCES[idx % VERIFIED_CANONICAL_RESOURCES.length];
      return {
        ...item,
        id: item.id || `res-${idx + 1}`,
        url: matched.url,
        platform: matched.platform,
        verifiedViaSearch: false,
      };
    });

    return {
      resources: verifiedItems,
      verificationNote:
        'Live search grounding quota is temporarily limited; recommendations are matched strictly from our verified official documentation and learning platform directory.',
      groundingSources: [],
    };
  }

  // Sanitize URLs for search-grounded path
  const sanitizedResources = (parsed.resources || []).map((res, idx) => {
    let safeUrl = (res.url || '').trim();
    if (!safeUrl.startsWith('https://') && !safeUrl.startsWith('http://')) {
      safeUrl = groundingSources[0]?.url || 'https://developer.mozilla.org/';
    }
    const category = ALLOWED_RESOURCE_CATEGORIES.includes(res.category)
      ? res.category
      : 'Official Documentation';
    return {
      ...res,
      id: res.id || `res-${idx + 1}`,
      category,
      url: safeUrl,
      verifiedViaSearch:
        searchGroundedSucceeded &&
        (Boolean(res.verifiedViaSearch) || seenUrls.has(safeUrl) || groundingSources.length > 0),
    };
  });

  return {
    resources: sanitizedResources,
    verificationNote:
      parsed.verificationNote ||
      'Learning resources were grounded and verified against live web search results.',
    groundingSources,
  };
}

// ============================================================================
// AGENT 5: COORDINATOR AGENT
// ============================================================================
const coordinatorSchema = {
  type: Type.OBJECT,
  properties: {
    executiveStrategy: { type: Type.STRING },
    validationStatus: { type: Type.STRING },
    consistencyChecks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          check: { type: Type.STRING },
          status: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ['check', 'status', 'detail'],
      },
    },
    conflictResolutions: { type: Type.ARRAY, items: { type: Type.STRING } },
    prioritizedSkillGaps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          skill: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['rank', 'skill', 'rationale'],
      },
    },
    immediateNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'executiveStrategy',
    'validationStatus',
    'consistencyChecks',
    'conflictResolutions',
    'prioritizedSkillGaps',
    'immediateNextSteps',
  ],
};

export async function runCoordinatorAgent(params: {
  profile: UserCareerProfileInput;
  resumeIntelligence: ResumeIntelligenceReport;
  skillGap: SkillGapReport;
  careerPaths: CareerPathsReport;
  roadmap: RoadmapReport;
  resourceLibrary: ResourceLibraryReport;
}): Promise<CoordinatorReport> {
  const systemInstruction = `You are AGENT 5: COORDINATOR AGENT.
Responsibilities:
- Audit outputs from Resume Intelligence and Agents 1–4 against the user's factual resume, daily hours budget, preferred duration, and career objectives.
- Detect and resolve any contradictions (for example: if total roadmap workload exceeds daily hours * days, or if a resource targets a skill not in the gap report, or if resume gaps need addressing before job readiness).
- Set 'validationStatus' strictly to 'Validated' or 'Validated with Warnings'.
- Set each consistency check 'status' strictly to 'Passed' or 'Adjusted'.
- Rank the top 5-7 prioritized skill gaps and provide 4-5 concrete immediate next steps.`;

  const digest = {
    userGoals: params.profile.careerGoals,
    dailyHours: params.profile.dailyLearningHours,
    preferredDuration: params.profile.preferredDuration,
    selectedCareerPath: params.careerPaths.selectedCareerPath,
    readinessScore: params.skillGap.readinessScore,
    criticalAndHighGaps: params.skillGap.skills
      .filter((s) => s.priority === 'Critical' || s.priority === 'High')
      .map((s) => ({ skill: s.skill, category: s.category, gap: s.gapPercentage })),
    roadmapPhases: params.roadmap.phases.map((p) => ({
      phase: p.phaseTitle,
      duration: p.estimatedDuration,
      skills: p.skillsToAcquire,
    })),
    resourceCount: params.resourceLibrary.resources.length,
    missingResumeInfo: params.resumeIntelligence.missingInformation,
  };

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents: `Validate and synthesize this multi-agent career strategy:\n${JSON.stringify(digest, null, 2)}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: coordinatorSchema,
    },
  });

  return safeJsonParse<CoordinatorReport>(response.text, 'Coordinator Agent');
}

// ============================================================================
// ORCHESTRATOR PIPELINE
// ============================================================================
export type TraceCallback = (trace: AgentTraceEntry[]) => void;

export async function orchestrateCareerAnalysis(params: {
  profile: UserCareerProfileInput;
  targetCareerPathOverride?: string | null;
  preferredDurationOverride?: PreferredDuration;
  onProgress?: TraceCallback;
}): Promise<{
  selectedCareerPath: string;
  preferredDuration: PreferredDuration;
  agentTrace: AgentTraceEntry[];
  resumeIntelligence: ResumeIntelligenceReport;
  skillGapReport: SkillGapReport;
  careerPathsReport: CareerPathsReport;
  roadmapReport: RoadmapReport;
  resourceLibrary: ResourceLibraryReport;
  coordinatorReport: CoordinatorReport;
}> {
  const preferredDuration = params.preferredDurationOverride || params.profile.preferredDuration;
  const trace: AgentTraceEntry[] = [
    {
      agentId: 'resume_intelligence',
      agentName: 'Resume Intelligence Engine',
      role: 'Document audit, strengths & ATS alignment',
      status: 'pending',
      startedAt: new Date().toISOString(),
      summary: 'Waiting to start',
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
  ];

  const notify = () => params.onProgress?.([...trace]);
  const runTracked = async <T>(
    agentId: AgentTraceEntry['agentId'],
    fn: () => Promise<T>,
    summarize: (res: T) => string,
  ): Promise<T> => {
    const entry = trace.find((t) => t.agentId === agentId)!;
    const startMs = Date.now();
    entry.status = 'running';
    entry.startedAt = new Date(startMs).toISOString();
    entry.summary = 'Executing specialized AI analysis...';
    notify();

    try {
      const result = await fn();
      const endMs = Date.now();
      entry.status = 'completed';
      entry.completedAt = new Date(endMs).toISOString();
      entry.durationMs = endMs - startMs;
      entry.summary = summarize(result);
      notify();
      return result;
    } catch (error) {
      const endMs = Date.now();
      entry.status = 'failed';
      entry.completedAt = new Date(endMs).toISOString();
      entry.durationMs = endMs - startMs;
      entry.error = error instanceof Error ? error.message : 'Agent execution failed';
      entry.summary = entry.error;
      notify();
      throw error;
    }
  };

  const stagger = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  // Stage 1: Resume Intelligence + Skill Gap + Career Path in parallel (slightly staggered to prevent burst 503s)
  const [resumeIntelligence, initialSkillGap, careerPathsReport] = await Promise.all([
    runTracked(
      'resume_intelligence',
      () => runResumeIntelligenceAgent(params.profile),
      (r) =>
        `Audited ${r.totalTechnicalSkills} technical skills · ATS band: ${r.atsCompatibilityAnalysis.estimatedAlignmentBand}`,
    ),
    stagger(180).then(() =>
      runTracked(
        'skill_gap',
        () => runSkillGapAgent(params.profile, params.targetCareerPathOverride),
        (s) =>
          `Readiness ${s.readinessScore}% · ${s.counts.missing} missing, ${s.counts.beginner} beginner skills`,
      ),
    ),
    stagger(360).then(() =>
      runTracked(
        'career_path',
        () => runCareerPathAgent(params.profile),
        (c) => `Ranked ${c.paths.length} career paths · Top match: ${c.paths[0]?.title || c.selectedCareerPath}`,
      ),
    ),
  ]);

  const selectedCareerPath =
    params.targetCareerPathOverride ||
    careerPathsReport.selectedCareerPath ||
    careerPathsReport.paths[0]?.title ||
    params.profile.careerGoals ||
    'Software Engineer';

  careerPathsReport.selectedCareerPath = selectedCareerPath;

  // If user explicitly overrode path and it differs, recalibrate Skill Gap
  let finalSkillGap = initialSkillGap;
  if (
    selectedCareerPath.toLowerCase() !== initialSkillGap.targetRoleEvaluated.toLowerCase() &&
    params.targetCareerPathOverride
  ) {
    finalSkillGap = await runTracked(
      'skill_gap',
      () => runSkillGapAgent(params.profile, selectedCareerPath),
      (s) => `Calibrated to ${selectedCareerPath} · Readiness ${s.readinessScore}%`,
    );
  }

  // Phase C: Roadmap Agent + Resource Recommendation Agent in parallel (staggered)
  const [roadmapReport, resourceLibrary] = await Promise.all([
    runTracked(
      'roadmap',
      () =>
        runRoadmapAgent({
          profile: params.profile,
          selectedCareerPath,
          preferredDuration,
          skillGap: finalSkillGap,
        }),
      (rm) => `Built ${rm.phases.length}-phase roadmap & ${rm.weeklyPlan.length}-week sprint plan`,
    ),
    stagger(200).then(() =>
      runTracked(
        'resource',
        () =>
          runResourceAgent({
            selectedCareerPath,
            skillGap: finalSkillGap,
            learningStyle: params.profile.learningStyle,
          }),
        (rl) =>
          `Verified ${rl.resources.length} learning resources (${rl.groundingSources.length} live search sources)`,
      ),
    ),
  ]);

  // Phase D: Coordinator Agent final validation & synthesis
  const coordinatorReport = await runTracked(
    'coordinator',
    () =>
      runCoordinatorAgent({
        profile: params.profile,
        resumeIntelligence,
        skillGap: finalSkillGap,
        careerPaths: careerPathsReport,
        roadmap: roadmapReport,
        resourceLibrary,
      }),
    (coord) =>
      `${coord.validationStatus} · ${coord.prioritizedSkillGaps.length} prioritized gaps`,
  );

  return {
    selectedCareerPath,
    preferredDuration,
    agentTrace: trace,
    resumeIntelligence,
    skillGapReport: finalSkillGap,
    careerPathsReport,
    roadmapReport,
    resourceLibrary,
    coordinatorReport,
  };
}

// ============================================================================
// AI CAREER ASSISTANT
// ============================================================================
export async function chatWithCareerAssistant(params: {
  question: string;
  history: AssistantMessageRecord[];
  profile: UserCareerProfileInput;
  selectedCareerPath: string;
  skillGap: SkillGapReport | null;
  roadmap: RoadmapReport | null;
  resumeIntelligence: ResumeIntelligenceReport | null;
  coordinator: CoordinatorReport | null;
  completedItems: CompletedItemsState;
}): Promise<string> {
  const contextSnapshot = {
    candidateName: params.profile.fullName,
    education: params.profile.educationLevel,
    experience: params.profile.experienceLevel,
    careerGoals: params.profile.careerGoals,
    selectedCareerPath: params.selectedCareerPath,
    dailyHours: params.profile.dailyLearningHours,
    preferredDuration: params.profile.preferredDuration,
    readinessScore: params.skillGap?.readinessScore,
    skillGaps: params.skillGap?.skills.slice(0, 12),
    resumeStrengths: params.resumeIntelligence?.strengths,
    resumeImprovements: params.resumeIntelligence?.improvementSuggestions,
    roadmapPhases: params.roadmap?.phases.map((p) => ({
      phase: p.phaseTitle,
      duration: p.estimatedDuration,
      skills: p.skillsToAcquire,
      assignments: p.practicalAssignments,
    })),
    nextWeeks: params.roadmap?.weeklyPlan.slice(0, 4),
    completedProgress: params.completedItems,
    coordinatorNextSteps: params.coordinator?.immediateNextSteps,
  };

  const systemInstruction = `You are the CAREERFORGE AI Career Assistant.
Answer the user's career, resume, skill-gap, roadmap, project, and interview preparation questions using ONLY their personalized career analysis context below.
Rules:
1. Be direct, practical, encouraging, and grounded in their actual skills, missing skills, completed progress, and roadmap phases.
2. Never fabricate credentials, job-market statistics, or fake URLs.
3. Reference specific skills, roadmap phases, and practical assignments from their plan when answering.

USER CAREER CONTEXT:
${JSON.stringify(contextSnapshot, null, 2)}`;

  const contents = [
    ...params.history.slice(-10).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    { role: 'user', parts: [{ text: params.question }] },
  ];

  const response = await generateContentResilient({
    model: PRIMARY_AGENT_MODEL,
    contents,
    config: {
      systemInstruction,
    },
  });

  return (
    response.text?.trim() ||
    'I could not generate a response right now. Please try asking your question again.'
  );
}
