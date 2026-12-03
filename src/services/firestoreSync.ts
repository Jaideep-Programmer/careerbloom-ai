import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  CareerRoadmap,
  CareerWorkspaceState,
  SupportedLanguage,
  ThemeMode,
} from '../shared/types.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { createInitialWorkspaceState } from '../utils/storage.ts';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function clampStringArray(arr: unknown, maxItems: number, maxItemLen = 180): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is string => typeof item === 'string' && item.length > 0)
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxItemLen));
}

function sanitizeRoadmap(roadmap: CareerRoadmap | null): CareerRoadmap | null {
  if (!roadmap) return null;
  return stripUndefined({
    ...roadmap,
    tasks: Array.isArray(roadmap.tasks) ? roadmap.tasks.slice(0, 30) : [],
  });
}

export interface SanitizedCloudWorkspacePayload {
  uid: string;
  profile: CareerWorkspaceState['profile'];
  roadmaps: Record<'7d' | '30d' | '90d', CareerRoadmap | null>;
  projects: CareerWorkspaceState['projects'];
  opportunities: CareerWorkspaceState['opportunities'];
  applications: CareerWorkspaceState['applications'];
  interviews: CareerWorkspaceState['interviews'];
  agentMessages: CareerWorkspaceState['agentMessages'];
  theme: ThemeMode;
  activeModule: CareerWorkspaceState['activeModule'];
  activePersonaId: string | null;
}

/**
 * Enforces blueprint size boundaries & privacy invariants before any Firestore write:
 * - Never writes `lastResumeAnalysis` or raw resume files to Firestore.
 * - Clamps all strings and lists to match firebase-blueprint.json & firestore.rules.
 */
export function sanitizeWorkspaceForFirestore(
  uid: string,
  state: CareerWorkspaceState,
  theme: ThemeMode
): SanitizedCloudWorkspacePayload {
  const p = state.profile;
  return stripUndefined({
    uid: clampString(uid, 128),
    profile: {
      id: clampString(p.id || uid, 128, uid),
      name: clampString(p.name.trim() || 'Student', 100, 'Student'),
      stage: p.stage,
      branch: clampString(p.branch, 120),
      interests: clampStringArray(p.interests, 20, 120),
      interestScores: p.interestScores,
      strengths: clampStringArray(p.strengths, 20, 120),
      skills: Array.isArray(p.skills) ? p.skills.slice(0, 60) : [],
      preferredLanguage: p.preferredLanguage,
      careerGoals: clampStringArray(p.careerGoals, 10, 160),
      selectedCareerId: p.selectedCareerId ? clampString(p.selectedCareerId, 64) : null,
      weeklyHours: Math.min(60, Math.max(1, Number(p.weeklyHours) || 10)),
      budgetInr: Math.min(500000, Math.max(0, Number(p.budgetInr) || 0)),
      zeroBudgetMode: Boolean(p.zeroBudgetMode),
      constraints: clampStringArray(p.constraints, 15, 160),
      examPeriods: Array.isArray(p.examPeriods) ? p.examPeriods.slice(0, 10) : [],
      onboardingCompleted: Boolean(p.onboardingCompleted),
      updatedAt: clampString(p.updatedAt || new Date().toISOString(), 64),
    },
    roadmaps: {
      '7d': sanitizeRoadmap(state.roadmaps['7d']),
      '30d': sanitizeRoadmap(state.roadmaps['30d']),
      '90d': sanitizeRoadmap(state.roadmaps['90d']),
    },
    projects: Array.isArray(state.projects) ? state.projects.slice(0, 40) : [],
    opportunities: Array.isArray(state.opportunities) ? state.opportunities.slice(0, 60) : [],
    applications: Array.isArray(state.applications) ? state.applications.slice(0, 60) : [],
    interviews: Array.isArray(state.interviews) ? state.interviews.slice(0, 25) : [],
    agentMessages: Array.isArray(state.agentMessages) ? state.agentMessages.slice(-40) : [],
    theme: theme === 'dark' ? 'dark' : 'light',
    activeModule: state.activeModule,
    activePersonaId: state.activePersonaId ? clampString(state.activePersonaId, 64) : null,
  });
}

export function hydrateWorkspaceFromCloud(
  raw: Record<string, unknown>,
  fallbackName: string
): { workspace: CareerWorkspaceState; theme: ThemeMode } {
  const base = createInitialWorkspaceState();
  const profileRaw = (raw.profile as Partial<CareerWorkspaceState['profile']>) || {};
  const roadmapsRaw = (raw.roadmaps as Partial<CareerWorkspaceState['roadmaps']>) || {};
  const theme: ThemeMode = raw.theme === 'dark' ? 'dark' : 'light';

  const workspace: CareerWorkspaceState = {
    ...base,
    profile: {
      ...base.profile,
      ...profileRaw,
      name: profileRaw.name || fallbackName || base.profile.name,
    },
    roadmaps: {
      '7d': roadmapsRaw['7d'] ?? null,
      '30d': roadmapsRaw['30d'] ?? null,
      '90d': roadmapsRaw['90d'] ?? null,
    },
    projects: Array.isArray(raw.projects) && raw.projects.length > 0 ? (raw.projects as CareerWorkspaceState['projects']) : base.projects,
    opportunities:
      Array.isArray(raw.opportunities) && raw.opportunities.length > 0
        ? (raw.opportunities as CareerWorkspaceState['opportunities'])
        : base.opportunities,
    applications: Array.isArray(raw.applications) ? (raw.applications as CareerWorkspaceState['applications']) : [],
    interviews: Array.isArray(raw.interviews) ? (raw.interviews as CareerWorkspaceState['interviews']) : [],
    lastResumeAnalysis: null, // Resumes are never auto-stored in Firestore
    agentMessages: Array.isArray(raw.agentMessages) ? (raw.agentMessages as CareerWorkspaceState['agentMessages']) : [],
    activeModule:
      typeof raw.activeModule === 'string'
        ? (raw.activeModule as CareerWorkspaceState['activeModule'])
        : 'dashboard',
    activePersonaId: typeof raw.activePersonaId === 'string' ? raw.activePersonaId : null,
  };

  return { workspace, theme };
}

