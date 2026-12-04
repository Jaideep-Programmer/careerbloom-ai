import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CAREER_TRACKS, SAMPLE_PERSONAS } from '../shared/catalog.ts';
import { samplePersonaBlockReason } from '../utils/samplePersonaGuard.ts';
import {
  applyExamAwareReschedule,
  applyRecoveryPlan,
  calculateSkillGap,
  computePrioritizedActions,
  generateRoadmap,
  recommendCareers,
} from '../shared/engine.ts';
import type {
  AgentMessage,
  ApplicationRecord,
  CareerRecommendation,
  CareerRoadmap,
  CareerWorkspaceState,
  MockInterviewSession,
  OpportunityItem,
  PlanChangeProposal,
  ProficiencyLevel,
  ProjectBlueprint,
  ResumeAnalysisResult,
  RoadmapHorizon,
  SkillEvidenceSource,
  SkillGapAnalysis,
  StudentProfile,
  SupportedLanguage,
  TaskStatus,
  ThemeMode,
} from '../shared/types.ts';
import { useAuth } from './AuthContext.tsx';
import { localGuestRepository } from '../services/persistenceAdapter.ts';
import {
  checkCloudWorkspaceExists,
  deleteCloudUserData,
  ensureUserDocuments,
  hasMeaningfulGuestProgress,
  saveCloudWorkspace,
  subscribeCloudWorkspace,
} from '../services/firestoreSync.ts';
import {
  clearWorkspaceStorage,
  createInitialWorkspaceState,
  createWorkspaceFromPersona,
  hydrateInitialProjects,
  loadThemePreference,
  loadWorkspaceState,
  saveThemePreference,
} from '../utils/storage.ts';

export type CloudSyncStatus =
  | 'guest'
  | 'unverified'
  | 'initializing'
  | 'migration_prompt'
  | 'synced';

interface WorkspaceContextValue {
  state: CareerWorkspaceState;
  theme: ThemeMode;
  cloudSyncStatus: CloudSyncStatus;
  pendingGuestMigration: boolean;
  cloudHasExistingData: boolean;
  lastSyncedAt: string | null;
  resolveGuestMigration: (choice: 'migrate' | 'use_cloud') => Promise<void>;
  toggleTheme: () => void;
  setActiveModule: (mod: CareerWorkspaceState['activeModule']) => void;
  setLanguage: (lang: SupportedLanguage) => void;
  loadPersona: (personaId: string) => void;
  samplePersonaBlocked: string | null;
  updateProfile: (patch: Partial<StudentProfile>, regenerateRoadmaps?: boolean) => void;
  selectCareer: (careerId: string) => void;
  setRoadmap: (horizon: RoadmapHorizon, roadmap: CareerRoadmap) => void;
  updateTaskStatus: (horizon: RoadmapHorizon, taskId: string, status: TaskStatus) => void;
  editTask: (horizon: RoadmapHorizon, taskId: string, title: string, scheduledDate: string, estimatedMinutes: number) => void;
  triggerRecoveryMode: (horizon: RoadmapHorizon) => void;
  triggerExamRebalance: (horizon: RoadmapHorizon) => void;
  upsertSkill: (
    skillId: string,
    name: string,
    proficiency: ProficiencyLevel,
    evidenceSource: SkillEvidenceSource,
    meta?: { evidenceUrl?: string; lastAssessedScore?: number; evidenceNote?: string }
  ) => void;
  saveProject: (project: ProjectBlueprint) => void;
  toggleProjectMilestone: (projectId: string, milestoneId: string) => void;
  updateProjectEvidence: (projectId: string, githubUrl: string, notes: string) => void;
  mergeOpportunities: (items: OpportunityItem[]) => void;
  toggleOpportunityBookmark: (id: string) => void;
  setOpportunityStatus: (id: string, status: OpportunityItem['trackingStatus']) => void;
  addApplication: (app: Omit<ApplicationRecord, 'id' | 'updatedAt'>) => void;
  updateApplicationStage: (id: string, stage: ApplicationRecord['stage']) => void;
  deleteApplication: (id: string) => void;
  addInterviewSession: (session: MockInterviewSession) => void;
  setResumeAnalysis: (analysis: ResumeAnalysisResult) => void;
  appendAgentMessages: (msgs: AgentMessage[]) => void;
  resolveAgentProposal: (messageId: string, proposalId: string, decision: 'approved' | 'rejected') => void;
  resetAllData: () => void;
  recommendations: CareerRecommendation[];
  skillGap: SkillGapAnalysis;
  prioritizedActions: ReturnType<typeof computePrioritizedActions>;
  announcement: string;
  announce: (msg: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, authReady, registerLogoutCleanup } = useAuth();
  const [state, setState] = useState<CareerWorkspaceState>(() => loadWorkspaceState());
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [announcement, setAnnouncement] = useState('');
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('guest');
  const [pendingGuestMigration, setPendingGuestMigration] = useState(false);
  const [cloudHasExistingData, setCloudHasExistingData] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const applyingRemoteRef = useRef(false);
  const unsubSnapshotRef = useRef<(() => void) | null>(null);
  const debounceSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeUidRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  const themeRef = useRef(theme);

