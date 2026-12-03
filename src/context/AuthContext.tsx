import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GithubAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  OAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type AuthCredential,
  type AuthError,
  type User,
} from 'firebase/auth';
import {
  AUTH_PROVIDER_STATUS,
  auth,
  firebaseAuthDomain,
  githubProvider,
  googleProvider,
  isFirebaseConfigured,
  linkedinOidcProvider,
} from '../lib/firebase.ts';
import { registerAuthTokenProvider } from '../lib/authTokenBridge.ts';
import { isSafeExternalUrl } from '../shared/engine.ts';

export type AuthModalTab = 'signin' | 'signup' | 'reset' | 'account';
export type AuthFlowType = 'email' | 'google' | 'github' | 'linkedin' | 'reset' | 'general';

export interface AuthUserSummary {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerIds: string[];
}

export interface PendingAccountLink {
  providerId: 'google.com' | 'github.com' | 'oidc.linkedin';
  providerLabel: string;
  email: string | null;
  credential: AuthCredential;
}

export interface SignInOutcome {
  linkedProvider?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  userSummary: AuthUserSummary | null;
  authReady: boolean;
  isGuest: boolean;
  providerStatus: typeof AUTH_PROVIDER_STATUS;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  pendingLink: PendingAccountLink | null;
  clearPendingLink: () => void;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  setAuthModalTab: (tab: AuthModalTab) => void;
  signInWithGoogle: () => Promise<SignInOutcome>;
  signInWithEmail: (email: string, password: string) => Promise<SignInOutcome>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithGitHub: () => Promise<SignInOutcome>;
  signInWithLinkedIn: () => Promise<SignInOutcome>;
  sendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateAccountProfile: (patch: { displayName: string; photoURL?: string | null }) => Promise<void>;
  logout: () => Promise<void>;
  registerLogoutCleanup: (fn: () => void) => () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toSummary(user: User | null): AuthUserSummary | null {
  if (!user) return null;
  const fallbackProviderName = user.providerData.find((p) => p.displayName)?.displayName?.trim();
  const fallbackProviderPhoto = user.providerData.find((p) => p.photoURL)?.photoURL ?? null;
  const fallbackProviderEmail = user.providerData.find((p) => p.email)?.email ?? null;
  return {
    uid: user.uid,
    displayName:
      user.displayName?.trim() ||
      fallbackProviderName ||
      (user.email || fallbackProviderEmail)?.split('@')[0] ||
      'Student',
    email: user.email || fallbackProviderEmail,
    photoURL: user.photoURL || fallbackProviderPhoto,
    emailVerified: user.emailVerified,
    providerIds: user.providerData.map((p) => p.providerId),
  };
}

export function extractFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const rawCode = (err as { code?: unknown }).code;
    if (typeof rawCode === 'string') {
      return rawCode.trim();
    }
  }
  return '';
}

function getRawErrorMessageLower(err: unknown): string {
  if (err instanceof Error && typeof err.message === 'string') {
    return err.message.toLowerCase();
  }
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string') return msg.toLowerCase();
  }
  return '';
}

