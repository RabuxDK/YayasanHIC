import { eq, lt } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import type { AppDb } from '../db/client';
import { sessions, users } from '../db/schema';

export const SESSION_COOKIE_NAME = 'hic_rapot_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export interface SafeUser {
  id: string;
  username: string;
  fullName: string;
  role: 'admin' | 'guru';
  isActive: boolean;
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function toSafeUser(row: typeof users.$inferSelect): SafeUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    role: row.role,
    isActive: row.isActive,
  };
}

export function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookieHeader(token: string | null, secure: boolean): string {
  const flags = [
    `${SESSION_COOKIE_NAME}=${token ? encodeURIComponent(token) : ''}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    token ? `Max-Age=${SESSION_TTL_SECONDS}` : 'Max-Age=0',
  ];
  if (secure) flags.push('Secure');
  return flags.join('; ');
}

export function createSession(db: AppDb, userId: string): { token: string; expiresAt: string } {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
  const token = generateSessionToken();
  const tokenHash = hashToken(token);

  // Bersihkan sesi kedaluwarsa secara oportunistik.
  db.delete(sessions).where(lt(sessions.expiresAt, now.toISOString())).run();

  db.insert(sessions)
    .values({
      id: `ses-${randomBytes(10).toString('hex')}`,
      userId,
      tokenHash,
      expiresAt,
      createdAt: now.toISOString(),
    })
    .run();

  return { token, expiresAt };
}

export function deleteSessionByToken(db: AppDb, rawToken: string | null): void {
  if (!rawToken) return;
  db.delete(sessions).where(eq(sessions.tokenHash, hashToken(rawToken))).run();
}

export function resolveSessionUser(db: AppDb, cookieHeader: string | null): SafeUser | null {
  const rawToken = parseCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const nowIso = new Date().toISOString();

  const row = db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, tokenHash))
    .get();

  if (!row) return null;
  if (row.expiresAt <= nowIso || !row.user.isActive) {
    db.delete(sessions).where(eq(sessions.id, row.sessionId)).run();
    return null;
  }

  return toSafeUser(row.user);
}
