import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS_PER_WINDOW = 8;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

// In-memory store for claimed fallback password (used only when ADMIN_PASSWORD env var is unset).
// A configured process.env.ADMIN_PASSWORD always overrides this.
let claimedCred: { salt: Buffer; hash: Buffer } | null = null;

// Ephemeral salt for constant-time comparison against process.env.ADMIN_PASSWORD
const envCompareSalt = crypto.randomBytes(16);

// Active admin unlock sessions held exclusively in server memory
const activeSessions = new Map<string, { expiresAt: number }>();

// Simple per-IP attempt limiter for password endpoints
const attemptTracker = new Map<string, { count: number; resetAt: number }>();

function getConfiguredEnvPassword(): string {
  return (process.env.ADMIN_PASSWORD ?? '').trim();
}

function getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (getConfiguredEnvPassword().length > 0) return 'env';
  if (claimedCred !== null) return 'claimed';
  return 'unclaimed';
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const entry = attemptTracker.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    return false;
  }
  return entry.count >= MAX_ATTEMPTS_PER_WINDOW;
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const entry = attemptTracker.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    attemptTracker.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(clientKey: string): void {
  attemptTracker.delete(clientKey);
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, session] of activeSessions.entries()) {
    if (session.expiresAt <= now) {
      activeSessions.delete(token);
    }
  }
}

function issueSession(): { token: string; expiresAt: number } {
  pruneExpiredSessions();
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  activeSessions.set(token, { expiresAt });
  return { token, expiresAt };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function verifyPasswordAgainstActive(password: string): boolean {
  const envPass = getConfiguredEnvPassword();
  if (envPass.length > 0) {
    const expectedHash = crypto.scryptSync(envPass, envCompareSalt, 64);
    const candidateHash = crypto.scryptSync(password, envCompareSalt, 64);
    return crypto.timingSafeEqual(expectedHash, candidateHash);
  }
  if (claimedCred !== null) {
    const candidateHash = crypto.scryptSync(password, claimedCred.salt, 64);
    return crypto.timingSafeEqual(claimedCred.hash, candidateHash);
  }
  return false;
}

function isValidPasswordInput(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= MIN_PASSWORD_LENGTH &&
    value.length <= MAX_PASSWORD_LENGTH
  );
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/admin/status', (_req: Request, res: Response) => {
    res.json({ mode: getAuthMode() });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    if (getAuthMode() !== 'unclaimed') {
      res.status(409).json({ error: 'Admin password is already configured.' });
      return;
    }

    const password = req.body?.password;
    if (!isValidPasswordInput(password)) {
      recordFailedAttempt(clientKey);
      res.status(400).json({
        error: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      });
      return;
    }

    const salt = crypto.randomBytes(16);
    const hash = crypto.scryptSync(password, salt, 64);
    claimedCred = { salt, hash };
    clearAttempts(clientKey);

    const session = issueSession();
    res.json({
      mode: 'claimed',
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/unlock', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    const mode = getAuthMode();
    if (mode === 'unclaimed') {
      res.status(409).json({ error: 'Set an admin password first.', mode });
      return;
    }

    const password = req.body?.password;
    if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
      recordFailedAttempt(clientKey);
      res.status(400).json({ error: 'Enter a valid password.' });
      return;
    }

    if (!verifyPasswordAgainstActive(password)) {
      recordFailedAttempt(clientKey);
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    clearAttempts(clientKey);
    const session = issueSession();
    res.json({
      mode,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/verify', (req: Request, res: Response) => {
    pruneExpiredSessions();
    const token = extractBearerToken(req);
    if (!token || !activeSessions.has(token)) {
      res.status(401).json({ valid: false });
      return;
    }
    const session = activeSessions.get(token)!;
    res.json({ valid: true, expiresAt: session.expiresAt });
  });

  app.post('/api/admin/lock', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      activeSessions.delete(token);
    }
    res.json({ locked: true });
  });

  // Unknown API routes return 404 JSON instead of SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      const requested = path.resolve(distDir, req.path.replace(/^\/+/, ''));
      if (requested.startsWith(distDir + path.sep) && fs.existsSync(requested) && fs.statSync(requested).isFile()) {
        res.sendFile(requested);
        return;
      }
      res.sendFile(indexHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
