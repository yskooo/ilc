import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from './db';
import { UserProfile, UserRole } from '@ilc/shared';

const DEV_FALLBACK_SECRET = 'ilc_local_dev_only_secret_do_not_use_in_prod';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!secret || secret.length < 32 || secret === DEV_FALLBACK_SECRET || secret === 'ilc_secure_local_dev_secret_key_928198273') {
      throw new Error('Production security error: JWT_SECRET must be configured with at least 32 characters.');
    }
    return secret;
  }
  return secret || DEV_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;

  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  }

  // Legacy plaintext comparison allowed ONLY outside production (or when explicitly enabled for E2E local test server)
  if (process.env.NODE_ENV !== 'production' || process.env.ILC_ALLOW_DEV_SEED_PASSWORDS === 'true') {
    const a = Buffer.from(password);
    const b = Buffer.from(storedHash);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  return false;
}

export interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number;
  auth_version?:string;
}

function signPayload(base64Payload: string): string {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(base64Payload)
    .digest('base64url');
}

export function generateToken(user: UserProfile & {auth_version?:string}): string {
  const payload: TokenPayload = {
    userId: user.id,
    auth_version:user.auth_version,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60, // 30 days
  };
  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = signPayload(base64Payload);
  return `${base64Payload}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [base64Payload, signature] = parts;
    const expectedSig = signPayload(base64Payload);

    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const payload: TokenPayload = JSON.parse(Buffer.from(base64Payload, 'base64url').toString('utf-8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function isAdministrator(role?: UserRole | null): boolean {
  return role === 'admin' || role === 'super_admin';
}

export function isStaffOrAdmin(role?: UserRole | null): boolean {
  return role === 'staff' || role === 'editor' || role === 'admin' || role === 'super_admin';
}

export function getUserFromRequest(req: NextRequest): UserProfile | null {
  const authHeader = req.headers.get('authorization');
  let token = '';

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else {
    const cookie = req.cookies.get('ilc_auth_token');
    if (cookie) token = cookie.value;
  }

  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const user = db.findUserById(payload.userId);
  if (!user || user.account_status !== 'active' || user.auth_version !== payload.auth_version) return null;

  return user;
}

/**
 * Requires either Administrator or Content & Review Staff role.
 */
export function requireAdmin(req: NextRequest): { errorResponse?: NextResponse; user?: UserProfile } {
  const user = getUserFromRequest(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Staff authentication required' },
        { status: 401 }
      ),
    };
  }

  if (!isStaffOrAdmin(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: Insufficient privileges for editorial/staff operations' },
        { status: 403 }
      ),
    };
  }

  return { user };
}

/**
 * Requires full Administrator role (blocks Content & Review Staff from user management and sensitive config).
 */
export function requireAdministrator(req: NextRequest): { errorResponse?: NextResponse; user?: UserProfile } {
  const user = getUserFromRequest(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Administrator authentication required' },
        { status: 401 }
      ),
    };
  }

  if (!isAdministrator(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: Administrator role required for this operation' },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export function isMerchantOrAdmin(role: UserRole): boolean {
  return role === 'merchant' || isStaffOrAdmin(role);
}

export function requireMerchantOrAdmin(req: NextRequest): { errorResponse?: NextResponse; user?: UserProfile } {
  const user = getUserFromRequest(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Merchant or staff authentication required' },
        { status: 401 }
      ),
    };
  }

  if (!isMerchantOrAdmin(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: Approved merchant or staff role required' },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export function requireMember(req: NextRequest): { errorResponse?: NextResponse; user?: UserProfile } {
  const user = getUserFromRequest(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Member authentication required' },
        { status: 401 }
      ),
    };
  }
  return { user };
}
