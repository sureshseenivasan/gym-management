import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { db, type AdminRecord } from '../db.ts';
import {
  hashPassword,
  verifyPassword,
  signAdminToken,
  sanitizeString,
  isPlainSafeString,
} from '../utils/security.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { sendAdminOtpEmail } from '../services/messaging.ts';

const router = Router();

interface OtpEntry {
  salt: string;
  hashHex: string;
  expiresAt: number;
  requestedAt: number;
  attempts: number;
}

const adminOtpStore = new Map<string, OtpEntry>();

function hashOtp(otp: string, salt: string): string {
  return crypto.createHmac('sha256', salt).update(otp).digest('hex');
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function timingSafeMatch(input: string, secret: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

async function ensureEnvAdminSeeded(): Promise<AdminRecord | null> {
  const existing = await db.findFirstAdmin();
  if (existing) return existing;

  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!envPassword) return null;

  const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@fandf.club').toLowerCase();
  const envUser = (process.env.ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
  const envName = process.env.ADMIN_FULL_NAME?.trim() || 'Head Administrator';
  const envRecovery = process.env.ADMIN_RECOVERY_KEY?.trim() || '';

  return db.createAdmin({
    username: envUser,
    email: envEmail,
    fullName: envName,
    gymName: 'F and F',
    gymAddress: '420 Foundry Row, Metro District',
    gymPhone: '+1 (555) 294-8810',
    currencySymbol: '₹',
    passwordHash: await hashPassword(envPassword),
    recoveryKeyHash: envRecovery.length >= 6 ? await hashPassword(envRecovery) : '',
    avatarUrl: '/src/assets/images/gym_admin_avatar_1796550277676.jpg',
    role: 'admin',
    lastLoginAt: new Date().toISOString(),
  });
}

function sanitizeAdminResponse(admin: {
  _id: string;
  username: string;
  email: string;
  fullName: string;
  gymName: string;
  gymAddress: string;
  gymPhone: string;
  currencySymbol: string;
  avatarUrl?: string;
  role: 'admin';
  lastLoginAt?: string;
  recoveryKeyHash?: string;
}) {
  return {
    _id: admin._id,
    username: admin.username,
    email: admin.email,
    fullName: admin.fullName,
    gymName: admin.gymName,
    gymAddress: admin.gymAddress,
    gymPhone: admin.gymPhone,
    currencySymbol: admin.currencySymbol || '₹',
    avatarUrl: admin.avatarUrl || '/src/assets/images/gym_admin_avatar_1796550277676.jpg',
    role: admin.role,
    lastLoginAt: admin.lastLoginAt,
    hasRecoveryKey: Boolean(admin.recoveryKeyHash || process.env.ADMIN_RECOVERY_KEY?.trim()),
  };
}

function sanitizeDbWarning(err: string | null): string | null {
  if (!err) return null;
  const lower = err.toLowerCase();
  if (lower.includes('whitelist') || lower.includes('ip') || lower.includes('server selection')) {
    return 'MongoDB Atlas blocked the server IP. Allow 0.0.0.0/0 in Atlas Network Access so credential changes persist across restarts.';
  }
  if (lower.includes('auth') || lower.includes('password') || lower.includes('bad auth')) {
    return 'MongoDB Atlas rejected the database username or password in MONGODB_URI. Check Atlas → Security → Database Access (use your Database User password, not your Atlas website login), remove any angle brackets (<password>), update MONGODB_URI in Secrets, and click Reconnect MongoDB.';
  }
  return 'Could not connect to MongoDB. Using temporary container storage until MongoDB is reachable.';
}

router.get('/status', async (_req: Request, res: Response) => {
  try {
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const firstAdmin = await ensureEnvAdminSeeded();
    const adminCount = firstAdmin ? 1 : await db.countAdmins();
    res.json({
      needsSetup: !envPassword && adminCount === 0,
      envConfigured: Boolean(envPassword),
      dbMode: db.isMongoMode() ? 'mongodb' : 'local-store',
      mongoConfigured: db.isMongoConfigured(),
      dbWarning: db.isMongoMode() ? null : sanitizeDbWarning(db.getMongoError()),
      gymName: firstAdmin?.gymName || 'F and F',
    });
  } catch {
    res.status(500).json({ error: 'Failed to check authentication status' });
  }
});

router.post('/setup', async (req: Request, res: Response) => {
  try {
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const existingCount = await db.countAdmins();
    if (envPassword || existingCount > 0) {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }

    const { username, email, fullName, gymName, password, recoveryKey } = req.body ?? {};
    if (![username, email, fullName, password].every(isPlainSafeString)) {
      res.status(400).json({ error: 'Invalid input types.' });
      return;
    }

    const cleanUsername = sanitizeString(username, 50).toLowerCase();
    const cleanEmail = sanitizeString(email, 120).toLowerCase();
    const cleanFullName = sanitizeString(fullName, 100);
    const cleanGymName = sanitizeString(gymName, 100) || 'F and F';

    if (cleanUsername.length < 3 || /\s/.test(cleanUsername) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Provide a valid username (min 3 chars, no spaces) and email address.' });
      return;
    }
    if (cleanFullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const cleanRecovery = isPlainSafeString(recoveryKey) ? sanitizeString(recoveryKey, 100) : '';
    const recoveryKeyHash = cleanRecovery.length >= 6 ? await hashPassword(cleanRecovery) : '';

    const admin = await db.createAdmin({
      username: cleanUsername,
      email: cleanEmail,
      fullName: cleanFullName,
      gymName: cleanGymName,
      gymAddress: '420 Foundry Row, Metro District',
      gymPhone: '+1 (555) 294-8810',
      currencySymbol: '₹',
      passwordHash,
      recoveryKeyHash,
      avatarUrl: '/src/assets/images/gym_admin_avatar_1796550277676.jpg',
      role: 'admin',
      lastLoginAt: new Date().toISOString(),
    });

    const token = signAdminToken({
      sub: admin._id,
      username: admin.username,
      email: admin.email,
      role: 'admin',
    });

    res.status(201).json({
      token,
      admin: sanitizeAdminResponse(admin),
    });
  } catch {
    res.status(500).json({ error: 'Failed to complete administrator setup' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { identifier, password } = req.body ?? {};
    if (!isPlainSafeString(identifier) || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Username/email and password are required.' });
      return;
    }

    await ensureEnvAdminSeeded();

    const cleanIdentifier = sanitizeString(identifier, 120).toLowerCase();
    const admin = await db.findAdminByIdentifier(cleanIdentifier);
    if (!admin) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const valid = await verifyPassword(password, admin.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const updated = (await db.updateAdmin(admin._id, { lastLoginAt: new Date().toISOString() })) || admin;

    const token = signAdminToken({
      sub: updated._id,
      username: updated.username,
      email: updated.email,
      role: 'admin',
    });

    res.json({ token, admin: sanitizeAdminResponse(updated) });
  } catch {
    res.status(500).json({ error: 'Authentication failed' });
  }
});

router.post('/forgot-password/request-otp', async (req: Request, res: Response) => {
  try {
    await ensureEnvAdminSeeded();

    const { identifier } = req.body ?? {};
    if (!isPlainSafeString(identifier) || !identifier.trim()) {
      res.status(400).json({ error: 'Administrator username or email is required.' });
      return;
    }

    const admin = await db.findAdminByIdentifier(sanitizeString(identifier, 120));
    if (!admin) {
      res.status(404).json({ error: 'No administrator account matched that username or email.' });
      return;
    }

    const now = Date.now();
    const existing = adminOtpStore.get(admin._id);
    if (existing && now - existing.requestedAt < 30_000) {
      const waitSec = Math.ceil((30_000 - (now - existing.requestedAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
      return;
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    adminOtpStore.set(admin._id, {
      salt,
      hashHex: hashOtp(otp, salt),
      expiresAt: now + 10 * 60 * 1000,
      requestedAt: now,
      attempts: 0,
    });

    const outcome = await sendAdminOtpEmail({
      adminEmail: admin.email,
      adminName: admin.fullName,
      gymName: admin.gymName,
      otp,
    });

    const maskedEmail = maskEmailAddress(admin.email);
    res.json({
      message:
        outcome.status === 'sent'
          ? `A 6-digit OTP has been sent to ${maskedEmail}.`
          : `A 6-digit OTP verification request has been generated for ${maskedEmail}.`,
      maskedEmail,
      deliveryMode: outcome.status,
    });
  } catch {
    res.status(500).json({ error: 'Failed to generate password reset OTP.' });
  }
});

router.post('/forgot-password/reset-with-otp', async (req: Request, res: Response) => {
  try {
    await ensureEnvAdminSeeded();

    const { identifier, otp, newPassword } = req.body ?? {};
    if (!isPlainSafeString(identifier) || typeof otp !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Identifier, 6-digit OTP, and new password are required.' });
      return;
    }

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ error: 'OTP must be a valid 6-digit numeric code.' });
      return;
    }

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const admin = await db.findAdminByIdentifier(sanitizeString(identifier, 120));
    if (!admin) {
      res.status(404).json({ error: 'No administrator account matched that username or email.' });
      return;
    }

    const entry = adminOtpStore.get(admin._id);
    if (!entry) {
      res.status(400).json({ error: 'No active OTP found. Please request a new OTP code.' });
      return;
    }

    if (Date.now() > entry.expiresAt) {
      adminOtpStore.delete(admin._id);
      res.status(400).json({ error: 'OTP has expired. Please request a new verification code.' });
      return;
    }

    const candidateHex = hashOtp(cleanOtp, entry.salt);
    const matches = crypto.timingSafeEqual(
      Buffer.from(candidateHex, 'hex'),
      Buffer.from(entry.hashHex, 'hex')
    );

    if (!matches) {
      entry.attempts += 1;
      if (entry.attempts >= 5) {
        adminOtpStore.delete(admin._id);
        res.status(401).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
        return;
      }
      res.status(401).json({ error: `Invalid OTP code (${5 - entry.attempts} attempts remaining).` });
      return;
    }

    adminOtpStore.delete(admin._id);
    const newHash = await hashPassword(newPassword);
    await db.updateAdmin(admin._id, { passwordHash: newHash });

    res.json({ message: 'OTP verified. Administrator password updated successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to verify OTP and update password.' });
  }
});

router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    await ensureEnvAdminSeeded();

    const { identifier, recoveryKey, newPassword } = req.body ?? {};
    if (!isPlainSafeString(identifier) || typeof recoveryKey !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Identifier, recovery key, and new password are required.' });
      return;
    }

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const admin = await db.findAdminByIdentifier(sanitizeString(identifier, 120));
    if (!admin) {
      res.status(404).json({ error: 'No administrator account matched that username or email.' });
      return;
    }

    const envRecovery = process.env.ADMIN_RECOVERY_KEY?.trim();
    let authorized = false;

    if (admin.recoveryKeyHash) {
      authorized = await verifyPassword(recoveryKey, admin.recoveryKeyHash);
    }
    if (!authorized && envRecovery && timingSafeMatch(recoveryKey, envRecovery)) {
      authorized = true;
    }

    if (!authorized) {
      res.status(401).json({
        error: admin.recoveryKeyHash || envRecovery
          ? 'Invalid recovery passphrase.'
          : 'No recovery passphrase is configured for this account.',
      });
      return;
    }

    const newHash = await hashPassword(newPassword);
    await db.updateAdmin(admin._id, { passwordHash: newHash });

    res.json({ message: 'Administrator password updated successfully. You may now log in.' });
  } catch {
    res.status(500).json({ error: 'Password recovery failed' });
  }
});

router.get('/me', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const admin = await db.findAdminById(req.admin!.sub);
    if (!admin) {
      res.status(404).json({ error: 'Administrator record not found' });
      return;
    }
    res.json({ admin: sanitizeAdminResponse(admin) });
  } catch {
    res.status(500).json({ error: 'Failed to load administrator profile' });
  }
});

router.put('/profile', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { fullName, gymName, gymAddress, gymPhone, currencySymbol, email, username } = req.body ?? {};
    const patch: Record<string, string> = {};

    if (fullName !== undefined) {
      if (!isPlainSafeString(fullName) || sanitizeString(fullName, 100).length < 2) {
        res.status(400).json({ error: 'Administrator full name must be at least 2 characters.' });
        return;
      }
      patch.fullName = sanitizeString(fullName, 100);
    }

    if (username !== undefined) {
      if (!isPlainSafeString(username)) {
        res.status(400).json({ error: 'Invalid characters in administrator username.' });
        return;
      }
      const cleanUsername = sanitizeString(username, 50).toLowerCase();
      if (cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
        res.status(400).json({ error: 'Administrator username must be at least 3 characters with no spaces.' });
        return;
      }
      patch.username = cleanUsername;
    }

    if (email !== undefined) {
      if (!isPlainSafeString(email)) {
        res.status(400).json({ error: 'Invalid characters in administrator email.' });
        return;
      }
      const cleanEmail = sanitizeString(email, 120).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please provide a valid administrator email address.' });
        return;
      }
      patch.email = cleanEmail;
    }

    if (gymName !== undefined) {
      if (!isPlainSafeString(gymName) || sanitizeString(gymName, 100).length < 2) {
        res.status(400).json({ error: 'Club / Gym name must be at least 2 characters.' });
        return;
      }
      patch.gymName = sanitizeString(gymName, 100);
    }

    if (gymAddress !== undefined) {
      if (!isPlainSafeString(gymAddress)) {
        res.status(400).json({ error: 'Invalid club address format.' });
        return;
      }
      patch.gymAddress = sanitizeString(gymAddress, 200);
    }

    if (gymPhone !== undefined) {
      if (!isPlainSafeString(gymPhone)) {
        res.status(400).json({ error: 'Invalid club phone format.' });
        return;
      }
      patch.gymPhone = sanitizeString(gymPhone, 40);
    }

    if (currencySymbol !== undefined) {
      patch.currencySymbol = '₹';
    }

    if (Object.keys(patch).length === 0) {
      res.status(400).json({ error: 'No profile fields provided to update.' });
      return;
    }

    const updated = await db.updateAdmin(req.admin!.sub, patch);
    if (!updated) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }

    const token = signAdminToken({
      sub: updated._id,
      username: updated.username,
      email: updated.email,
      role: 'admin',
    });

    res.json({ token, admin: sanitizeAdminResponse(updated) });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      res.status(409).json({ error: 'That username or email is already assigned to another administrator.' });
      return;
    }
    res.status(500).json({ error: 'Failed to update administrator profile.' });
  }
});