  stateRef.current = state;
  themeRef.current = theme;

  useEffect(() => {
    saveThemePreference(theme);
  }, [theme]);

  // Clear private state immediately when user logs out
  useEffect(() => {
    return registerLogoutCleanup(() => {
      if (unsubSnapshotRef.current) {
        unsubSnapshotRef.current();
        unsubSnapshotRef.current = null;
      }
      if (debounceSaveRef.current) {
        clearTimeout(debounceSaveRef.current);
        debounceSaveRef.current = null;
      }
      activeUidRef.current = null;
      setPendingGuestMigration(false);
      setCloudHasExistingData(false);
      setLastSyncedAt(null);
      setCloudSyncStatus('guest');
      clearWorkspaceStorage();
      setState(createInitialWorkspaceState());
      setAnnouncement('Signed out securely and cleared private session state');
    });
  }, [registerLogoutCleanup]);

  // Persist locally ONLY in guest mode (never leak authenticated state into guest localStorage)
  useEffect(() => {
    if (!firebaseUser) {
      void localGuestRepository.saveWorkspace(state);
    }
  }, [state, firebaseUser]);

  // Debounced Cloud Firestore persistence when synced
  useEffect(() => {
    if (
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      cloudSyncStatus !== 'synced' ||
      applyingRemoteRef.current
    ) {
      return;
    }

    if (debounceSaveRef.current) {
      clearTimeout(debounceSaveRef.current);
    }

    const targetUid = firebaseUser.uid;
    debounceSaveRef.current = setTimeout(() => {
      void saveCloudWorkspace(targetUid, stateRef.current, themeRef.current).then(() => {
        setLastSyncedAt(new Date().toISOString());
      });
    }, 450);

    return () => {
      if (debounceSaveRef.current) {
        clearTimeout(debounceSaveRef.current);
      }
    };
  }, [state, theme, firebaseUser, cloudSyncStatus]);

  const attachSnapshotListener = (uid: string, fallbackName: string) => {
    if (unsubSnapshotRef.current) {
      unsubSnapshotRef.current();
    }
    unsubSnapshotRef.current = subscribeCloudWorkspace(uid, fallbackName, ({ workspace, theme: cloudTheme }) => {
      applyingRemoteRef.current = true;
      setState((prev) => ({
        ...workspace,
        // Preserve ephemeral in-memory resume analysis if currently viewing Resume Studio
        lastResumeAnalysis: prev.lastResumeAnalysis,
      }));
      setTheme(cloudTheme);
      setLastSyncedAt(new Date().toISOString());
      setTimeout(() => {
        applyingRemoteRef.current = false;
      }, 0);
    });
  };

