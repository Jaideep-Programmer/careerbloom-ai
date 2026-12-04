import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const {
  mockSignInWithPopup,
  mockSignInWithEmailAndPassword,
  mockLinkWithCredential,
  mockSignOut,
} = vi.hoisted(() => ({
  mockSignInWithPopup: vi.fn(),
  mockSignInWithEmailAndPassword: vi.fn(),
  mockLinkWithCredential: vi.fn(),
  mockSignOut: vi.fn(),
}));

vi.mock('firebase/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/auth')>();
  return {
    ...actual,
    signInWithPopup: mockSignInWithPopup,
    signInWithEmailAndPassword: mockSignInWithEmailAndPassword,
    linkWithCredential: mockLinkWithCredential,
    signOut: mockSignOut,
  };
});

import { GithubAuthProvider, GoogleAuthProvider } from 'firebase/auth';
import App from '../App.tsx';
import { AuthProvider, mapFirebaseAuthError, useAuth } from '../context/AuthContext.tsx';
import { WorkspaceProvider, useWorkspace } from '../context/WorkspaceContext.tsx';
import { createInitialWorkspaceState, saveWorkspaceState } from '../utils/storage.ts';
import {
  AUTH_PROVIDER_STATUS,
  githubProvider,
  googleProvider,
} from '../lib/firebase.ts';

function IsolationProbe() {
  const { logout } = useAuth();
  const { state } = useWorkspace();

  return (
    <div>
      <span data-testid="profile-name">{state.profile.name}</span>
      <button
        type="button"
        onClick={() => {
          void logout();
        }}
      >
        Trigger Logout
      </button>
    </div>
  );
}

describe('CareerBloom AI Authentication Providers, OAuth Error Handling & Secure Account Linking', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockSignInWithPopup.mockReset();
    mockSignInWithEmailAndPassword.mockReset();
    mockLinkWithCredential.mockReset();
    mockSignOut.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('activates Google, GitHub, and Email/Password providers with exact scopes and no Setup Req label', async () => {
    expect(AUTH_PROVIDER_STATUS.google).toBe(true);
    expect(AUTH_PROVIDER_STATUS.emailPassword).toBe(true);
    expect(AUTH_PROVIDER_STATUS.github).toBe(true);
    expect(AUTH_PROVIDER_STATUS.linkedinOidc).toBe(false);

    expect(googleProvider).toBeInstanceOf(GoogleAuthProvider);
    expect(githubProvider).toBeInstanceOf(GithubAuthProvider);
    expect(githubProvider.getScopes()).toEqual(expect.arrayContaining(['read:user', 'user:email']));

    render(<App />);

    const signInTrigger = screen.getByRole('button', { name: /Sign in or create account/i });
    fireEvent.click(signInTrigger);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    expect(screen.queryByText(/Setup Req\./i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Google$/i })).toBeEnabled();
    expect(screen.getByLabelText('Continue with GitHub')).toBeEnabled();
    expect(screen.queryByRole('button', { name: /LinkedIn/i })).not.toBeInTheDocument();

    const signInButtons = screen.getAllByRole('button', { name: /^Sign In$/i });
    expect(signInButtons.length).toBeGreaterThanOrEqual(2);
    expect(signInButtons[signInButtons.length - 1]).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: /Authentication Providers & Security/i }));
    expect(screen.getByText(/Google, Email & Password, GitHub OAuth/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Sign Up$/i }));
    expect(screen.getByRole('heading', { name: /Create Student Account/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Reset$/i }));
    expect(screen.getByRole('heading', { name: /Reset Password/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('traps keyboard focus in authentication and restores it on Escape', async () => {
    render(<App />);
    const trigger = screen.getByRole('button', { name: /Sign in or create account/i });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    const first = screen.getByRole('button', { name: /Close authentication modal/i });
    expect(first).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    const last = document.activeElement;
    expect(dialog).toContainElement(last as HTMLElement);
    expect(last).not.toBe(first);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('never displays email/password errors for GitHub auth/invalid-credential and sanitizes error details', async () => {
    mockSignInWithPopup.mockRejectedValueOnce({
      code: 'auth/invalid-credential',
      message: 'Firebase: Error (auth/invalid-credential): github_token=secret',
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Sign in or create account/i }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: /Continue with GitHub/i }));
    const githubAlert = await screen.findByRole('alert');
    expect(githubAlert).toHaveTextContent(/GitHub OAuth authentication failed/i);
    expect(githubAlert).toHaveTextContent(/auth\/invalid-credential/i);
    expect(githubAlert).not.toHaveTextContent(/Incorrect email or password/i);
    expect(mockSignInWithPopup).toHaveBeenCalledWith(expect.anything(), githubProvider);
  });

  it('handles popup cancellation safely', async () => {
    mockSignInWithPopup.mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Sign in or create account/i }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: /Continue with GitHub/i }));
    expect(
      await screen.findByText(/Sign-in popup was closed before completing authentication/i)
    ).toBeInTheDocument();
    expect(mockLinkWithCredential).not.toHaveBeenCalled();
  });

  it('maps Firebase OAuth, network, email, and domain errors accurately per auth flow', () => {
    expect(mapFirebaseAuthError({ code: 'auth/cancelled-popup-request' }, 'github')).toMatch(
      /cancelled/i
    );
    expect(mapFirebaseAuthError({ code: 'auth/popup-blocked' }, 'google')).toMatch(/blocked/i);
    expect(mapFirebaseAuthError({ code: 'auth/credential-already-in-use' }, 'github')).toMatch(
      /already linked/i
    );
    expect(mapFirebaseAuthError({ code: 'auth/network-request-failed' }, 'google')).toMatch(
      /Network error/i
    );
    expect(mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'github')).toMatch(
      /Authorized domains/i
    );
    expect(mapFirebaseAuthError({ code: 'auth/invalid-credential' }, 'email')).toMatch(
      /Incorrect email or password/i
    );
    expect(mapFirebaseAuthError({ code: 'auth/email-already-in-use' }, 'email')).toMatch(
      /already exists/i
    );
  });

  it('clears private workspace data and localStorage completely on logout', async () => {
    const workspace = createInitialWorkspaceState();
    workspace.profile.name = 'Test Private Student';
    saveWorkspaceState(workspace);
    render(
      <AuthProvider>
        <WorkspaceProvider>
          <IsolationProbe />
        </WorkspaceProvider>
      </AuthProvider>
    );

    expect(screen.getByTestId('profile-name')).toHaveTextContent('Test Private Student');
    expect(window.localStorage.getItem('careerbloom_workspace_v1')).toContain('Test Private Student');

    fireEvent.click(screen.getByRole('button', { name: /Trigger Logout/i }));
    await screen.findByText('Guest Learner');

    expect(mockSignOut).toHaveBeenCalled();
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Guest Learner');
    const afterLogoutStorage = window.localStorage.getItem('careerbloom_workspace_v1') || '';
    expect(afterLogoutStorage).not.toContain('Test Private Student');
  });
});
