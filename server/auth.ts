import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

export type RoleCode = 'ADMIN_1' | 'ADMIN_2' | 'CASHIER';
export type OwnerId = 'ADMIN_1' | 'ADMIN_2';

export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  fullName: string;
  roleCode: RoleCode;
  ownerScope: OwnerId | null;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  deviceId?: number | null;
}

const SESSION_SECRET =
  process.env['SESSION_SECRET'] && process.env['SESSION_SECRET'].length >= 32
    ? process.env['SESSION_SECRET']
    : (() => {
        if (process.env['NODE_ENV'] === 'production') {
          console.warn(
            '[POS-GALAXY] SESSION_SECRET is not set or shorter than 32 chars; using an ephemeral random secret.'
          );
        }
        return crypto.randomBytes(32).toString('hex');
      })();
const SESSION_TTL_MS = 1000 * 60 * 60 * 3; // 3 hours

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
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashDeviceToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signSessionToken(user: AuthUser): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      role: user.roleCode,
      exp: expiresAt,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifySessionToken(token: string): { uid: number; role: RoleCode; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid: number;
      role: RoleCode;
      exp: number;
    };
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthUserById(userId: number): AuthUser | null {
  const row = db
    .prepare(
      `SELECT id, username, email, full_name, role_code, owner_scope, is_active
       FROM profiles WHERE id = ?`
    )
    .get(userId);
  if (!row || Number(row['is_active']) !== 1) return null;
  return {
    id: Number(row['id']),
    username: String(row['username']),
    email: row['email'] ? String(row['email']) : null,
    fullName: String(row['full_name']),
    roleCode: String(row['role_code']) as RoleCode,
    ownerScope: row['owner_scope'] ? (String(row['owner_scope']) as OwnerId) : null,
  };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const decoded = verifySessionToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    return;
  }
  const user = getAuthUserById(decoded.uid);
  if (!user) {
    res.status(401).json({ error: 'Account is disabled or not found.' });
    return;
  }
  req.user = user;

  const deviceHeader = req.headers['x-device-token'];
  if (typeof deviceHeader === 'string' && deviceHeader.trim().length > 0) {
    const tokenHash = hashDeviceToken(deviceHeader.trim());
    const devRow = db
      .prepare(`SELECT id, status FROM device_authorisations WHERE device_token_hash = ?`)
      .get(tokenHash);
    if (devRow && String(devRow['status']) === 'APPROVED') {
      req.deviceId = Number(devRow['id']);
      db.prepare(`UPDATE device_authorisations SET last_seen_at = datetime('now') WHERE id = ?`).run(
        req.deviceId
      );
    } else if (devRow && String(devRow['status']) === 'REVOKED' && user.roleCode === 'CASHIER') {
      res.status(403).json({ error: 'This device has been revoked by an administrator.' });
      return;
    } else {
      req.deviceId = null;
    }
  } else {
    req.deviceId = null;
  }

  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.roleCode !== 'ADMIN_1' && req.user.roleCode !== 'ADMIN_2') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

export function requireApprovedCashierDevice(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.roleCode === 'ADMIN_1' || req.user.roleCode === 'ADMIN_2') {
    next();
    return;
  }
  const deviceHeader = req.headers['x-device-token'];
  if (typeof deviceHeader !== 'string' || !deviceHeader.trim()) {
    res.status(403).json({ error: 'Device authorisation required for cashier terminal operations.' });
    return;
  }
  const tokenHash = hashDeviceToken(deviceHeader.trim());
  const devRow = db
    .prepare(`SELECT id, status FROM device_authorisations WHERE device_token_hash = ?`)
    .get(tokenHash);
  if (!devRow || String(devRow['status']) !== 'APPROVED') {
    res.status(403).json({ error: 'This terminal must be approved by an administrator before processing sales.' });
    return;
  }
  req.deviceId = Number(devRow['id']);
  next();
}