export function mapFirebaseAuthError(err: unknown, flow: AuthFlowType = 'general'): string {
  const code = extractFirebaseErrorCode(err);
  const rawLower = getRawErrorMessageLower(err);
  const callbackHint = firebaseAuthDomain
    ? `https://${firebaseAuthDomain}/__/auth/handler`
    : 'https://<authDomain>/__/auth/handler';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not yet enabled in Firebase Console (Authentication → Sign-in method).';
    case 'auth/configuration-not-found':
      return 'External OAuth/OIDC provider configuration was not found in Firebase Console (auth/configuration-not-found).';
    case 'auth/invalid-oauth-provider':
      return 'The configured OAuth/OIDC provider ID is invalid in Firebase Console (auth/invalid-oauth-provider).';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing authentication.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup was opened or cancelled. Please try again.';
    case 'auth/popup-blocked':
      return 'Browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/user-cancelled':
      return 'Sign-in was cancelled at the identity provider before permissions were granted.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists for this email using a different sign-in provider (Google, GitHub, LinkedIn, or Email/Password). Sign in with your original method to link your account securely.';
    case 'auth/credential-already-in-use':
      return 'This OAuth credential is already linked to another account (auth/credential-already-in-use).';
    case 'auth/provider-already-linked':
      return 'This sign-in provider is already linked to your account (auth/provider-already-linked).';
    case 'auth/requires-recent-login':
      return 'For security, please sign in again before linking or updating credentials.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for assistance.';
    case 'auth/network-request-failed':
      return 'Network error while contacting authentication servers. Please check your connection and retry.';
    case 'auth/missing-email':
      return 'This provider did not share an email address. Enable email permission on your provider account or sign in with another method.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage or third-party cookies are blocked. Enable cookies/storage and try again.';
    case 'auth/missing-or-invalid-nonce':
      return 'OAuth security check (nonce) failed (auth/missing-or-invalid-nonce). Please retry sign-in.';
    case 'auth/rejected-credential':
      return 'The identity provider rejected the authorization credential (auth/rejected-credential). Please retry.';
    case 'auth/internal-error':
      return 'Identity provider returned an internal configuration error (auth/internal-error). Verify your Firebase Console OAuth/OIDC settings.';
    case 'auth/invalid-credential': {
      if (flow === 'email') {
        return 'Incorrect email or password. Please verify your details or use Forgot Password.';
      }
      if (flow === 'linkedin') {
        if (
          rawLower.includes('issuer') ||
          rawLower.includes('openid-configuration') ||
          rawLower.includes('discovery')
        ) {
          return `LinkedIn OpenID Connect failed (auth/invalid-credential): Firebase rejected the OIDC issuer or discovery document for oidc.linkedin. Verify Issuer URL is https://www.linkedin.com/oauth and Grant Type is Code flow.`;
        }
        return `LinkedIn OpenID Connect token exchange failed (auth/invalid-credential). Note: Firebase Auth / Google Cloud Identity Platform OIDC backchannel token exchange with LinkedIn's token endpoint can experience client_secret transmission or metadata compatibility issues after user authorization. To support this robustly in production, implement a backend OAuth code exchange route that trades the auth code for a LinkedIn id_token and mints a Firebase custom token via Admin SDK.`;
      }
      if (flow === 'github') {
        return `GitHub OAuth authentication failed (auth/invalid-credential). Verify the GitHub Client ID, Client Secret, and callback URL (${callbackHint}) in Firebase Console and GitHub OAuth settings.`;
      }
      if (flow === 'google') {
        return 'Google Sign-In credential could not be verified (auth/invalid-credential). Please retry or check Authorized domains in Firebase Console.';
      }
      if (
        rawLower.includes('idp') ||
        rawLower.includes('oidc') ||
        rawLower.includes('linkedin') ||
        rawLower.includes('oauth') ||
        rawLower.includes('access token')
      ) {
        return `OAuth/OIDC credential was rejected by the identity provider (auth/invalid-credential). Verify provider configuration and callback URL (${callbackHint}).`;
      }
      return 'Sign-in credentials could not be verified (auth/invalid-credential). Verify your email/password or OAuth provider configuration.';
    }
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please verify your details or use Forgot Password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters with letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain must be added to Firebase Console → Authentication → Settings → Authorized domains.';
    default:
      return code
        ? `Authentication request failed (${code}). Please retry or verify your provider configuration.`
        : 'Authentication request failed. Please try again.';
  }
}

function extractPendingCredential(
  err: unknown,
  flow: 'google' | 'github' | 'linkedin'
): AuthCredential | null {
  try {
    const firebaseErr = err as AuthError;
    if (flow === 'google') {
      return GoogleAuthProvider.credentialFromError(firebaseErr);
    }
    if (flow === 'github') {
      return GithubAuthProvider.credentialFromError(firebaseErr);
    }
    return OAuthProvider.credentialFromError(firebaseErr);
  } catch {
    return null;
  }
}

