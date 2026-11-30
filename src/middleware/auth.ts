import { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { parseCookieHeader, verifySessionToken } from '../lib/auth-utils.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  authProvider: string;
}

export interface AuthRequest extends Request {
  dbUser?: DbUser;
  authMethod?: 'bearer' | 'cookie';
}

const OWNER_ADMIN_EMAILS = new Set(
  [
    'ysokchanpanha@gmail.com',
    ...(process.env.ADMIN_EMAIL ? [process.env.ADMIN_EMAIL.toLowerCase().trim()] : []),
  ].filter(Boolean)
);

export function isOwnerAdminEmail(email: string): boolean {
  return OWNER_ADMIN_EMAILS.has(email.toLowerCase().trim());
}

export async function upsertGoogleUser(
  uid: string,
  email: string,
  fullName: string
): Promise<DbUser> {
  const normalizedEmail = email.toLowerCase().trim();
  const initialRole = isOwnerAdminEmail(normalizedEmail) ? 'admin' : 'customer';

  const existingByEmail = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingByEmail.length > 0) {
    const existing = existingByEmail[0];
    const nextRole =
      isOwnerAdminEmail(normalizedEmail) || existing.role === 'admin' ? 'admin' : existing.role;
    const [updated] = await db
      .update(users)
      .set({
        uid,
        fullName: existing.fullName || fullName,
        role: nextRole,
        authProvider: 'google',
      })
      .where(eq(users.id, existing.id))
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        role: users.role,
        authProvider: users.authProvider,
      });
    return updated;
  }

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: fullName || normalizedEmail.split('@')[0],
      role: initialRole,
      authProvider: 'google',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        fullName: fullName || normalizedEmail.split('@')[0],
      },
    })
    .returning({
      id: users.id,
      uid: users.uid,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      role: users.role,
      authProvider: users.authProvider,
    });

  return created;
}

export async function resolveAuthUser(req: AuthRequest): Promise<void> {
  if (req.dbUser) return;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      // 1) Try custom HMAC session token
      const session = verifySessionToken(token);
      if (session) {
        const [found] = await db
          .select({
            id: users.id,
            uid: users.uid,
            email: users.email,
            fullName: users.fullName,
            phone: users.phone,
            role: users.role,
            authProvider: users.authProvider,
          })
          .from(users)
          .where(eq(users.id, session.userId))
          .limit(1);
        if (found) {
          req.dbUser = found;
          req.authMethod = 'bearer';
          return;
        }
      }

      // 2) Try Firebase ID Token
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        if (decoded.email) {
          req.dbUser = await upsertGoogleUser(
            decoded.uid,
            decoded.email,
            decoded.name || decoded.email.split('@')[0]
          );
          req.authMethod = 'bearer';
          return;
        }
      } catch {
        // Invalid token; leave unauthenticated
      }
    }
  }

  // 3) Check HttpOnly session cookie (only on safe methods or origin-verified mutations)
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies['nomzy_session'];
  if (cookieToken) {
    const session = verifySessionToken(cookieToken);
    if (session) {
      const [found] = await db
        .select({
          id: users.id,
          uid: users.uid,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          role: users.role,
          authProvider: users.authProvider,
        })
        .from(users)
        .where(eq(users.id, session.userId))
        .limit(1);
      if (found) {
        req.dbUser = found;
        req.authMethod = 'cookie';
      }
    }
  }
}

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    await resolveAuthUser(req);
  } catch (err) {
    console.error('Optional auth resolution error:', err);
  }
  next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await resolveAuthUser(req);
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Please sign in to access this resource.' });
    }

    // CSRF guard when authenticating via cookie on mutating requests
    if (
      req.authMethod === 'cookie' &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
    ) {
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const requestedWith = req.headers['x-requested-with'];
      const originHost = origin ? new URL(origin).host : null;
      if (!requestedWith && (!originHost || originHost !== host)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
    }

    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(401).json({ error: 'Authentication verification failed.' });
  }
};

export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    next();
  });
};