  // Auth-state synchronization lifecycle
  useEffect(() => {
    if (!authReady) return;

    if (!firebaseUser) {
      if (unsubSnapshotRef.current) {
        unsubSnapshotRef.current();
        unsubSnapshotRef.current = null;
      }
      activeUidRef.current = null;
      setPendingGuestMigration(false);
      setCloudHasExistingData(false);
      setCloudSyncStatus('guest');
      return;
    }

    if (!firebaseUser.emailVerified) {
      if (unsubSnapshotRef.current) {
        unsubSnapshotRef.current();
        unsubSnapshotRef.current = null;
      }
      activeUidRef.current = firebaseUser.uid;
      setCloudSyncStatus('unverified');
      return;
    }

    if (activeUidRef.current === firebaseUser.uid && cloudSyncStatus === 'synced') {
      return;
    }

    let cancelled = false;
    activeUidRef.current = firebaseUser.uid;
    setCloudSyncStatus('initializing');

    const initCloudSync = async () => {
      const displayName =
        firebaseUser.displayName?.trim() || firebaseUser.email?.split('@')[0] || 'Student';
      await ensureUserDocuments(firebaseUser, themeRef.current, stateRef.current.profile.preferredLanguage);
      if (cancelled) return;

      const hasCloud = await checkCloudWorkspaceExists(firebaseUser.uid);
      if (cancelled) return;
      setCloudHasExistingData(hasCloud);

      const guestSnapshot = loadWorkspaceState();
      const hasGuestData = hasMeaningfulGuestProgress(guestSnapshot);

      if (hasGuestData) {
        setPendingGuestMigration(true);
        setCloudSyncStatus('migration_prompt');
        return;
      }

      if (!hasCloud) {
        const fresh = createInitialWorkspaceState();
        fresh.profile = {
          ...fresh.profile,
          id: firebaseUser.uid,
          name: displayName,
        };
        fresh.activeModule = 'dashboard';
        applyingRemoteRef.current = true;
        setState(fresh);
        await saveCloudWorkspace(firebaseUser.uid, fresh, themeRef.current);
        applyingRemoteRef.current = false;
      }

      if (cancelled) return;
      attachSnapshotListener(firebaseUser.uid, displayName);
      setCloudSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    };

    void initCloudSync();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, firebaseUser?.emailVerified]);

  const resolveGuestMigration = async (choice: 'migrate' | 'use_cloud') => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const displayName =
      firebaseUser.displayName?.trim() || firebaseUser.email?.split('@')[0] || 'Student';

    if (choice === 'migrate') {
      const guestSnapshot = loadWorkspaceState();
      const migrated: CareerWorkspaceState = {
        ...guestSnapshot,
        profile: {
          ...guestSnapshot.profile,
          id: firebaseUser.uid,
          name:
            guestSnapshot.profile.name && guestSnapshot.profile.name !== 'Guest Learner'
              ? guestSnapshot.profile.name
              : displayName,
        },
        // Never upload raw resume artifacts to Firestore
        lastResumeAnalysis: null,
        activeModule: guestSnapshot.activeModule === 'landing' ? 'dashboard' : guestSnapshot.activeModule,
      };
      applyingRemoteRef.current = true;
      setState(migrated);
      await saveCloudWorkspace(firebaseUser.uid, migrated, themeRef.current);
      applyingRemoteRef.current = false;
      clearWorkspaceStorage();
      setPendingGuestMigration(false);
      attachSnapshotListener(firebaseUser.uid, displayName);
      setCloudSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
      setAnnouncement('Guest progress migrated securely to Cloud Firestore');
      return;
    }

