import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  hasMeaningfulGuestProgress,
  hydrateWorkspaceFromCloud,
  sanitizeWorkspaceForFirestore,
} from '../services/firestoreSync.ts';
import { createInitialWorkspaceState, createWorkspaceFromPersona } from '../utils/storage.ts';

describe('Firestore Security Rules & Payload Privacy Invariants', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
  ) as {
    entities: Record<string, { properties: Record<string, { maxLength?: number }> }>;
    firestore: Record<string, unknown>;
  };

  it('enforces default-deny catch-all, no collection listing, and email verification in firestore.rules', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    expect(rulesText).toContain('request.auth.uid == userId');
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain('allow list: if false;');
    expect(rulesText).toContain('existsAfter(/databases/$(database)/documents/users/$(userId))');
    expect(rulesText).toContain('get(/databases/$(database)/documents/users/$(userId)).data.uid == request.auth.uid');
  });

  it('isolates PII under split private subcollection and excludes raw resume fields', () => {
    expect(blueprint.firestore['/users/{userId}']).toBeDefined();
    expect(blueprint.firestore['/users/{userId}/private/{docId}']).toBeDefined();
    expect(blueprint.firestore['/users/{userId}/workspaces/{workspaceId}']).toBeDefined();

    // UserProfile must not contain email; UserPrivateAccount must isolate email
    expect(blueprint.entities.UserProfile.properties.email).toBeUndefined();
    expect(blueprint.entities.UserPrivateAccount.properties.email).toBeDefined();

    // Workspace rules explicitly disallow shadow/ghost fields and never allow lastResumeAnalysis or resumeText
    expect(rulesText).not.toContain('lastResumeAnalysis');
    expect(rulesText).not.toContain('resumeText');
    expect(rulesText).toContain('affectedKeys().hasOnly(');
    expect(rulesText).toContain('incoming().uid == existing().uid');
    expect(rulesText).toContain('incoming().createdAt == existing().createdAt');
    expect(rulesText).toContain('incoming().updatedAt == request.time');
  });

  it('strips sensitive resume analyses and clamps oversized payloads before Firestore sync', () => {
    const base = createWorkspaceFromPersona('persona-cse');
    base.profile.name = 'A'.repeat(250);
    base.profile.weeklyHours = 999;
    base.profile.budgetInr = -50;
    base.lastResumeAnalysis = {
      analyzedAt: '2026-12-01T00:00:00Z',
      source: 'deterministic_fallback',
      keywordAnalysis: {
        requiredKeywords: ['React'],
        matchedKeywords: ['React'],
        relatedSkills: [],
        missingKeywords: [],
        coveragePercent: 100,
        scoringFormulaExplanation: 'Test formula',
      },
      feedback: ['Private resume content'],
      improvedBullets: [],
      linkedinHeadline: 'Private headline',
      aboutSection: 'Private about',
      portfolioSuggestions: [],
      disclaimer: 'Advisory only',
    };

    const sanitized = sanitizeWorkspaceForFirestore('uid_user_1', base, 'dark');

    // Never upload resume analysis to Firestore
    expect((sanitized as unknown as Record<string, unknown>).lastResumeAnalysis).toBeUndefined();
    expect(sanitized.uid).toBe('uid_user_1');
    expect(sanitized.profile.name.length).toBeLessThanOrEqual(100);
    expect(sanitized.profile.weeklyHours).toBe(60);
    expect(sanitized.profile.budgetInr).toBe(0);
    expect(sanitized.theme).toBe('dark');
  });

  it('correctly identifies meaningful guest progress vs blank workspace and hydrates without resume data', () => {
    const emptyGuest = createInitialWorkspaceState();
    expect(hasMeaningfulGuestProgress(emptyGuest)).toBe(false);

    const activeGuest = createWorkspaceFromPersona('persona-final-year');
    expect(hasMeaningfulGuestProgress(activeGuest)).toBe(true);

    const hydrated = hydrateWorkspaceFromCloud(
      {
        uid: 'uid_abc',
        theme: 'dark',
        activeModule: 'roadmap',
        profile: { name: 'Cloud Student', weeklyHours: 14 },
        applications: [],
      },
      'Fallback Name'
    );
    expect(hydrated.theme).toBe('dark');
    expect(hydrated.workspace.activeModule).toBe('roadmap');
    expect(hydrated.workspace.profile.name).toBe('Cloud Student');
    expect(hydrated.workspace.lastResumeAnalysis).toBeNull();
  });
});
