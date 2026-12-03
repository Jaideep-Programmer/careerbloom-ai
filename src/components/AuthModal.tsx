import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import {
  firebaseAuthDomain,
  firebaseProjectId,
  LINKEDIN_OIDC_METADATA,
} from '../lib/firebase.ts';
import { updateCloudUserMetadata } from '../services/firestoreSync.ts';

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function GitHubLogo() {
  return (
    <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}


function formatProviderName(providerId: string): string {
  switch (providerId) {
    case 'google.com':
      return 'Google';
    case 'github.com':
      return 'GitHub';
    case 'oidc.linkedin':
      return 'LinkedIn';
    case 'password':
      return 'Email & Password';
    default:
      return providerId;
  }
}

export function AuthModal() {
  const {
    firebaseUser,
    userSummary,
    providerStatus,
    authModalOpen,
    authModalTab,
    pendingLink,
    clearPendingLink,
    closeAuthModal,
    setAuthModalTab,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    signInWithGitHub,
    sendVerificationEmail,
    refreshVerificationStatus,
    sendPasswordReset,
    updateAccountProfile,
    logout,
  } = useAuth();
  const { updateProfile, announce, cloudSyncStatus } = useWorkspace();

  const dialogRef = useRef<HTMLDivElement>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [editName, setEditName] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showSetupHelp, setShowSetupHelp] = useState(false);

  useEffect(() => {
    if (authModalOpen) {
      setErrorMsg(null);
      setInfoMsg(null);
      if (userSummary) {
        setEditName(userSummary.displayName);
        setEditPhotoUrl(userSummary.photoURL || '');
      } else if (pendingLink?.email) {
        setEmail((prev) => prev || pendingLink.email || '');
      }
    }
  }, [authModalOpen, authModalTab, userSummary, pendingLink]);

  useEffect(() => {
    if (!authModalOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.tabIndex >= 0 && !el.closest('[hidden], [inert], [aria-hidden="true"]') &&
      getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
    (focusable()[0] ?? dialog).focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAuthModal();
      } else if (e.key === 'Tab') {
        const items = focusable();
        const first = items[0];
        const last = items[items.length - 1];
        const current = document.activeElement;
        if (!first || !last) {
          e.preventDefault();
          dialog.focus();
        } else if (!items.includes(current as HTMLElement) || (e.shiftKey ? current === first : current === last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const outcome = await signInWithGoogle();
      announce(
        outcome.linkedProvider
          ? `Signed in with Google and linked ${outcome.linkedProvider}`
          : 'Signed in with Google'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGitHub = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const outcome = await signInWithGitHub();
      announce(
        outcome.linkedProvider
          ? `Signed in with GitHub and linked ${outcome.linkedProvider}`
          : 'Signed in with GitHub'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'GitHub login failed');
    } finally {
      setBusy(false);
    }
  };


  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      if (authModalTab === 'signin') {
        const outcome = await signInWithEmail(email, password);
        announce(
          outcome.linkedProvider
            ? `Signed in and securely linked ${outcome.linkedProvider}`
            : 'Signed in with email'
        );
      } else if (authModalTab === 'signup') {
        await registerWithEmail(fullName, email, password);
        announce('Account created. Verification email sent.');
      } else if (authModalTab === 'reset') {
        await sendPasswordReset(email);
        setInfoMsg(`Password reset link sent to ${email.trim()}. Check your inbox.`);
        announce('Password reset email sent');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAccountSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await updateAccountProfile({
        displayName: editName,
        photoURL: editPhotoUrl || null,
      });
      updateProfile({ name: editName.trim().slice(0, 80) });
      if (firebaseUser?.emailVerified) {
        await updateCloudUserMetadata(firebaseUser.uid, {
          displayName: editName.trim(),
          photoURL: editPhotoUrl.trim() || null,
        });
      }
      setInfoMsg('Account settings saved.');
      announce('Account profile updated');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update account profile');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendVerificationEmail();
      setInfoMsg('Verification email resent. Open the link in your inbox, then click Refresh.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend verification email');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerified = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const verified = await refreshVerificationStatus();
      setInfoMsg(
        verified
          ? 'Email verified! Cloud Firestore sync is now unlocked.'
          : 'Email is still pending verification. Please click the link sent to your inbox.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to refresh status');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await logout();
      announce('Signed out securely');
    } finally {
      setBusy(false);
    }
  };

  const isSignedIn = Boolean(userSummary);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF6] dark:bg-[#1B1B1B] border border-[var(--cb-border)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#262626] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
              CareerBloom AI · Cloud Account
            </p>
            <h2 id="auth-modal-title" className="font-display text-xl font-semibold">
              {isSignedIn
                ? 'Account & Cloud Sync'
                : authModalTab === 'signup'
                ? 'Create Student Account'
                : authModalTab === 'reset'
                ? 'Reset Password'
                : 'Sign In to Sync Progress'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="p-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#1B1B1B] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-800 dark:text-red-300 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-3 rounded-lg border border-[#2F6B4F]/40 dark:border-[#D4AF37]/40 bg-[#E7F1E8] dark:bg-[#262626] text-xs leading-relaxed"
            >
              {infoMsg}
            </div>
          )}

          {!isSignedIn && pendingLink && (
            <div
              role="status"
              className="p-3.5 rounded-xl border border-[#2F6B4F]/50 dark:border-[#D4AF37]/50 bg-[#E7F1E8] dark:bg-[#262626] space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-[#1F2A22] dark:text-[#F8F5EE]">
                  <Link2 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0" />
                  <span>Verify Existing Account to Link {pendingLink.providerLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearPendingLink();
                    setErrorMsg(null);
                  }}
                  className="text-[11px] font-semibold underline text-[#526257] dark:text-[#B8B09C] hover:text-[#1F2A22] dark:hover:text-[#F8F5EE] cursor-pointer shrink-0"
                >
                  Cancel
                </button>
              </div>
              <p className="text-[#36453A] dark:text-[#D8D1BE] leading-relaxed">
                Sign in with your original method
                {pendingLink.email ? ` for ${pendingLink.email}` : ''} (Google, Email &amp;
                Password, or GitHub) to verify ownership and link{' '}
                <strong>{pendingLink.providerLabel}</strong> automatically.
              </p>
            </div>
          )}

          {isSignedIn && userSummary ? (
            <div className="space-y-5">
              {/* Profile Summary */}
              <div className="p-4 rounded-xl bg-[#F7F2E7] dark:bg-[#262626] border border-[var(--cb-border)] flex items-center gap-3.5">
                {userSummary.photoURL ? (
                  <img
                    src={userSummary.photoURL}
                    alt={userSummary.displayName}
                    className="w-12 h-12 rounded-full object-cover border border-[var(--cb-border)] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] flex items-center justify-center font-display text-lg font-semibold shrink-0">
                    {userSummary.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm truncate">{userSummary.displayName}</p>
                  <p className="text-xs text-[#526257] dark:text-[#B8B09C] truncate">
                    {userSummary.email || 'Authenticated Account'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                    {userSummary.emailVerified ? (
                      <span className="inline-flex items-center gap-1 text-[#2F6B4F] dark:text-[#F3D27A] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified · {cloudSyncStatus === 'synced' ? 'Cloud Synced' : 'Ready'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                        <Mail className="w-3.5 h-3.5" />
                        Email Verification Pending
                      </span>
                    )}
                    {userSummary.providerIds.length > 0 && (
                      <span className="text-[11px] text-[#526257] dark:text-[#B8B09C]">
                        · via {userSummary.providerIds.map(formatProviderName).join(', ')}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!userSummary.emailVerified && (
                <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 space-y-3 text-xs">
                  <p className="font-semibold">
                    Verify your email address to activate Cloud Firestore sync.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleResendVerification}
                      className="px-3 py-1.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Resend Verification Email
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRefreshVerified}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#1B1B1B] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh Status
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleAccountSave} className="space-y-3">
                <label className="block space-y-1 text-xs font-medium">
                  <span>Display Name</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#262626] text-sm"
                  />
                </label>

                <label className="block space-y-1 text-xs font-medium">
                  <span>Profile Photo URL (Optional HTTPS)</span>
                  <input
                    type="url"
                    maxLength={512}
                    placeholder="https://example.com/avatar.jpg"
                    value={editPhotoUrl}
                    onChange={(e) => setEditPhotoUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#262626] text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#2F6B4F] hover:bg-[#24543D] dark:bg-[#D4AF37] dark:hover:bg-[#E2C156] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Account Settings'}
                </button>
              </form>

              <div className="p-3 rounded-lg bg-[#E7F1E8] dark:bg-[#262626] text-xs flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0 mt-0.5" />
                <span>
                  Owner-isolated Cloud Firestore rules active. Original resumes are never uploaded
                  to cloud storage.
                </span>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[var(--cb-border)] hover:border-red-500 text-xs font-semibold text-red-700 dark:text-red-400 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out Securely
              </button>
            </div>
          ) : (
            <>
              {/* Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F7F2E7] dark:bg-[#262626] border border-[var(--cb-border)] text-xs font-semibold">
                {(
                  [
                    ['signin', 'Sign In'],
                    ['signup', 'Sign Up'],
                    ['reset', 'Reset'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAuthModalTab(id)}
                    className={`py-2 rounded-lg transition-colors cursor-pointer ${
                      authModalTab === id
                        ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                        : 'text-[#526257] dark:text-[#B8B09C] hover:text-[#1F2A22] dark:hover:text-[#F8F5EE]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* OAuth Provider Buttons */}
              {authModalTab !== 'reset' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busy || !providerStatus.google}
                    onClick={handleGoogle}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <GoogleLogo />
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !providerStatus.github}
                    onClick={handleGitHub}
                    aria-label="Continue with GitHub"
                    title={
                      providerStatus.github
                        ? 'Continue with GitHub'
                        : 'Configure GitHub OAuth credentials in Firebase Console to enable'
                    }
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] text-xs font-semibold transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <GitHubLogo />
                    <span>
                      GitHub {!providerStatus.github && '(Setup Req.)'}
                    </span>
                  </button>
                </div>
              )}

              {/* Divider */}
              {authModalTab !== 'reset' && (
                <div className="flex items-center gap-3 text-xs text-[#526257] dark:text-[#B8B09C]">
                  <span className="flex-1 h-px bg-[var(--cb-border)]" />
                  <span>or with email</span>
                  <span className="flex-1 h-px bg-[var(--cb-border)]" />
                </div>
              )}

              {/* Email/Password Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                {authModalTab === 'signup' && (
                  <label className="block space-y-1 text-xs font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5" />
                      Full Name
                    </span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Divya Reddy"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#262626] text-sm"
                    />
                  </label>
                )}

                <label className="block space-y-1 text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    Email Address
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#262626] text-sm"
                  />
                </label>

                {authModalTab !== 'reset' && (
                  <label className="block space-y-1 text-xs font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      Password {authModalTab === 'signup' && '(min 8 characters)'}
                    </span>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={authModalTab === 'signup' ? 8 : 6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 pr-10 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#262626] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#526257] dark:text-[#B8B09C] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#2F6B4F] hover:bg-[#24543D] dark:bg-[#D4AF37] dark:hover:bg-[#E2C156] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy
                    ? 'Processing...'
                    : authModalTab === 'signin'
                    ? 'Sign In'
                    : authModalTab === 'signup'
                    ? 'Create Account & Verify Email'
                    : 'Send Password Reset Link'}
                </button>
              </form>

              {authModalTab === 'signin' && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setAuthModalTab('reset')}
                    className="text-xs font-medium text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
                  >
                    Forgot your password?
                  </button>
                </div>
              )}

              {/* Provider Security & Status Disclosure */}
              <div className="border-t border-[var(--cb-border)] pt-3">
                <button
                  type="button"
                  onClick={() => setShowSetupHelp((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-medium text-[#526257] dark:text-[#B8B09C] hover:text-[#1F2A22] dark:hover:text-[#F8F5EE] cursor-pointer"
                >
                  <span>Authentication Providers &amp; Security</span>
                  {showSetupHelp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showSetupHelp && (
                  <div className="mt-2.5 p-3 rounded-lg bg-[#F7F2E7] dark:bg-[#262626] text-[11px] text-[#526257] dark:text-[#B8B09C] space-y-1.5 leading-relaxed">
                    <p>
                      <strong>Active Providers</strong>: Google
                      {providerStatus.emailPassword ? ', Email & Password' : ''}
                      {providerStatus.github ? ', GitHub OAuth' : ''} for project{' '}
                      <code className="font-mono-num">{firebaseProjectId}</code>.
                    </p>
                    <p>
                      OAuth callback handler:{' '}
                      <code className="font-mono-num break-all">
                        https://{firebaseAuthDomain}/__/auth/handler
                      </code>
                    </p>
                    <p>
                      Cross-device Cloud Firestore sync requires verified email ownership and
                      strictly isolates data per student UID. Original resumes are never uploaded.
                    </p>
                  </div>
                )}
              </div>

              {/* Continue as Guest */}
              <button
                type="button"
                onClick={closeAuthModal}
                className="w-full py-2 px-4 rounded-lg border border-[var(--cb-border)] text-xs font-semibold hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors cursor-pointer"
              >
                Continue as Guest (No Sign-In Required)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
