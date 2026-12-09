import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AkhlakDb } from '../db/client';
import { sessions, users } from '../db/schema';
import type { AkhlakUser } from '../../../src/types/akhlak';

export const SESSION_COOKIE_NAME = 'hic_akhlak_session';
const SESSION_TTL_DAYS = 14;

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function toSafeUser(row: typeof users.$inferSelect): AkhlakUser {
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
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookieHeader(rawToken: string | null, secure: boolean): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${rawToken ? encodeURIComponent(rawToken) : ''}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) attrs.push('Secure');
  if (rawToken) {
    attrs.push(`Max-Age=${SESSION_TTL_DAYS * 24 * 60 * 60}`);
  } else {
    attrs.push('Max-Age=0');
  }
  return attrs.join('; ');
}

export function createSession(db: AkhlakDb, userId: string): { token: string; expiresAt: string } {
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.insert(sessions)
    .values({
      tokenHash,
      userId,
      expiresAt,
      createdAt: now.toISOString(),
    })
    .run();
  return { token, expiresAt };
}

export function deleteSessionByToken(db: AkhlakDb, rawToken: string | null): void {
  if (!rawToken) return;
  db.delete(sessions).where(eq(sessions.tokenHash, hashToken(rawToken))).run();
}

export function resolveSessionUser(db: AkhlakDb, cookieHeader: string | null): AkhlakUser | null {
  const rawToken = parseCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const session = db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash)).get();
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
    return null;
  }
  const user = db.select().from(users).where(eq(users.id, session.userId)).get();
  if (!user || !user.isActive) return null;
  return toSafeUser(user);
}
