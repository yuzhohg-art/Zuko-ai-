import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COOKIE_NAME = 'zuko_cid';

export interface ScopedRequest extends Request {
  ownerId?: string;
}

function parseCookies(header?: string): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (!k) continue;
    try {
      result[k] = decodeURIComponent(v);
    } catch {
      // Ignore malformed percent-encoded cookie values safely
      result[k] = '';
    }
  }
  return result;
}

/**
 * Resolves a stable, isolated anonymous workspace ID per browser without requiring login.
 * Prefers X-Zuko-Client-Id (validated UUID), falls back to HttpOnly cookie, or mints a new ID.
 */
export function resolveClientScope(req: ScopedRequest, res: Response, next: NextFunction): void {
  const headerId = req.get('x-zuko-client-id')?.trim();
  const cookies = parseCookies(req.headers.cookie);
  const cookieId = cookies[COOKIE_NAME];

  let clientId = '';
  if (headerId && UUID_REGEX.test(headerId)) {
    clientId = headerId.toLowerCase();
  } else if (cookieId && UUID_REGEX.test(cookieId)) {
    clientId = cookieId.toLowerCase();
  } else {
    clientId = crypto.randomUUID();
  }

  req.ownerId = `anon:${clientId}`;

  if (cookieId !== clientId) {
    const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
    const parts = [
      `${COOKIE_NAME}=${encodeURIComponent(clientId)}`,
      'Path=/',
      'HttpOnly',
      `Max-Age=${60 * 60 * 24 * 365}`,
      isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
    ];
    res.setHeader('Set-Cookie', parts.join('; '));
  }
  next();
}

/**
 * Blocks cross-site state-changing requests on cookie-scoped routes.
 * Allows requests that carry a valid X-Zuko-Client-Id header or a matching Origin host.
 */
export function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.get('origin');
  if (!origin) {
    next();
    return;
  }

  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.get('host');
  if (!host) {
    next();
    return;
  }

  try {
    const originHost = new URL(origin).host;
    if (originHost === host) {
      next();
      return;
    }
  } catch {
    // Reject malformed Origin header
  }

  res.status(403).json({ error: 'Cross-origin request blocked for your protection.' });
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.removeHeader('X-Powered-By');
  next();
}

interface BucketConfig {
  windowMs: number;
  maxRequests: number;
}

export function createRateLimiter(config: BucketConfig) {
  const buckets = new Map<string, number[]>();

  return (req: ScopedRequest, res: Response, next: NextFunction): void => {
    const key = `${req.ownerId || req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const list = (buckets.get(key) ?? []).filter((t) => now - t < config.windowMs);

    if (list.length >= config.maxRequests) {
      buckets.set(key, list);
      res.setHeader('Retry-After', String(Math.ceil(config.windowMs / 1000)));
      res.status(429).json({
        error: 'Too many requests right now. Please wait a moment and try again.',
      });
      return;
    }

    list.push(now);
    buckets.set(key, list);

    if (buckets.size > 3000) {
      for (const [k, vals] of buckets.entries()) {
        const fresh = vals.filter((t) => now - t < config.windowMs);
        if (fresh.length === 0) buckets.delete(k);
        else buckets.set(k, fresh);
      }
    }
    next();
  };
}

export function handleApiError(res: Response, error: unknown): void {
  const errObj = error as { status?: number; statusCode?: number; message?: string };
  const rawStatus = Number(errObj?.statusCode || errObj?.status || 500);
  const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  const rawMessage = String(errObj?.message || 'Unexpected server error.');
  let safeMessage = 'ZUKO AI is temporarily unavailable. Please try again in a few seconds.';

  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    safeMessage = 'The AI service rejected the API key. Please verify server configuration.';
  } else if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    safeMessage = 'AI rate limit reached temporarily. Please wait a few seconds and retry.';
  } else if (rawMessage.includes('GEMINI_API_KEY')) {
    safeMessage = 'The AI service is not configured yet on this server.';
  } else if (
    rawMessage.includes('not valid JSON') ||
    rawMessage.includes('Unexpected token') ||
    rawMessage.includes('Empty response') ||
    rawMessage.includes('Incomplete response')
  ) {
    safeMessage = 'ZUKO AI returned an unreadable response. Please retry your request.';
  } else if (rawMessage.includes('timed out') || rawMessage.includes('aborted')) {
    safeMessage = 'The request took too long. Please try again with fewer or smaller images.';
  } else if (status >= 400 && status < 500) {
    safeMessage = rawMessage.slice(0, 180);
  }

  console.error('[ZUKO API Error]', status, rawMessage.slice(0, 260));
  res.status(status).json({ error: safeMessage });
}
