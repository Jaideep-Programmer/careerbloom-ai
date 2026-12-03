import type { CareerWorkspaceState, StudentProfile } from '../shared/types.ts';
import {
  clearWorkspaceStorage,
  createInitialWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from '../utils/storage.ts';

export interface AuthUserSummary {
  uid: string;
  displayName: string;
  email: string | null;
  provider: 'guest' | 'google' | 'email' | 'github' | 'linkedin_oidc';
}

export interface WorkspaceRepositoryAdapter {
  mode: 'guest_local' | 'firebase_cloud';
  getCurrentUser(): AuthUserSummary;
  loadWorkspace(): Promise<CareerWorkspaceState>;
  saveWorkspace(state: CareerWorkspaceState): Promise<void>;
  deleteWorkspace(): Promise<void>;
  updateProfile?(patch: Partial<StudentProfile>): Promise<void>;
}

/**
 * Active Guest Mode implementation backed by private browser LocalStorage.
 * Designed behind WorkspaceRepositoryAdapter so future Firebase Auth
 * (Google Sign-In / Email) and Firestore persistence can plug in cleanly
 * without changing UI components.
 */
export const localGuestRepository: WorkspaceRepositoryAdapter = {
  mode: 'guest_local',
  getCurrentUser() {
    return {
      uid: 'guest-local',
      displayName: 'Guest Student',
      email: null,
      provider: 'guest',
    };
  },
  async loadWorkspace() {
    return loadWorkspaceState();
  },
  async saveWorkspace(state: CareerWorkspaceState) {
    saveWorkspaceState(state);
  },
  async deleteWorkspace() {
    clearWorkspaceStorage();
    saveWorkspaceState(createInitialWorkspaceState());
  },
};
