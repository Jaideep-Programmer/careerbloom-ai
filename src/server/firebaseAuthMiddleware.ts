import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  provider: string | null;
}

export type FirebaseTokenVerifier = (idToken: string) => Promise<VerifiedFirebaseUser>;

export interface AuthenticatedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser | null;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, '../../firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (
      !raw.projectId ||
      raw.projectId === 'remixed-project-id' ||
      raw.firestoreDatabaseId === 'remixed-firestore-database-id'
    ) {
      return null;
    }
    return raw.projectId;
  } catch {
    return null;
  }
}

let cachedAdminApp: App | null = null;

function getAdminApp(): App | null {
  if (cachedAdminApp) return cachedAdminApp;
  const projectId = loadFirebaseProjectId();
  if (!projectId) return null;
  cachedAdminApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  return cachedAdminApp;
}

export const defaultFirebaseTokenVerifier: FirebaseTokenVerifier = async (idToken: string) => {
  const adminApp = getAdminApp();
  if (!adminApp) {
    throw new Error('Firebase project is not configured on the server.');
  }
  const decoded = await getAuth(adminApp).verifyIdToken(idToken);
  return {
    uid: decoded.uid,
    email: typeof decoded.email === 'string' ? decoded.email : null,
    emailVerified: Boolean(decoded.email_verified),
    provider: decoded.firebase?.sign_in_provider ?? null,
  };
};

function extractBearerToken(req: Request): { present: boolean; token: string | null } {
  const authHeader = req.headers.authorization;
  if (!authHeader) return { present: false, token: null };
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return { present: true, token: null };
  }
  return { present: true, token: parts[1] };
}

export function createFirebaseAuthMiddlewares(
  verifier: FirebaseTokenVerifier = defaultFirebaseTokenVerifier
) {
  const requireFirebaseAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const { present, token } = extractBearerToken(req);
    if (!present || !token) {
      res.status(401).json({
        error: 'Authentication required. Provide a valid Authorization: Bearer <Firebase ID Token> header.',
      });
      return;
    }

    try {
      req.firebaseUser = await verifier(token);
      next();
    } catch {
      res.status(401).json({
        error: 'Invalid or expired Firebase ID token.',
      });
    }
  };

  /**
   * Allows guest judges without an Authorization header to access public AI flows,
   * while strictly validating any Authorization header if provided (rejecting forged tokens with 401).
   */
  const attachOptionalFirebaseAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const { present, token } = extractBearerToken(req);
    if (!present) {
      req.firebaseUser = null;
      next();
      return;
    }
    if (!token) {
      res.status(401).json({
        error: 'Malformed Authorization header. Expected Bearer <token>.',
      });
      return;
    }
    try {
      req.firebaseUser = await verifier(token);
      next();
    } catch {
      res.status(401).json({
        error: 'Invalid or expired Firebase ID token.',
      });
    }
  };

  return { requireFirebaseAuth, attachOptionalFirebaseAuth };
}