router.put('/password', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { currentPassword, newPassword, recoveryKey } = req.body ?? {};
    const admin = await db.findAdminById(req.admin!.sub);
    if (!admin) {
      res.status(404).json({ error: 'Administrator not found.' });
      return;
    }

    if (typeof currentPassword !== 'string' || !currentPassword) {
      res.status(400).json({ error: 'Current password is required to change security credentials.' });
      return;
    }

    const validCurrent = await verifyPassword(currentPassword, admin.passwordHash);
    if (!validCurrent) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const patch: Record<string, string> = {};
    if (typeof newPassword === 'string' && newPassword.trim().length > 0) {
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }
      patch.passwordHash = await hashPassword(newPassword);
    }

    if (typeof recoveryKey === 'string' && recoveryKey.trim().length > 0) {
      if (recoveryKey.trim().length < 6) {
        res.status(400).json({ error: 'Recovery passphrase must be at least 6 characters.' });
        return;
      }
      patch.recoveryKeyHash = await hashPassword(recoveryKey.trim());
    }

    if (Object.keys(patch).length === 0) {
      res.status(400).json({ error: 'Enter a new password or new recovery passphrase to update.' });
      return;
    }

    const updated = (await db.updateAdmin(admin._id, patch)) || admin;
    const token = signAdminToken({
      sub: updated._id,
      username: updated.username,
      email: updated.email,
      role: 'admin',
    });

    res.json({
      message: patch.passwordHash
        ? 'Administrator password updated successfully.'
        : 'Recovery passphrase updated successfully.',
      token,
      admin: sanitizeAdminResponse(updated),
    });
  } catch {
    res.status(500).json({ error: 'Failed to update security credentials.' });
  }
});

