import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  registerSchema,
  loginSchema,
  recoverySchema,
  profileUpdateSchema,
  extractFieldErrors,
} from './src/lib/validation.ts';
import { SlidingWindowRateLimiter } from './src/lib/rateLimit.ts';
import { detectStorageStatus, uploadIntentSchema } from './src/lib/storageAdapter.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!getApps().length && firebaseConfig.projectId) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getAuth();

const authRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});

const mutationRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function enforceOriginForMutations(req: Request, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return res.status(403).json({ error: 'Cross-origin mutation blocked.' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
  }
  return next();
}

interface AuthenticatedRequest extends Request {
  authUid?: string;
  authEmailVerified?: boolean;
}

async function requireFirebaseToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUid = decoded.uid;
    req.authEmailVerified = Boolean(decoded.email_verified);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use('/api', enforceOriginForMutations);

  app.get('/api/health', (_req, res) => {
    const storage = detectStorageStatus(process.env);
    const neonConfigured = Boolean(
      process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL,
    );
    res.json({
      ok: true,
      service: 'chatuni-2',
      persistence: 'firestore',
      neonConfigured,
      externalStorage: storage,
    });
  });

  app.post('/api/auth/validate-registration', (req, res) => {
    const limit = authRateLimiter.consume(`reg:${getClientIp(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      return res.status(429).json({
        error: `Too many registration attempts. Try again in ${limit.retryAfterSeconds}s.`,
      });
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed.',
        fieldErrors: extractFieldErrors(parsed.error),
      });
    }

    return res.json({
      valid: true,
      normalized: {
        username: parsed.data.username,
        email: parsed.data.email,
      },
    });
  });

  app.post('/api/auth/validate-login', (req, res) => {
    const limit = authRateLimiter.consume(`login:${getClientIp(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      return res.status(429).json({
        error: `Too many login attempts. Try again in ${limit.retryAfterSeconds}s.`,
      });
    }

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed.',
        fieldErrors: extractFieldErrors(parsed.error),
      });
    }

    return res.json({
      valid: true,
      identifierType: parsed.data.identifier.includes('@') ? 'email' : 'username',
    });
  });

  app.post('/api/auth/validate-recovery', (req, res) => {
    const limit = authRateLimiter.consume(`rec:${getClientIp(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      return res.status(429).json({
        error: `Too many recovery requests. Try again in ${limit.retryAfterSeconds}s.`,
      });
    }

    const parsed = recoverySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed.',
        fieldErrors: extractFieldErrors(parsed.error),
      });
    }

    return res.json({
      valid: true,
      email: parsed.data.email,
    });
  });

  app.post(
    '/api/profile/validate',
    requireFirebaseToken,
    (req: AuthenticatedRequest, res) => {
      const limit = mutationRateLimiter.consume(`prof:${req.authUid}`);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        return res.status(429).json({
          error: `Rate limit reached. Try again in ${limit.retryAfterSeconds}s.`,
        });
      }

      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Profile validation failed.',
          fieldErrors: extractFieldErrors(parsed.error),
        });
      }

      return res.json({
        valid: true,
        uid: req.authUid,
        normalized: parsed.data,
      });
    },
  );

  app.post(
    '/api/storage/upload-intent',
    requireFirebaseToken,
    (req: AuthenticatedRequest, res) => {
      const limit = mutationRateLimiter.consume(`upload:${req.authUid}`);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        return res.status(429).json({
          error: `Too many upload checks. Try again in ${limit.retryAfterSeconds}s.`,
        });
      }

      const parsed = uploadIntentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Invalid file metadata.',
          fieldErrors: extractFieldErrors(parsed.error),
        });
      }

      const status = detectStorageStatus(process.env);
      if (!status.configured) {
        return res.status(503).json({
          configured: false,
          provider: status.provider,
          error: status.message,
        });
      }

      return res.status(501).json({
        configured: true,
        provider: status.provider,
        error: 'Signed upload URL generation requires deploying the provider SDK handler.',
      });
    },
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Chatuni 2.0 server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Chatuni 2.0 server:', err);
  process.exit(1);
});
