import { createHash, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import type { Prisma } from '@prisma/client';

export const sessionCookie = 'supportdesk_session';
export const sessionDuration = 8 * 60 * 60 * 1000;

export const accountSelect = {
  id: true, name: true, email: true, role: true, active: true, createdAt: true, demoExpiresAt: true,
} satisfies Prisma.UserSelect;

export type Account = Prisma.UserGetPayload<{ select: typeof accountSelect; }>;
export type AuthenticatedRequest = Request & { account: Account; };

export function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function newSession() {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    record: { tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + sessionDuration) },
  };
}

export function readSession(request: Request): string | undefined {
  const cookie = request.headers.cookie
    ?.split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(sessionCookie + '='));
  const token = cookie?.slice(sessionCookie.length + 1);
  return token && /^[\w-]{43}$/.test(token) ? token : undefined;
}