router.post('/retry-db', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const currentAdmin = await db.findAdminById(req.admin!.sub);
    const result = await db.retryMongoConnection(currentAdmin);
    if (!result.connected) {
      res.status(400).json({
        connected: false,
        dbMode: 'local-store',
        error: sanitizeDbWarning(result.error) || 'Failed to connect to MongoDB.',
      });
      return;
    }

    const mongoAdmin =
      (result.migratedAdminId ? await db.findAdminById(result.migratedAdminId) : null) ||
      (currentAdmin ? await db.findAdminByIdentifier(currentAdmin.email) : null) ||
      (await db.findFirstAdmin());

    if (!mongoAdmin) {
      res.json({
        connected: true,
        dbMode: 'mongodb',
        message: 'Connected to MongoDB.',
      });
      return;
    }

    const token = signAdminToken({
      sub: mongoAdmin._id,
      username: mongoAdmin.username,
      email: mongoAdmin.email,
      role: 'admin',
    });

    res.json({
      connected: true,
      dbMode: 'mongodb',
      message: 'Connected to MongoDB. Credentials now persist across restarts.',
      token,
      admin: sanitizeAdminResponse(mongoAdmin),
    });
  } catch {
    res.status(500).json({ error: 'Failed to reconnect to MongoDB.' });
  }
});

export default router;