function extractConflictEmail(err: unknown): string | null {
  if (!err || typeof err !== 'object' || !('customData' in err)) return null;
  const customData = (err as { customData?: { email?: unknown } }).customData;
  if (typeof customData?.email === 'string') {
    const trimmed = customData.email.trim();
    if (trimmed.includes('@') && trimmed.length <= 254) {
      return trimmed;
    }
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userSummary, setUserSummary] = useState<AuthUserSummary | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !isFirebaseConfigured || !auth);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('signin');
  const [pendingLink, setPendingLink] = useState<PendingAccountLink | null>(null);
  const [cleanupFns] = useState<Set<() => void>>(() => new Set());

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      registerAuthTokenProvider(null);
      return;
    }

    registerAuthTokenProvider(async () => {
      if (!auth?.currentUser) return null;
      return auth.currentUser.getIdToken();
    });

    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      setUserSummary(toSummary(nextUser));
      setAuthReady(true);
    });

    return () => {
      unsub();
      registerAuthTokenProvider(null);
    };
  }, []);

  const clearPendingLink = useCallback(() => {
    setPendingLink(null);
  }, []);

  const openAuthModal = useCallback((tab: AuthModalTab = 'signin') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const completePendingLinkIfPresent = useCallback(
    async (signedInUser: User): Promise<string | undefined> => {
      if (!pendingLink) return undefined;
      const target = pendingLink;
      try {
        await linkWithCredential(signedInUser, target.credential);
        await signedInUser.reload();
        const refreshed = auth?.currentUser ?? signedInUser;
        setFirebaseUser(refreshed);
        setUserSummary(toSummary(refreshed));
        setPendingLink(null);
        return target.providerLabel;
      } catch (linkErr) {
        const linkCode = extractFirebaseErrorCode(linkErr);
        if (
          linkCode === 'auth/provider-already-linked' ||
          linkCode === 'auth/credential-already-in-use'
        ) {
          setPendingLink(null);
        }
        throw new Error(mapFirebaseAuthError(linkErr, 'general'));
      }
    },
    [pendingLink]
  );

  const handleOAuthPopupConflict = useCallback(
    (
      err: unknown,
      flow: 'google' | 'github' | 'linkedin',
      providerId: PendingAccountLink['providerId'],
      providerLabel: string
    ): never => {
      const code = extractFirebaseErrorCode(err);
      if (code === 'auth/account-exists-with-different-credential') {
        const credential = extractPendingCredential(err, flow);
        const email = extractConflictEmail(err);
        if (credential) {
          setPendingLink({
            providerId,
            providerLabel,
            email,
            credential,
          });
          const emailNote = email ? ` (${email})` : '';
          throw new Error(
            `An account already exists${emailNote} with another sign-in method. Sign in with your existing method below to verify ownership and securely link ${providerLabel}.`
          );
        }
      }
      throw new Error(mapFirebaseAuthError(err, flow));
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<SignInOutcome> => {
    if (!auth || !AUTH_PROVIDER_STATUS.google) {
      throw new Error('Firebase Google Sign-In is not configured.');
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(cred.user);
      setUserSummary(toSummary(cred.user));
      const linkedProvider = await completePendingLinkIfPresent(cred.user);
      setAuthModalOpen(false);
      return { linkedProvider };
    } catch (err) {
      if (extractFirebaseErrorCode(err)) {
        return handleOAuthPopupConflict(err, 'google', 'google.com', 'Google');
      }
      throw err instanceof Error ? err : new Error(mapFirebaseAuthError(err, 'google'));
    }
  }, [completePendingLinkIfPresent, handleOAuthPopupConflict]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<SignInOutcome> => {
      if (!auth || !AUTH_PROVIDER_STATUS.emailPassword) {
        throw new Error('Email/Password sign-in is not configured.');
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setFirebaseUser(cred.user);
        setUserSummary(toSummary(cred.user));
        const linkedProvider = await completePendingLinkIfPresent(cred.user);
        setAuthModalOpen(false);
        return { linkedProvider };
      } catch (err) {
        if (extractFirebaseErrorCode(err)) {
          throw new Error(mapFirebaseAuthError(err, 'email'));
        }
        throw err instanceof Error ? err : new Error(mapFirebaseAuthError(err, 'email'));
      }
    },
    [completePendingLinkIfPresent]
  );

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    if (!auth || !AUTH_PROVIDER_STATUS.emailPassword) {
      throw new Error('Email/Password registration is not configured.');
    }
    const trimmedName = name.trim().slice(0, 80);
    if (trimmedName.length < 2) {
      throw new Error('Please enter your full name (at least 2 characters).');
    }
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: trimmedName });
      await sendEmailVerification(cred.user);
      setFirebaseUser(cred.user);
      setUserSummary({
        ...toSummary(cred.user)!,
        displayName: trimmedName,
      });
      setPendingLink(null);
      setAuthModalOpen(false);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, 'email'));
    }
  }, []);

  const signInWithGitHub = useCallback(async (): Promise<SignInOutcome> => {
    if (!auth || !AUTH_PROVIDER_STATUS.github) {
      throw new Error(
        'GitHub OAuth is disabled until Client ID & Client Secret are configured in Firebase Console and VITE_ENABLE_GITHUB_AUTH=true is set.'
      );
    }
    try {
      const cred = await signInWithPopup(auth, githubProvider);
      setFirebaseUser(cred.user);
      setUserSummary(toSummary(cred.user));
      const linkedProvider = await completePendingLinkIfPresent(cred.user);
      setAuthModalOpen(false);
      return { linkedProvider };
    } catch (err) {
      if (extractFirebaseErrorCode(err)) {
        return handleOAuthPopupConflict(err, 'github', 'github.com', 'GitHub');
      }
      throw err instanceof Error ? err : new Error(mapFirebaseAuthError(err, 'github'));
    }
  }, [completePendingLinkIfPresent, handleOAuthPopupConflict]);

  const signInWithLinkedIn = useCallback(async (): Promise<SignInOutcome> => {
    if (!auth || !AUTH_PROVIDER_STATUS.linkedinOidc) {
      throw new Error(
        'LinkedIn OpenID Connect is disabled until oidc.linkedin is configured in Firebase Console and VITE_ENABLE_LINKEDIN_OIDC=true is set.'
      );
    }
    try {
      const cred = await signInWithPopup(auth, linkedinOidcProvider);
      setFirebaseUser(cred.user);
      setUserSummary(toSummary(cred.user));
      const linkedProvider = await completePendingLinkIfPresent(cred.user);
      setAuthModalOpen(false);
      return { linkedProvider };
    } catch (err) {
      if (extractFirebaseErrorCode(err)) {
        return handleOAuthPopupConflict(err, 'linkedin', 'oidc.linkedin', 'LinkedIn');
      }
      throw err instanceof Error ? err : new Error(mapFirebaseAuthError(err, 'linkedin'));
    }
  }, [completePendingLinkIfPresent, handleOAuthPopupConflict]);

  const sendVerificationEmail = useCallback(async () => {
    if (!auth?.currentUser) throw new Error('You must be signed in first.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, 'general'));
    }
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth?.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setFirebaseUser(refreshed);
    setUserSummary(toSummary(refreshed));
    return refreshed.emailVerified;
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!auth) throw new Error('Firebase Auth is not initialized.');
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, 'reset'));
    }
  }, []);

  const updateAccountProfile = useCallback(
    async (patch: { displayName: string; photoURL?: string | null }) => {
      if (!auth?.currentUser) throw new Error('Sign in required to update account settings.');
      const cleanName = patch.displayName.trim().slice(0, 80);
      if (cleanName.length < 2) {
        throw new Error('Display name must be at least 2 characters.');
      }
      const rawUrl = patch.photoURL?.trim() || '';
      if (rawUrl && !isSafeExternalUrl(rawUrl)) {
        throw new Error('Profile photo URL must be a valid https:// URL.');
      }
      await updateProfile(auth.currentUser, {
        displayName: cleanName,
        photoURL: rawUrl || null,
      });
      await auth.currentUser.reload();
      setFirebaseUser(auth.currentUser);
      setUserSummary(toSummary(auth.currentUser));
    },
    []
  );

  const registerLogoutCleanup = useCallback(
    (fn: () => void) => {
      cleanupFns.add(fn);
      return () => {
        cleanupFns.delete(fn);
      };
    },
    [cleanupFns]
  );

  const logout = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
    setPendingLink(null);
    setFirebaseUser(null);
    setUserSummary(null);
    setAuthModalOpen(false);
    for (const fn of cleanupFns) {
      fn();
    }
  }, [cleanupFns]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userSummary,
        authReady,
        isGuest: !firebaseUser,
        providerStatus: AUTH_PROVIDER_STATUS,
        authModalOpen,
        authModalTab,
        pendingLink,
        clearPendingLink,
        openAuthModal,
        closeAuthModal,
        setAuthModalTab,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        signInWithGitHub,
        signInWithLinkedIn,
        sendVerificationEmail,
        refreshVerificationStatus,
        sendPasswordReset,
        updateAccountProfile,
        logout,
        registerLogoutCleanup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
