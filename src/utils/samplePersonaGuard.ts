import type { CareerWorkspaceState } from '../shared/types.ts';
import { createInitialWorkspaceState } from './storage.ts';

export function samplePersonaBlockReason(
  workspace: CareerWorkspaceState,
  session: { authReady: boolean; signedIn: boolean },
): string | null {
  if (!session.authReady) return 'Checking your session before loading a sample.';
  if (session.signedIn) {
    return 'To protect your account data, try a sample in a private browsing window without signing in.';
  }

  const pristine = createInitialWorkspaceState();
  const comparable = (state: CareerWorkspaceState) => {
    const { activeModule: _activeModule, profile, ...data } = state;
    const { updatedAt: _updatedAt, preferredLanguage: _preferredLanguage, ...profileData } = profile;
    return { ...data, profile: profileData };
  };
  const currentData = comparable(workspace);
  const originalData = comparable(pristine);
  const pristineData = Object.keys(currentData).length === Object.keys(originalData).length
    && (Object.keys(originalData) as Array<keyof typeof originalData>).every(
      (key) => JSON.stringify(currentData[key]) === JSON.stringify(originalData[key]),
    );

  return pristineData
    ? null
    : 'Loading a sample here would replace your current workspace. To keep your progress, open CareerBloom AI in a fresh private browsing window.';
}
