import { Router } from 'express';
import { db } from '../db.ts';
import {
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
  type AuthUser,
  type OwnerId,
  type RoleCode,
} from '../auth.ts';
import { recordAudit } from '../audit.ts';

export const authRouter = Router();

authRouter.get('/bootstrap-status', (_req, res) => {
  const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM profiles`).get();
  const initialized = Number(countRow?.['cnt'] ?? 0) > 0;
  const settings = db
    .prepare(`SELECT business_name, currency_code, tax_rate_percent, tax_enabled, default_shot_ml FROM business_settings WHERE id = 1`)
    .get();
  res.json({
    initialized,
    businessName: settings ? String(settings['business_name']) : 'POS-GALAXY',
  });
});

authRouter.post('/login', (req, res) => {
  const body = req.body as { username?: string; password?: string };
  const identifier = body.username?.trim().toLowerCase();
  const password = body.password ?? '';

  if (!identifier || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, username, email, full_name, role_code, owner_scope, password_hash, is_active
       FROM profiles
       WHERE lower(username) = ? OR lower(coalesce(email, '')) = ?`
    )
    .get(identifier, identifier);

  if (!row) {
    recordAudit({
      usernameSnapshot: identifier,
      action: 'LOGIN_FAILED',
      entityType: 'auth',
      newValue: { reason: 'User not found' },
      ipAddress: req.ip ?? null,
    });
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  if (Number(row['is_active']) !== 1) {
    recordAudit({
      userId: Number(row['id']),
      usernameSnapshot: String(row['username']),
      roleSnapshot: String(row['role_code']),
      action: 'LOGIN_BLOCKED',
      entityType: 'auth',
      newValue: { reason: 'Account inactive' },
      ipAddress: req.ip ?? null,
    });
    res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    return;
  }

  const valid = verifyPassword(password, String(row['password_hash']));
  if (!valid) {
    recordAudit({
      userId: Number(row['id']),
      usernameSnapshot: String(row['username']),
      roleSnapshot: String(row['role_code']),
      action: 'LOGIN_FAILED',
      entityType: 'auth',
      newValue: { reason: 'Incorrect password' },
      ipAddress: req.ip ?? null,
    });
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const user: AuthUser = {
    id: Number(row['id']),
    username: String(row['username']),
    email: row['email'] ? String(row['email']) : null,
    fullName: String(row['full_name']),
    roleCode: String(row['role_code']) as RoleCode,
    ownerScope: row['owner_scope'] ? (String(row['owner_scope']) as OwnerId) : null,
  };

  const session = signSessionToken(user);
  recordAudit({
    userId: user.id,
    usernameSnapshot: user.username,
    roleSnapshot: user.roleCode,
    action: 'LOGIN_SUCCESS',
    entityType: 'auth',
    recordId: user.id,
    ipAddress: req.ip ?? null,
    deviceId: null,
  });

  res.json({
    token: session.token,
    expiresAt: session.expiresAt,
    user,
  });
});

authRouter.get('/me', requireAuth, (req: AuthRequest, res) => {
  const settings = db
    .prepare(
      `SELECT business_name, currency_code, tax_rate_percent, tax_enabled, receipt_footer, default_shot_ml,
              waiter_allow_multiple_open_issuances, waiter_max_outstanding_limit,
              waiter_allocation_policy, waiter_overdue_hours
       FROM business_settings WHERE id = 1`
    )
    .get();
  res.json({
    user: req.user,
    settings,
  });
});

authRouter.post('/change-password', requireAuth, (req: AuthRequest, res) => {
  const body = req.body as { currentPassword?: string; newPassword?: string };
  if (!body.currentPassword || !body.newPassword || body.newPassword.length < 6) {
    res.status(400).json({ error: 'Current password and a new password (min 6 chars) are required.' });
    return;
  }
  const row = db.prepare(`SELECT password_hash FROM profiles WHERE id = ?`).get(req.user!.id);
  if (!row || !verifyPassword(body.currentPassword, String(row['password_hash']))) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare(`UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hashPassword(body.newPassword),
    req.user!.id
  );
  recordAudit({
    userId: req.user!.id,
    usernameSnapshot: req.user!.username,
    roleSnapshot: req.user!.roleCode,
    action: 'PASSWORD_CHANGED',
    entityType: 'profiles',
    recordId: req.user!.id,
    ipAddress: req.ip ?? null,
    deviceId: req.deviceId ?? null,
  });

  res.json({ ok: true });
});

authRouter.post('/logout', requireAuth, (req: AuthRequest, res) => {
  recordAudit({
    userId: req.user!.id,
    usernameSnapshot: req.user!.username,
    roleSnapshot: req.user!.roleCode,
    action: 'LOGOUT',
    entityType: 'auth',
    recordId: req.user!.id,
    ipAddress: req.ip ?? null,
    deviceId: req.deviceId ?? null,
  });
  res.json({ ok: true });
});