export function hasMeaningfulGuestProgress(state: CareerWorkspaceState): boolean {
  return Boolean(
    state.profile.onboardingCompleted ||
      state.profile.selectedCareerId ||
      state.profile.skills.length > 0 ||
      state.applications.length > 0 ||
      state.interviews.length > 0 ||
      state.agentMessages.length > 0 ||
      state.projects.some((p) => p.saved || p.githubUrl || p.milestones.some((m) => m.completed)) ||
      state.opportunities.some((o) => o.bookmarked || o.trackingStatus !== 'none')
  );
}

export async function ensureUserDocuments(
  user: User,
  theme: ThemeMode,
  preferredLanguage: SupportedLanguage
): Promise<boolean> {
  if (!db || !user.emailVerified) return false;
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/account`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'account');

  const fallbackProviderName = user.providerData.find((p) => p.displayName)?.displayName?.trim();
  const fallbackProviderPhoto = user.providerData.find((p) => p.photoURL)?.photoURL ?? null;
  const fallbackProviderEmail = user.providerData.find((p) => p.email)?.email ?? null;

  const safeDisplayName = clampString(
    user.displayName?.trim() ||
      fallbackProviderName ||
      (user.email || fallbackProviderEmail)?.split('@')[0] ||
      'Student',
    80,
    'Student'
  );
  const safePhoto =
    user.photoURL || fallbackProviderPhoto
      ? clampString(user.photoURL || fallbackProviderPhoto || '', 512)
      : null;
  const safeEmail = clampString(
    user.email || fallbackProviderEmail || `${user.uid}@users.local`,
    254
  );
  const providerIds =
    user.providerData.length > 0
      ? user.providerData.map((p) => clampString(p.providerId, 64)).slice(0, 6)
      : ['password'];

  try {
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: user.uid,
        displayName: safeDisplayName,
        photoURL: safePhoto,
        preferredLanguage,
        theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(privateRef, {
        uid: user.uid,
        email: safeEmail,
        emailVerified: Boolean(user.emailVerified),
        providerIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false; // Newly provisioned user record
    }

    await updateDoc(userRef, {
      displayName: safeDisplayName,
      photoURL: safePhoto,
      updatedAt: serverTimestamp(),
    });
    const existingPrivate = await getDoc(privateRef);
    if (existingPrivate.exists()) {
      await updateDoc(privateRef, {
        email: safeEmail,
        emailVerified: Boolean(user.emailVerified),
        providerIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(privateRef, {
        uid: user.uid,
        email: safeEmail,
        emailVerified: Boolean(user.emailVerified),
        providerIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export async function checkCloudWorkspaceExists(uid: string): Promise<boolean> {
  if (!db) return false;
  const path = `users/${uid}/workspaces/primary`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'workspaces', 'primary'));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudWorkspace(
  uid: string,
  state: CareerWorkspaceState,
  theme: ThemeMode
): Promise<void> {
  if (!db) return;
  const path = `users/${uid}/workspaces/primary`;
  const workspaceRef = doc(db, 'users', uid, 'workspaces', 'primary');
  const payload = sanitizeWorkspaceForFirestore(uid, state, theme);

  try {
    const existing = await getDoc(workspaceRef);
    if (!existing.exists()) {
      await setDoc(workspaceRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(workspaceRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }

    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      preferredLanguage: payload.profile.preferredLanguage,
      theme: payload.theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCloudWorkspace(
  uid: string,
  fallbackName: string,
  onUpdate: (data: { workspace: CareerWorkspaceState; theme: ThemeMode }) => void
): Unsubscribe {
  if (!db) {
    return () => {};
  }
  const path = `users/${uid}/workspaces/primary`;
  const workspaceRef = doc(db, 'users', uid, 'workspaces', 'primary');

  return onSnapshot(
    workspaceRef,
    (snapshot) => {
      if (!snapshot.exists() || snapshot.metadata.hasPendingWrites) {
        return;
      }
      const raw = snapshot.data() as Record<string, unknown>;
      onUpdate(hydrateWorkspaceFromCloud(raw, fallbackName));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function updateCloudUserMetadata(
  uid: string,
  patch: { displayName?: string; photoURL?: string | null; preferredLanguage?: SupportedLanguage; theme?: ThemeMode }
): Promise<void> {
  if (!db) return;
  const path = `users/${uid}`;
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.displayName !== undefined) {
      updatePayload.displayName = clampString(patch.displayName.trim() || 'Student', 80, 'Student');
    }
    if (patch.photoURL !== undefined) {
      updatePayload.photoURL = patch.photoURL ? clampString(patch.photoURL, 512) : null;
    }
    if (patch.preferredLanguage !== undefined) {
      updatePayload.preferredLanguage = patch.preferredLanguage;
    }
    if (patch.theme !== undefined) {
      updatePayload.theme = patch.theme;
    }
    await updateDoc(doc(db, 'users', uid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudUserData(uid: string): Promise<void> {
  if (!db) return;
  const workspacePath = `users/${uid}/workspaces/primary`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workspaces', 'primary'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, workspacePath);
  }
}
