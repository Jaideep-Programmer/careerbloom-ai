import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  type Auth,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const isConfigured =
  Boolean(firebaseConfig?.projectId) &&
  firebaseConfig.projectId !== 'remixed-project-id' &&
  firebaseConfig.firestoreDatabaseId !== 'remixed-firestore-database-id';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isConfigured) {
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  /* CRITICAL: Enterprise edition requires passing firestoreDatabaseId from firebase-applet-config.json */
  dbInstance = getFirestore(appInstance, firebaseConfig.firestoreDatabaseId);
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const isFirebaseConfigured = isConfigured;
export const firebaseAuthDomain = firebaseConfig?.authDomain || '';
export const firebaseProjectId = firebaseConfig?.projectId || '';

function isTruthyEnvFlag(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return fallback;
}

/**
 * Provider configuration truth flags:
 * - Google Sign-In is automatically configured by ProvisionFirebase.
 * - Email/Password uses Firebase Auth native credentials (enabled in Firebase Console).
 * - GitHub OAuth & LinkedIn OIDC are enabled in Firebase Console and default to active
 *   across dev and production builds unless explicitly disabled with VITE_ENABLE_*=false.
 */
export const AUTH_PROVIDER_STATUS = {
  google: isConfigured,
  emailPassword: isConfigured && !isTruthyEnvFlag(import.meta.env.VITE_DISABLE_EMAIL_AUTH, false),
  github: isConfigured && isTruthyEnvFlag(import.meta.env.VITE_ENABLE_GITHUB_AUTH, true),
  linkedinOidc: false,
} as const;

export const LINKEDIN_OIDC_METADATA = {
  providerId: 'oidc.linkedin',
  issuerUrl: 'https://www.linkedin.com/oauth',
  discoveryUrl: 'https://www.linkedin.com/oauth/.well-known/openid-configuration',
  scopes: ['openid', 'profile', 'email'] as const,
  callbackUrl: firebaseAuthDomain ? `https://${firebaseAuthDomain}/__/auth/handler` : '',
  tokenExchangeNote:
    'Firebase Auth / Google Cloud Identity Platform OIDC backchannel token exchange with LinkedIn token endpoint can encounter client_secret transmission or metadata compatibility mismatches after user authorization. For full production readiness where native OIDC backchannel fails, implement a custom backend OAuth code exchange endpoint trading code for LinkedIn id_token and minting a Firebase custom token via Admin SDK.',
} as const;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const githubProvider = new GithubAuthProvider();
githubProvider.addScope('read:user');
githubProvider.addScope('user:email');
githubProvider.setCustomParameters({ allow_signup: 'true' });

export const linkedinOidcProvider = new OAuthProvider('oidc.linkedin');
linkedinOidcProvider.addScope('openid');
linkedinOidcProvider.addScope('profile');
linkedinOidcProvider.addScope('email');

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested || !db) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: Firestore client appears offline.');
    }
  }
}

if (typeof window !== 'undefined' && import.meta.env.MODE !== 'test') {
  void testConnection();
}
