import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral HMAC signing key (uses env var if provided, otherwise secure random in-memory key)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

interface StoredCredential {
  salt: string;
  hashHex: string;
  createdAt: string;
}

interface SessionEntry {
  expiresAt: number;
  createdAt: number;
}

// Server-side in-memory store for first-run claimed password hash & active sessions
let claimedCredential: StoredCredential | null = null;
const activeSessions = new Map<string, SessionEntry>();

// Simple per-IP rate limiter for auth attempts
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 12;

function getEnvPassword(): string {
  return (process.env.APP_PASSWORD || '').trim();
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function createStoredCredential(password: string): StoredCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasswordScrypt(password, salt);
  return { salt, hashHex, createdAt: new Date().toISOString() };
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasswordAgainstActive(password: string): boolean {
  const envPass = getEnvPassword();
  if (envPass) {
    return timingSafeCompareStrings(password, envPass);
  }
  if (!claimedCredential) {
    return false;
  }
  const candidateHex = hashPasswordScrypt(password, claimedCredential.salt);
  const expectedBuf = Buffer.from(claimedCredential.hashHex, 'hex');
  const candidateBuf = Buffer.from(candidateHex, 'hex');
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

function issueSessionToken(): string {
  const rawId = crypto.randomBytes(32).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(rawId).digest('hex');
  const token = `${rawId}.${sig}`;
  const now = Date.now();
  activeSessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [rawId, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(rawId).digest('hex');
  if (!timingSafeCompareStrings(sig, expectedSig)) return false;

  const entry = activeSessions.get(token);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function checkRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (!record || now > record.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    next();
    return;
  }

  if (record.count >= RATE_MAX_ATTEMPTS) {
    const retrySeconds = Math.ceil((record.resetAt - now) / 1000);
    res.status(429).json({
      ok: false,
      error: `Too many login attempts. Please wait ${retrySeconds} seconds and try again.`,
    });
    return;
  }

  record.count += 1;
  next();
}

function resetRateLimit(req: Request): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  rateLimitMap.delete(ip);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Check authentication status & whether a password has been configured
  app.get('/api/auth/status', (req: Request, res: Response) => {
    const envManaged = Boolean(getEnvPassword());
    const configured = envManaged || Boolean(claimedCredential);
    const token = extractBearerToken(req);
    const authenticated = configured && isTokenValid(token);

    res.json({
      ok: true,
      configured,
      envManaged,
      authenticated,
    });
  });

  // One-time first-run password setup (locks itself permanently once claimed or when APP_PASSWORD env is set)
  app.post('/api/auth/setup', checkRateLimit, (req: Request, res: Response) => {
    if (getEnvPassword() || claimedCredential) {
      res.status(409).json({
        ok: false,
        error: 'App password is already configured. Please log in instead.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Password must be between 4 and 128 characters.',
      });
      return;
    }

    claimedCredential = createStoredCredential(password);
    resetRateLimit(req);
    const token = issueSessionToken();

    res.json({
      ok: true,
      token,
      envManaged: false,
    });
  });

  // Password login
  app.post('/api/auth/login', checkRateLimit, (req: Request, res: Response) => {
    const envManaged = Boolean(getEnvPassword());
    if (!envManaged && !claimedCredential) {
      res.status(400).json({
        ok: false,
        error: 'No password has been set up yet. Please create an initial password first.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Please enter your password.' });
      return;
    }

    if (!verifyPasswordAgainstActive(password)) {
      res.status(401).json({ ok: false, error: 'Incorrect password. Please try again.' });
      return;
    }

    resetRateLimit(req);
    const token = issueSessionToken();
    res.json({
      ok: true,
      token,
      envManaged,
    });
  });

  // Change password (requires valid session & current password; disabled when managed via Secrets env var)
  app.post('/api/auth/change-password', checkRateLimit, (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!isTokenValid(token)) {
      res.status(401).json({ ok: false, error: 'Unauthorized. Please log in again.' });
      return;
    }

    if (getEnvPassword()) {
      res.status(403).json({
        ok: false,
        error: 'Password is managed via the APP_PASSWORD environment secret. Update it in Settings → Secrets.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!verifyPasswordAgainstActive(currentPassword)) {
      res.status(401).json({ ok: false, error: 'Current password is incorrect.' });
      return;
    }

    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'New password must be between 4 and 128 characters.',
      });
      return;
    }

    claimedCredential = createStoredCredential(newPassword);
    activeSessions.clear();
    resetRateLimit(req);
    const nextToken = issueSessionToken();

    res.json({ ok: true, token: nextToken });
  });

  // Logout / Lock app
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      activeSessions.delete(token);
    }
    res.json({ ok: true });
  });

  // Vite dev middleware or production static serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiteFleet TUV Monitor server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
