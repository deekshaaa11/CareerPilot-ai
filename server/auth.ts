import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db, safeJsonParse, type UserRow } from './db.ts';

const ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : ephemeralFallbackSecret;
}

export interface JwtClaims {
  sub: number;
  email: string;
}

export interface SafeUser {
  id: number;
  fullName: string;
  email: string;
  headline: string;
  targetRole: string;
  experienceYears: number;
  skills: string[];
  education: string;
  bio: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signToken(user: { id: number; email: string }): string {
  return jwt.sign(
    { sub: user.id, email: user.email },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

export function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    headline: row.headline,
    targetRole: row.target_role,
    experienceYears: row.experience_years,
    skills: safeJsonParse<string[]>(row.skills_json, []),
    education: row.education,
    bio: row.bio,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as unknown as JwtClaims;
    const userId = Number(decoded.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as UserRow | undefined;

    if (!row) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }

    req.user = toSafeUser(row);
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}
