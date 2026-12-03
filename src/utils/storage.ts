import { CURATED_PROJECT_TEMPLATES, OFFICIAL_OPPORTUNITY_DIRECTORY, SAMPLE_PERSONAS } from '../shared/catalog.ts';
import { generateRoadmap } from '../shared/engine.ts';
import type { CareerWorkspaceState, ProjectBlueprint, StudentProfile, ThemeMode } from '../shared/types.ts';

export const WORKSPACE_STORAGE_KEY = 'careerbloom_workspace_v1';
export const THEME_STORAGE_KEY = 'careerbloom_theme_v1';

export function createDefaultProfile(): StudentProfile {
  return {
    id: 'guest-student',
    name: 'Guest Learner',
    stage: 'undergraduate',
    branch: 'B.Tech CSE',
    interests: ['Full-stack development', 'Problem solving'],
    interestScores: {
      analyticalProblemSolving: 4,
      buildingSoftwareSystems: 4,
      dataAndResearch: 3,
      visualDesignAndUx: 3,
      securityAndInfrastructure: 2,
      communicationAndLeadership: 3,
    },
    strengths: ['Curiosity', 'Consistency'],
    skills: [],
    preferredLanguage: 'en',
    careerGoals: ['Build strong foundational skills and ship a portfolio project'],
    selectedCareerId: null,
    weeklyHours: 10,
    budgetInr: 0,
    zeroBudgetMode: true,
    constraints: [],
    examPeriods: [],
    onboardingCompleted: false,
    updatedAt: new Date().toISOString(),
  };
}

export function hydrateInitialProjects(careerId?: string | null): ProjectBlueprint[] {
  return CURATED_PROJECT_TEMPLATES.map((tpl) => ({
    ...tpl,
    saved: careerId ? tpl.careerId === careerId : false,
    githubUrl: '',
    notes: '',
  }));
}

export function createInitialWorkspaceState(): CareerWorkspaceState {
  const defaultProfile = createDefaultProfile();
  return {
    profile: defaultProfile,
    roadmaps: {
      '7d': null,
      '30d': null,
      '90d': null,
    },
    projects: hydrateInitialProjects(null),
    opportunities: OFFICIAL_OPPORTUNITY_DIRECTORY,
    applications: [],
    interviews: [],
    lastResumeAnalysis: null,
    agentMessages: [],
    activeModule: 'landing',
    activePersonaId: null,
  };
}

export function createWorkspaceFromPersona(personaId: string): CareerWorkspaceState {
  const preset = SAMPLE_PERSONAS.find((p) => p.id === personaId) ?? SAMPLE_PERSONAS[1];
  const profile: StudentProfile = JSON.parse(JSON.stringify(preset.profile));
  const roadmaps = {
    '7d': generateRoadmap(profile, '7d'),
    '30d': generateRoadmap(profile, '30d'),
    '90d': generateRoadmap(profile, '90d'),
  };

  return {
    profile,
    roadmaps,
    projects: hydrateInitialProjects(profile.selectedCareerId),
    opportunities: OFFICIAL_OPPORTUNITY_DIRECTORY,
    applications:
      personaId === 'persona-final-year'
        ? [
            {
              id: 'app-sample-1',
              roleTitle: 'Software Development Engineer (Fresher)',
              organization: 'Campus Placement Drive — Cohort A',
              stage: 'applied',
              deadline: '2026-12-20',
              notes: 'Revise SQL joins and REST API error handling.',
              updatedAt: '2026-12-01',
            },
          ]
        : [],
    interviews: [],
    lastResumeAnalysis: null,
    agentMessages: [],
    activeModule: 'dashboard',
    activePersonaId: preset.id,
  };
}

export function loadWorkspaceState(): CareerWorkspaceState {
  if (typeof window === 'undefined') return createInitialWorkspaceState();
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createInitialWorkspaceState();
    const parsed = JSON.parse(raw) as Partial<CareerWorkspaceState>;
    if (!parsed || !parsed.profile) return createInitialWorkspaceState();
    const base = createInitialWorkspaceState();
    return {
      ...base,
      ...parsed,
      profile: {
        ...base.profile,
        ...parsed.profile,
      },
      roadmaps: {
        ...base.roadmaps,
        ...(parsed.roadmaps ?? {}),
      },
      projects: Array.isArray(parsed.projects) && parsed.projects.length > 0 ? parsed.projects : base.projects,
      opportunities:
        Array.isArray(parsed.opportunities) && parsed.opportunities.length > 0
          ? parsed.opportunities
          : base.opportunities,
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      interviews: Array.isArray(parsed.interviews) ? parsed.interviews : [],
      agentMessages: Array.isArray(parsed.agentMessages) ? parsed.agentMessages : [],
    };
  } catch {
    return createInitialWorkspaceState();
  }
}

export function saveWorkspaceState(state: CareerWorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function clearWorkspaceStorage(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
}

export function loadThemePreference(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return 'light';
}

export function saveThemePreference(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  document.documentElement.classList.toggle('dark', mode === 'dark');
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
