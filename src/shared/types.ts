export type EducationStage = 'class10' | 'intermediate' | 'undergraduate' | 'final_year';
export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced';
export type SkillEvidenceSource = 'self_reported' | 'assessed' | 'project_demonstrated';
export type SupportedLanguage = 'en' | 'hi' | 'te';
export type ThemeMode = 'light' | 'dark';
export type RoadmapHorizon = '7d' | '30d' | '90d';
export type TaskStatus = 'pending' | 'completed' | 'missed' | 'rescheduled';
export type ApplicationStage = 'saved' | 'applied' | 'shortlisted' | 'interviewed' | 'selected' | 'rejected';

export interface UserSkill {
  skillId: string;
  name: string;
  proficiency: ProficiencyLevel;
  evidenceSource: SkillEvidenceSource;
  evidenceNote?: string;
  evidenceUrl?: string;
  lastAssessedScore?: number;
  updatedAt: string;
}

export interface ExamPeriod {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface InterestProfile {
  analyticalProblemSolving: number; // 1-5
  buildingSoftwareSystems: number;  // 1-5
  dataAndResearch: number;          // 1-5
  visualDesignAndUx: number;        // 1-5
  securityAndInfrastructure: number;// 1-5
  communicationAndLeadership: number;// 1-5
}

export interface StudentProfile {
  id: string;
  name: string;
  stage: EducationStage;
  branch: string;
  interests: string[];
  interestScores: InterestProfile;
  strengths: string[];
  skills: UserSkill[];
  preferredLanguage: SupportedLanguage;
  careerGoals: string[];
  selectedCareerId: string | null;
  weeklyHours: number;
  budgetInr: number;
  zeroBudgetMode: boolean;
  constraints: string[];
  examPeriods: ExamPeriod[];
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface LearningResource {
  id: string;
  title: string;
  provider: string;
  url: string;
  isFree: boolean;
  costLabel: string;
  level: ProficiencyLevel;
  estimatedHours: number;
}

export interface RoleSkillRequirement {
  skillId: string;
  name: string;
  weight: 1 | 2 | 3; // 3 = core, 2 = important, 1 = supplementary
  targetLevel: ProficiencyLevel;
  category: string;
  resources: LearningResource[];
}

export interface CareerTrack {
  id: string;
  title: string;
  shortTitle: string;
  stagesFit: EducationStage[];
  summary: string;
  requiredQualifications: string[];
  alternativePathways: string[];
  advantages: string[];
  challenges: string[];
  idealInterests: (keyof InterestProfile)[];
  baseLearningHours: number;
  minBudgetInr: number;
  requiredSkills: RoleSkillRequirement[];
  sampleRoles: string[];
}

export interface CompatibilityBreakdown {
  interestScore: number;
  skillReadinessScore: number;
  constraintFitScore: number;
  stageAlignmentScore: number;
  totalScore: number;
  weights: {
    interest: number;
    skill: number;
    constraint: number;
    stage: number;
  };
  formulaSummary: string;
  assumptions: string[];
  matchingReasons: string[];
  gapsToClose: string[];
}

export interface CareerRecommendation {
  career: CareerTrack;
  compatibility: CompatibilityBreakdown;
  aiExplanation?: string;
  disclaimer: string;
}

export interface RoadmapTask {
  id: string;
  title: string;
  description: string;
  dayOffset: number;
  scheduledDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  skillId: string;
  prerequisites: string[];
  resourceTitle: string;
  resourceUrl: string;
  isFree: boolean;
  outcome: string;
  status: TaskStatus;
  examAdjusted: boolean;
  recoveryTag: boolean;
  priorityScore?: number;
  isMilestone?: boolean;
}

export interface CareerRoadmap {
  horizon: RoadmapHorizon;
  careerId: string;
  generatedAt: string;
  source: 'deterministic' | 'gemini_validated';
  tasks: RoadmapTask[];
  weeklyCapacityMinutes: number;
  examProtectedDays: number;
  recoveryActive: boolean;
}

export interface SkillGapItem {
  requirement: RoleSkillRequirement;
  currentLevel: ProficiencyLevel | 'none';
  evidenceSource: SkillEvidenceSource | 'none';
  gapSeverity: number; // 0 = met, 1 = partial, 2 = missing
  weightedPointsEarned: number;
  weightedPointsMax: number;
  filteredResources: LearningResource[];
}

export interface SkillGapAnalysis {
  careerId: string;
  careerTitle: string;
  coveragePercent: number;
  earnedWeight: number;
  totalWeight: number;
  assessedSkillCount: number;
  demonstratedSkillCount: number;
  items: SkillGapItem[];
}

export interface DiagnosticQuestion {
  id: string;
  skillId: string;
  skillName: string;
  level: ProficiencyLevel;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface ProjectBlueprint {
  id: string;
  title: string;
  level: ProficiencyLevel;
  careerId: string;
  skillsTargeted: string[];
  estimatedHours: number;
  minBudgetInr: number;
  realWorldProblem: string;
  proposedSolution: string;
  features: string[];
  techStack: string[];
  architecture: string;
  milestones: ProjectMilestone[];
  testingChecklist: string[];
  portfolioDeliverables: string[];
  githubUrl: string;
  notes: string;
  saved: boolean;
  readmeDraft?: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  organizer: string;
  category: 'hackathon' | 'internship' | 'scholarship' | 'course' | 'competition';
  url: string;
  eligibility: string;
  stagesFit: EducationStage[];
  deadline: string; // YYYY-MM-DD or 'Rolling'
  verifiedDate: string;
  matchReason: string;
  sourceType: 'live_grounded' | 'official_directory';
  bookmarked: boolean;
  trackingStatus: 'none' | 'saved' | 'applied';
}

export interface ResumeKeywordAnalysis {
  requiredKeywords: string[];
  matchedKeywords: string[];
  relatedSkills: string[];
  missingKeywords: string[];
  coveragePercent: number;
  scoringFormulaExplanation: string;
}

export interface ResumeAnalysisResult {
  analyzedAt: string;
  source: 'gemini' | 'deterministic_fallback';
  keywordAnalysis: ResumeKeywordAnalysis;
  feedback: string[];
  improvedBullets: { originalContext: string; improved: string; reason: string }[];
  linkedinHeadline: string;
  aboutSection: string;
  portfolioSuggestions: string[];
  disclaimer: string;
}

export interface ApplicationRecord {
  id: string;
  roleTitle: string;
  organization: string;
  url?: string;
  stage: ApplicationStage;
  deadline?: string;
  notes: string;
  updatedAt: string;
}

export interface MockInterviewEvaluation {
  scoreOutOf10: number;
  strengths: string[];
  improvements: string[];
  explanation: string;
  sampleAnswer: string;
}

export interface MockInterviewSession {
  id: string;
  roleTitle: string;
  question: string;
  focusArea: string;
  userAnswer: string;
  evaluation: MockInterviewEvaluation;
  createdAt: string;
  source: 'gemini' | 'deterministic_fallback';
}

export interface PlanChangeProposal {
  id: string;
  title: string;
  description: string;
  actionType: 'set_weekly_hours' | 'enable_recovery_mode' | 'add_roadmap_task' | 'enable_zero_budget' | 'select_career';
  payload: Record<string, string | number | boolean>;
  status: 'pending' | 'approved' | 'rejected';
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language: SupportedLanguage;
  timestamp: string;
  nextBestAction?: string;
  weeklyPlan?: string[];
  proposals?: PlanChangeProposal[];
  source?: 'gemini' | 'deterministic_fallback';
}

export interface PrioritizedAction {
  id: string;
  title: string;
  module: 'discover' | 'roadmap' | 'skills' | 'projects' | 'opportunities' | 'resume' | 'readiness';
  reason: string;
  priorityScore: number;
  estimatedMinutes: number;
  whyExplanation: {
    profileFactors: string[];
    skillGapFactors: string[];
    constraintFactors: string[];
    assumptions: string[];
  };
}

export interface DigitalTwinScenario {
  careerAId: string;
  careerBId: string;
  weeklyHours: number;
  skillHeadstartPercent: number;
  monthlyBudgetInr: number;
}

export interface CareerWorkspaceState {
  profile: StudentProfile;
  roadmaps: Record<RoadmapHorizon, CareerRoadmap | null>;
  projects: ProjectBlueprint[];
  opportunities: OpportunityItem[];
  applications: ApplicationRecord[];
  interviews: MockInterviewSession[];
  lastResumeAnalysis: ResumeAnalysisResult | null;
  agentMessages: AgentMessage[];
  activeModule:
    | 'landing'
    | 'dashboard'
    | 'discover'
    | 'roadmap'
    | 'skills'
    | 'projects'
    | 'opportunities'
    | 'resume'
    | 'readiness'
    | 'twin'
    | 'agent';
  activePersonaId: string | null;
}