    // Use Cloud workspace (or create fresh one for this user)
    clearWorkspaceStorage();
    setPendingGuestMigration(false);
    if (!cloudHasExistingData) {
      const fresh = createInitialWorkspaceState();
      fresh.profile = {
        ...fresh.profile,
        id: firebaseUser.uid,
        name: displayName,
      };
      fresh.activeModule = 'dashboard';
      applyingRemoteRef.current = true;
      setState(fresh);
      await saveCloudWorkspace(firebaseUser.uid, fresh, themeRef.current);
      applyingRemoteRef.current = false;
    }
    attachSnapshotListener(firebaseUser.uid, displayName);
    setCloudSyncStatus('synced');
    setLastSyncedAt(new Date().toISOString());
    setAnnouncement('Loaded Cloud Firestore workspace');
  };

  const announce = (msg: string) => {
    setAnnouncement(msg);
  };

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    announce(`Switched to ${next} mode`);
  };

  const setActiveModule = (mod: CareerWorkspaceState['activeModule']) => {
    setState((prev) => ({ ...prev, activeModule: mod }));
  };

  const setLanguage = (lang: SupportedLanguage) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        preferredLanguage: lang,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const samplePersonaSession = { authReady, signedIn: Boolean(firebaseUser) };
  const samplePersonaBlocked = samplePersonaBlockReason(state, samplePersonaSession);

  const loadPersona = (personaId: string) => {
    if (samplePersonaBlocked) {
      announce(samplePersonaBlocked);
      return;
    }
    if (!SAMPLE_PERSONAS.some(({ id }) => id === personaId)) {
      announce('This sample profile is not available.');
      return;
    }
    const next = createWorkspaceFromPersona(personaId);
    next.profile.preferredLanguage = state.profile.preferredLanguage;
    setState((current) => samplePersonaBlockReason(current, samplePersonaSession) ? current : next);
    announce(`Loaded sample profile: ${next.profile.name}`);
  };

  const updateProfile = (patch: Partial<StudentProfile>, regenerate = false) => {
    setState((prev) => {
      const nextProfile: StudentProfile = {
        ...prev.profile,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      const nextRoadmaps = regenerate
        ? {
            '7d': generateRoadmap(nextProfile, '7d'),
            '30d': generateRoadmap(nextProfile, '30d'),
            '90d': generateRoadmap(nextProfile, '90d'),
          }
        : prev.roadmaps;
      return {
        ...prev,
        profile: nextProfile,
        roadmaps: nextRoadmaps,
      };
    });
  };

  const selectCareer = (careerId: string) => {
    setState((prev) => {
      const nextProfile: StudentProfile = {
        ...prev.profile,
        selectedCareerId: careerId,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      };
      const roadmaps = {
        '7d': generateRoadmap(nextProfile, '7d'),
        '30d': generateRoadmap(nextProfile, '30d'),
        '90d': generateRoadmap(nextProfile, '90d'),
      };
      const existingCustomProjects = prev.projects.filter(
        (p) => p.saved || p.githubUrl || p.milestones.some((m) => m.completed)
      );
      const freshCatalog = hydrateInitialProjects(careerId).filter(
        (p) => !existingCustomProjects.some((ex) => ex.id === p.id)
      );
      return {
        ...prev,
        profile: nextProfile,
        roadmaps,
        projects: [...existingCustomProjects, ...freshCatalog],
      };
    });
    const track = CAREER_TRACKS.find((c) => c.id === careerId);
    if (track) announce(`Selected career track: ${track.title}`);
  };

  const setRoadmap = (horizon: RoadmapHorizon, roadmap: CareerRoadmap) => {
    setState((prev) => ({
      ...prev,
      roadmaps: {
        ...prev.roadmaps,
        [horizon]: roadmap,
      },
    }));
  };

  const updateTaskStatus = (horizon: RoadmapHorizon, taskId: string, status: TaskStatus) => {
    setState((prev) => {
      const current = prev.roadmaps[horizon] ?? generateRoadmap(prev.profile, horizon);
      const updatedTasks = current.tasks.map((t) => (t.id === taskId ? { ...t, status } : t));
      return {
        ...prev,
        roadmaps: {
          ...prev.roadmaps,
          [horizon]: {
            ...current,
            tasks: updatedTasks,
          },
        },
      };
    });
  };

  const editTask = (
    horizon: RoadmapHorizon,
    taskId: string,
    title: string,
    scheduledDate: string,
    estimatedMinutes: number
  ) => {
    setState((prev) => {
      const current = prev.roadmaps[horizon];
      if (!current) return prev;
      return {
        ...prev,
        roadmaps: {
          ...prev.roadmaps,
          [horizon]: {
            ...current,
            tasks: current.tasks.map((t) =>
              t.id === taskId
                ? { ...t, title, scheduledDate, estimatedMinutes, status: 'rescheduled' }
                : t
            ),
          },
        },
      };
    });
  };

  const triggerRecoveryMode = (horizon: RoadmapHorizon) => {
    setState((prev) => {
      const current = prev.roadmaps[horizon];
      if (!current) return prev;
      const recovered = applyRecoveryPlan(current, prev.profile.weeklyHours, undefined, prev.profile.examPeriods);
      return {
        ...prev,
        roadmaps: {
          ...prev.roadmaps,
          [horizon]: recovered,
        },
      };
    });
    announce('Career Recovery Mode applied to roadmap');
  };

  const triggerExamRebalance = (horizon: RoadmapHorizon) => {
    setState((prev) => {
      const current = prev.roadmaps[horizon] ?? generateRoadmap(prev.profile, horizon);
      const rebalanced = applyExamAwareReschedule(
        current,
        prev.profile.examPeriods,
        prev.profile.weeklyHours
      );
      return {
        ...prev,
        roadmaps: {
          ...prev.roadmaps,
          [horizon]: rebalanced,
        },
      };
    });
    announce('Roadmap rebalanced around your exam dates');
  };

  const upsertSkill = (
    skillId: string,
    name: string,
    proficiency: ProficiencyLevel,
    evidenceSource: SkillEvidenceSource,
    meta?: { evidenceUrl?: string; lastAssessedScore?: number; evidenceNote?: string }
  ) => {
    setState((prev) => {
      const existingIdx = prev.profile.skills.findIndex((s) => s.skillId === skillId);
      const updatedSkill = {
        skillId,
        name,
        proficiency,
        evidenceSource,
        evidenceUrl: meta?.evidenceUrl ?? prev.profile.skills[existingIdx]?.evidenceUrl,
        lastAssessedScore:
          meta?.lastAssessedScore ?? prev.profile.skills[existingIdx]?.lastAssessedScore,
        evidenceNote: meta?.evidenceNote ?? prev.profile.skills[existingIdx]?.evidenceNote,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      const skills = [...prev.profile.skills];
      if (existingIdx >= 0) {
        skills[existingIdx] = updatedSkill;
      } else {
        skills.push(updatedSkill);
      }
      return {
        ...prev,
        profile: {
          ...prev.profile,
          skills,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const saveProject = (project: ProjectBlueprint) => {
    setState((prev) => {
      const exists = prev.projects.some((p) => p.id === project.id);
      const projects = exists
        ? prev.projects.map((p) => (p.id === project.id ? { ...project, saved: true } : p))
        : [{ ...project, saved: true }, ...prev.projects];
      return { ...prev, projects };
    });
  };

  const toggleProjectMilestone = (projectId: string, milestoneId: string) => {
    setState((prev) => {
      let targetProject: ProjectBlueprint | undefined;
      const projects = prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const updated = {
          ...p,
          saved: true,
          milestones: p.milestones.map((m) =>
            m.id === milestoneId ? { ...m, completed: !m.completed } : m
          ),
        };
        targetProject = updated;
        return updated;
      });

      let nextSkills = prev.profile.skills;
      if (
        targetProject &&
        targetProject.milestones.every((m) => m.completed) &&
        targetProject.skillsTargeted.length > 0
      ) {
        nextSkills = [...prev.profile.skills];
        for (const skId of targetProject.skillsTargeted) {
          const idx = nextSkills.findIndex((s) => s.skillId === skId);
          const entry = {
            skillId: skId,
            name: idx >= 0 ? nextSkills[idx].name : skId,
            proficiency: (idx >= 0 && nextSkills[idx].proficiency === 'advanced'
              ? 'advanced'
              : 'intermediate') as ProficiencyLevel,
            evidenceSource: 'project_demonstrated' as const,
            evidenceUrl: targetProject.githubUrl || undefined,
            evidenceNote: `Demonstrated in project: ${targetProject.title}`,
            updatedAt: new Date().toISOString().slice(0, 10),
          };
          if (idx >= 0) nextSkills[idx] = entry;
          else nextSkills.push(entry);
        }
      }

      return {
        ...prev,
        projects,
        profile: {
          ...prev.profile,
          skills: nextSkills,
        },
      };
    });
  };

  const updateProjectEvidence = (projectId: string, githubUrl: string, notes: string) => {
    setState((prev) => {
      let updatedProj: ProjectBlueprint | undefined;
      const projects = prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        updatedProj = { ...p, githubUrl, notes, saved: true };
        return updatedProj;
      });

      let nextSkills = prev.profile.skills;
      if (updatedProj && githubUrl.trim().startsWith('https://')) {
        nextSkills = [...prev.profile.skills];
        for (const skId of updatedProj.skillsTargeted) {
          const idx = nextSkills.findIndex((s) => s.skillId === skId);
          const entry = {
            skillId: skId,
            name: idx >= 0 ? nextSkills[idx].name : skId,
            proficiency: (idx >= 0 ? nextSkills[idx].proficiency : 'beginner') as ProficiencyLevel,
            evidenceSource: 'project_demonstrated' as const,
            evidenceUrl: githubUrl.trim(),
            evidenceNote: `Linked repo for ${updatedProj.title}`,
            updatedAt: new Date().toISOString().slice(0, 10),
          };
          if (idx >= 0) nextSkills[idx] = entry;
          else nextSkills.push(entry);
        }
      }

      return {
        ...prev,
        projects,
        profile: { ...prev.profile, skills: nextSkills },
      };
    });
  };

  const mergeOpportunities = (items: OpportunityItem[]) => {
    setState((prev) => {
      const preserved = prev.opportunities.filter((o) => o.bookmarked || o.trackingStatus !== 'none');
      const map = new Map<string, OpportunityItem>();
      for (const p of preserved) map.set(p.url, p);
      for (const item of items) {
        if (!map.has(item.url)) map.set(item.url, item);
      }
      return {
        ...prev,
        opportunities: [...map.values()],
      };
    });
  };

  const toggleOpportunityBookmark = (id: string) => {
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === id ? { ...o, bookmarked: !o.bookmarked } : o
      ),
    }));
  };

  const setOpportunityStatus = (id: string, status: OpportunityItem['trackingStatus']) => {
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === id ? { ...o, trackingStatus: status, bookmarked: status !== 'none' ? true : o.bookmarked } : o
      ),
    }));
  };

  const addApplication = (app: Omit<ApplicationRecord, 'id' | 'updatedAt'>) => {
    setState((prev) => ({
      ...prev,
      applications: [
        {
          ...app,
          id: `app-${Date.now()}`,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
        ...prev.applications,
      ],
    }));
  };

  const updateApplicationStage = (id: string, stage: ApplicationRecord['stage']) => {
    setState((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        a.id === id ? { ...a, stage, updatedAt: new Date().toISOString().slice(0, 10) } : a
      ),
    }));
  };

  const deleteApplication = (id: string) => {
    setState((prev) => ({
      ...prev,
      applications: prev.applications.filter((a) => a.id !== id),
    }));
  };

  const addInterviewSession = (session: MockInterviewSession) => {
    setState((prev) => ({
      ...prev,
      interviews: [session, ...prev.interviews].slice(0, 25),
    }));
  };

  const setResumeAnalysis = (analysis: ResumeAnalysisResult) => {
    setState((prev) => ({ ...prev, lastResumeAnalysis: analysis }));
  };

  const appendAgentMessages = (msgs: AgentMessage[]) => {
    setState((prev) => ({
      ...prev,
      agentMessages: [...prev.agentMessages, ...msgs].slice(-40),
    }));
  };

  const resolveAgentProposal = (
    messageId: string,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ) => {
    setState((prev) => {
      let appliedProposal: PlanChangeProposal | null = null;
      const agentMessages = prev.agentMessages.map((msg) => {
        if (msg.id !== messageId || !msg.proposals) return msg;
        return {
          ...msg,
          proposals: msg.proposals.map((p) => {
            if (p.id !== proposalId) return p;
            if (decision === 'approved') appliedProposal = p;
            return { ...p, status: decision };
          }),
        };
      });

      if (!appliedProposal) {
        return { ...prev, agentMessages };
      }

      const prop = appliedProposal as PlanChangeProposal;
      let nextProfile = { ...prev.profile };
      let nextRoadmaps = { ...prev.roadmaps };

      if (prop.actionType === 'enable_recovery_mode' && nextRoadmaps['7d']) {
        nextRoadmaps['7d'] = applyRecoveryPlan(nextRoadmaps['7d'], nextProfile.weeklyHours, undefined, nextProfile.examPeriods);
      } else if (prop.actionType === 'set_weekly_hours') {
        const hrs = Number(prop.payload.targetValue);
        if (hrs >= 2 && hrs <= 50) {
          nextProfile.weeklyHours = hrs;
          nextRoadmaps = {
            '7d': generateRoadmap(nextProfile, '7d'),
            '30d': generateRoadmap(nextProfile, '30d'),
            '90d': generateRoadmap(nextProfile, '90d'),
          };
        }
      } else if (prop.actionType === 'enable_zero_budget') {
        nextProfile.zeroBudgetMode = true;
        nextProfile.budgetInr = 0;
      } else if (prop.actionType === 'select_career') {
        const matched = CAREER_TRACKS.find(
          (c) =>
            c.id === prop.payload.targetValue ||
            c.title.toLowerCase().includes(String(prop.payload.targetValue).toLowerCase())
        );
        if (matched) {
          nextProfile.selectedCareerId = matched.id;
          nextRoadmaps['7d'] = generateRoadmap(nextProfile, '7d');
        }
      } else if (prop.actionType === 'add_roadmap_task') {
        const current7d = nextRoadmaps['7d'] ?? generateRoadmap(nextProfile, '7d');
        nextRoadmaps['7d'] = {
          ...current7d,
          tasks: [
            {
              id: `task-agent-${Date.now()}`,
              title: String(prop.payload.targetValue || prop.title),
              description: prop.description,
              dayOffset: 0,
              scheduledDate: new Date().toISOString().slice(0, 10),
              estimatedMinutes: 45,
              skillId: 'agent-focus',
              prerequisites: [],
              resourceTitle: 'Official Docs',
              resourceUrl: 'https://roadmap.sh/',
              isFree: true,
              outcome: 'Verified completion note',
              status: 'pending',
              examAdjusted: false,
              recoveryTag: false,
            },
            ...current7d.tasks,
          ],
        };
      }

      return {
        ...prev,
        profile: nextProfile,
        roadmaps: nextRoadmaps,
        agentMessages,
      };
    });
    announce(decision === 'approved' ? 'Plan change approved and applied' : 'Plan change dismissed');
  };

  const resetAllData = () => {
    if (firebaseUser && firebaseUser.emailVerified) {
      void deleteCloudUserData(firebaseUser.uid);
    }
    void localGuestRepository.deleteWorkspace();
    const fresh = createInitialWorkspaceState();
    if (firebaseUser) {
      fresh.profile = {
        ...fresh.profile,
        id: firebaseUser.uid,
        name: firebaseUser.displayName?.trim() || fresh.profile.name,
      };
      fresh.activeModule = 'dashboard';
    }
    setState(fresh);
    announce('All workspace data deleted');
  };

  const recommendations = useMemo(() => recommendCareers(state.profile), [state.profile]);
  const skillGap = useMemo(() => calculateSkillGap(state.profile), [state.profile]);
  const prioritizedActions = useMemo(
    () =>
      computePrioritizedActions(
        state.profile,
        state.roadmaps['7d'],
        state.opportunities,
        state.applications,
        state.projects
      ),
    [state.profile, state.roadmaps, state.opportunities, state.applications, state.projects]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        state,
        theme,
        cloudSyncStatus,
        pendingGuestMigration,
        cloudHasExistingData,
        lastSyncedAt,
        resolveGuestMigration,
        toggleTheme,
        setActiveModule,
        setLanguage,
        loadPersona,
        samplePersonaBlocked,
        updateProfile,
        selectCareer,
        setRoadmap,
        updateTaskStatus,
        editTask,
        triggerRecoveryMode,
        triggerExamRebalance,
        upsertSkill,
        saveProject,
        toggleProjectMilestone,
        updateProjectEvidence,
        mergeOpportunities,
        toggleOpportunityBookmark,
        setOpportunityStatus,
        addApplication,
        updateApplicationStage,
        deleteApplication,
        addInterviewSession,
        setResumeAnalysis,
        appendAgentMessages,
        resolveAgentProposal,
        resetAllData,
        recommendations,
        skillGap,
        prioritizedActions,
        announcement,
        announce,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
