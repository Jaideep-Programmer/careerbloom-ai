import { describe, expect, it } from 'vitest';
import { samplePersonaBlockReason } from '../utils/samplePersonaGuard.ts';
import { createInitialWorkspaceState, createWorkspaceFromPersona } from '../utils/storage.ts';

const guest = { authReady: true, signedIn: false };
const pristine = createInitialWorkspaceState;

describe('sample persona safety', () => {
  it('permits a fresh guest without treating navigation or language as progress', () => {
    const workspace = pristine();
    workspace.activeModule = 'dashboard';
    workspace.profile.preferredLanguage = 'te';
    expect(samplePersonaBlockReason(workspace, guest)).toBeNull();
  });

  it('blocks signed-in accounts and waits for authentication to resolve', () => {
    expect(samplePersonaBlockReason(pristine(), { ...guest, signedIn: true })).toMatch(/account data/);
    expect(samplePersonaBlockReason(pristine(), { ...guest, authReady: false })).toMatch(/Checking/);
  });

  it('protects a profile that was edited before onboarding was finished', () => {
    const workspace = pristine();
    workspace.profile.name = 'Jaideep';
    workspace.profile.weeklyHours = 4;
    expect(samplePersonaBlockReason(workspace, guest)).toMatch(/replace your current workspace/);
  });

  it('protects an existing roadmap or a sample workspace with edits', () => {
    const sample = createWorkspaceFromPersona('persona-cse');
    const workspace = pristine();
    workspace.roadmaps['7d'] = sample.roadmaps['7d'];
    expect(samplePersonaBlockReason(workspace, guest)).not.toBeNull();
    expect(samplePersonaBlockReason(sample, guest)).not.toBeNull();
  });

  it('protects a guest bookmark before onboarding', () => {
    const workspace = pristine();
    const [first, ...rest] = workspace.opportunities;
    workspace.opportunities = [{ ...first, bookmarked: true }, ...rest];
    expect(samplePersonaBlockReason(workspace, guest)).not.toBeNull();
    expect(samplePersonaBlockReason(pristine(), guest)).toBeNull();
  });
});
