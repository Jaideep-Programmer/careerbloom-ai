import { z } from 'zod';

export const EducationStageSchema = z.enum(['class10', 'intermediate', 'undergraduate', 'final_year']);
export const ProficiencyLevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export const SupportedLanguageSchema = z.enum(['en', 'hi', 'te']);
export const RoadmapHorizonSchema = z.enum(['7d', '30d', '90d']);

export const InterestProfileSchema = z.object({
  analyticalProblemSolving: z.number().min(1).max(5),
  buildingSoftwareSystems: z.number().min(1).max(5),
  dataAndResearch: z.number().min(1).max(5),
  visualDesignAndUx: z.number().min(1).max(5),
  securityAndInfrastructure: z.number().min(1).max(5),
  communicationAndLeadership: z.number().min(1).max(5),
});

export const ExamPeriodSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(120),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const StudentProfileSummarySchema = z.object({
  name: z.string().min(1).max(100),
  stage: EducationStageSchema,
  branch: z.string().max(120),
  interests: z.array(z.string().max(80)).max(20),
  strengths: z.array(z.string().max(80)).max(20),
  skills: z
    .array(
      z.object({
        skillId: z.string().max(64),
        name: z.string().max(80),
        proficiency: ProficiencyLevelSchema,
        evidenceSource: z.enum(['self_reported', 'assessed', 'project_demonstrated']),
      })
    )
    .max(40),
  preferredLanguage: SupportedLanguageSchema,
  careerGoals: z.array(z.string().max(120)).max(10),
  selectedCareerId: z.string().max(64).nullable(),
  weeklyHours: z.number().min(1).max(60),
  budgetInr: z.number().min(0).max(500000),
  zeroBudgetMode: z.boolean(),
  constraints: z.array(z.string().max(160)).max(15),
  examPeriods: z.array(ExamPeriodSchema).max(10),
});

export const CareerDiscoverRequestSchema = z.object({
  profile: StudentProfileSummarySchema,
  recommendedTrackTitles: z.array(z.string().max(120)).min(1).max(5),
});

export const RoadmapEnhanceRequestSchema = z.object({
  profile: StudentProfileSummarySchema,
  careerTitle: z.string().min(1).max(120),
  horizon: RoadmapHorizonSchema,
  missingSkills: z.array(z.string().max(80)).max(15),
});

export const ProjectPlanRequestSchema = z.object({
  profile: StudentProfileSummarySchema,
  careerTitle: z.string().min(1).max(120),
  level: ProficiencyLevelSchema,
  projectTitle: z.string().max(140).optional(),
  customIdea: z.string().max(400).optional(),
});

export const OpportunitiesSearchRequestSchema = z.object({
  stage: EducationStageSchema,
  branch: z.string().max(120),
  careerTitle: z.string().min(1).max(120),
  category: z.enum(['all', 'hackathon', 'internship', 'scholarship', 'course', 'competition']).default('all'),
});

export const ResumeAnalyzeRequestSchema = z.object({
  consent: z.literal(true),
  resumeText: z.string().min(40).max(25000),
  jobDescription: z.string().max(12000).default(''),
  targetRole: z.string().min(2).max(120),
});

export const MockInterviewRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('generate_question'),
    roleTitle: z.string().min(2).max(120),
    stage: EducationStageSchema,
    skills: z.array(z.string().max(80)).max(20),
    previousQuestions: z.array(z.string().max(300)).max(10).default([]),
  }),
  z.object({
    mode: z.literal('evaluate_answer'),
    roleTitle: z.string().min(2).max(120),
    question: z.string().min(5).max(500),
    answer: z.string().min(5).max(6000),
  }),
]);

export const AgentChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  language: SupportedLanguageSchema,
  workspaceSummary: z.object({
    profile: StudentProfileSummarySchema,
    skillCoveragePercent: z.number().min(0).max(100),
    roadmapCompletedCount: z.number().min(0).max(500),
    roadmapMissedCount: z.number().min(0).max(500),
    savedProjectsCount: z.number().min(0).max(100),
    projectCandidates: z.array(z.object({
      projectTitle: z.string().min(1).max(140),
      milestoneTitle: z.string().min(1).max(200),
      impact: z.number().min(0).max(1000),
      minBudgetInr: z.number().min(0).max(500000),
    })).max(20).default([]),
    activeApplicationsCount: z.number().min(0).max(100),
    upcomingDeadlines: z.array(z.string().max(140)).max(10),
    recentHistory: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(1200),
        })
      )
      .max(10)
      .default([]),
  }),
});

// Structured Gemini Response Schemas (validated server-side)
export const GeminiCareerExplanationSchema = z.object({
  insights: z
    .array(
      z.object({
        trackTitle: z.string(),
        personalizedWhy: z.string(),
        firstWeekFocus: z.string(),
      })
    )
    .min(1)
    .max(5),
});

export const GeminiRoadmapTasksSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string(),
        description: z.string(),
        estimatedMinutes: z.number().min(15).max(240),
        skillName: z.string(),
        outcome: z.string(),
        isMilestone: z.boolean().optional(),
      })
    )
    .min(3)
    .max(12),
});

export const GeminiProjectPlanSchema = z.object({
  title: z.string(),
  realWorldProblem: z.string(),
  proposedSolution: z.string(),
  features: z.array(z.string()).min(3).max(8),
  techStack: z.array(z.string()).min(2).max(10),
  architecture: z.string(),
  milestones: z.array(z.string()).min(3).max(8),
  testingChecklist: z.array(z.string()).min(2).max(6),
  portfolioDeliverables: z.array(z.string()).min(2).max(6),
});

export const GeminiResumeResponseSchema = z.object({
  feedback: z.array(z.string()).min(2).max(6),
  improvedBullets: z
    .array(
      z.object({
        originalContext: z.string(),
        improved: z.string(),
        reason: z.string(),
      })
    )
    .min(1)
    .max(5),
  linkedinHeadline: z.string(),
  aboutSection: z.string(),
  portfolioSuggestions: z.array(z.string()).min(2).max(5),
});

export const GeminiInterviewQuestionSchema = z.object({
  question: z.string(),
  focusArea: z.string(),
});

export const GeminiInterviewEvalSchema = z.object({
  scoreOutOf10: z.number().min(0).max(10),
  strengths: z.array(z.string()).min(1).max(4),
  improvements: z.array(z.string()).min(1).max(4),
  explanation: z.string(),
  sampleAnswer: z.string(),
});

export const GeminiAgentResponseSchema = z.object({
  reply: z.string(),
  nextBestAction: z.string(),
  weeklyPlan: z.array(z.string()).min(1).max(14),
  proposal: z
    .object({
      title: z.string(),
      description: z.string(),
      actionType: z.enum(['set_weekly_hours', 'enable_recovery_mode', 'add_roadmap_task', 'enable_zero_budget', 'select_career']),
      targetValue: z.string(),
    })
    .nullable()
    .optional(),
});
