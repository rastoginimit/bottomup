import "server-only";
import net from "net";
import { NextRequest, NextResponse } from "next/server";

export const PRIVATE_NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
};

export class ValidationError extends Error {
  public readonly status: number;
  public readonly headers?: Record<string, string>;

  constructor(
    message: string,
    status = 400,
    headers?: Record<string, string>
  ) {
    super(message);
    this.name = "ValidationError";
    this.status = status;
    this.headers = headers;
  }
}

/**
 * Returns a clean JSON error response without leaking internal stack traces,
 * filesystem paths, or raw database driver details on unexpected exceptions.
 */
export function safeErrorResponse(
  err: unknown,
  fallbackMessage: string,
  defaultStatus = 500
): NextResponse {
  if (err instanceof ValidationError) {
    return NextResponse.json(
      { ok: false, error: err.message },
      {
        status: err.status,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          ...(err.headers ?? {}),
        },
      }
    );
  }

  return NextResponse.json(
    { ok: false, error: fallbackMessage },
    {
      status: defaultStatus,
      headers: PRIVATE_NO_STORE_HEADERS,
    }
  );
}

// ============================================================================
// Bounded Sliding-Window Rate Limiter (Trusted Proxy IP & Arbitrary Keys)
// ============================================================================

const MAX_RATE_LIMIT_KEYS = 4096;
const rateLimitBuckets = new Map<string, number[]>();

function getClientIp(request: NextRequest): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const firstHop = vercelForwarded.split(",")[0]?.trim();
    if (firstHop) return firstHop.slice(0, 64);
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstHop = forwarded.split(",")[0]?.trim();
    if (firstHop) return firstHop.slice(0, 64);
  }

  return "127.0.0.1";
}

export function enforceRateLimitByKey(
  key: string,
  maxRequests: number,
  windowMs: number
): void {
  const now = Date.now();
  const boundedKey = key.slice(0, 220);

  // Evict oldest key when bounded map reaches capacity
  if (
    !rateLimitBuckets.has(boundedKey) &&
    rateLimitBuckets.size >= MAX_RATE_LIMIT_KEYS
  ) {
    const oldestKey = rateLimitBuckets.keys().next().value;
    if (oldestKey !== undefined) {
      rateLimitBuckets.delete(oldestKey);
    }
  }

  const existing = rateLimitBuckets.get(boundedKey) ?? [];
  const activeTimestamps = existing.filter((ts) => now - ts < windowMs);

  if (activeTimestamps.length >= maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((activeTimestamps[0] + windowMs - now) / 1000)
    );
    rateLimitBuckets.set(boundedKey, activeTimestamps);
    throw new ValidationError(
      "Too many requests. Please wait a moment and try again.",
      429,
      { "Retry-After": String(retryAfterSeconds) }
    );
  }

  activeTimestamps.push(now);
  rateLimitBuckets.set(boundedKey, activeTimestamps);
}

export function enforceRateLimit(
  request: NextRequest,
  bucketName: string,
  maxRequests: number,
  windowMs: number
): void {
  const ip = getClientIp(request);
  enforceRateLimitByKey(`${bucketName}:${ip}`, maxRequests, windowMs);
}

// ============================================================================
// Same-Origin CSRF & Demo Reset Authorization Guards
// ============================================================================

export function verifySameOrigin(request: NextRequest): void {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite.toLowerCase() === "cross-site") {
    throw new ValidationError("Cross-site mutation request rejected.", 403);
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return;
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new ValidationError("Malformed Origin header.", 403);
  }

  const expectedHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host
  )
    .split(",")[0]
    .trim()
    .toLowerCase();

  if (!expectedHost || originUrl.host.toLowerCase() !== expectedHost) {
    throw new ValidationError("Cross-origin mutation request rejected.", 403);
  }
}

export function authorizeDemoReset(request: NextRequest): void {
  verifySameOrigin(request);

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DEMO_RESET !== "true"
  ) {
    throw new ValidationError(
      "Demo database reset is disabled in production unless ENABLE_DEMO_RESET=true.",
      403
    );
  }
}

// ============================================================================
// Bounded & Prototype-Safe JSON Body Parser
// ============================================================================

export async function readBoundedJson<T = Record<string, unknown>>(
  request: NextRequest,
  maxBytes = 24576
): Promise<T> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new ValidationError(
        `Request payload exceeds maximum allowed size (${maxBytes} bytes).`,
        413
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    throw new ValidationError("Unable to read request body.", 400);
  }

  if (Buffer.byteLength(rawBody, "utf8") > maxBytes) {
    throw new ValidationError(
      `Request payload exceeds maximum allowed size (${maxBytes} bytes).`,
      413
    );
  }

  if (!rawBody.trim()) {
    throw new ValidationError("Request body must be a non-empty JSON object.", 400);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody, (key, value) => {
      if (
        key === "__proto__" ||
        key === "constructor" ||
        key === "prototype"
      ) {
        return undefined;
      }
      return value;
    });
  } catch {
    throw new ValidationError("Malformed JSON payload.", 400);
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ValidationError("Request body must be a JSON object.", 400);
  }

  return parsed as T;
}

// ============================================================================
// Strict Direct Storefront URL Validator (SSRF & Open-Redirect / XSS Prevention)
// ============================================================================

const ALLOWED_DIRECT_STOREFRONT_DOMAINS = [
  "bottomup.com.au",
  "ubereats.com",
  "doordash.com",
  "menulog.com.au",
  "square.site",
  "toasttab.com",
  "mryum.com",
  "meandu.app",
  "bopple.app",
] as const;

function isPrivateOrBlockedHostname(host: string): boolean {
  if (!host) return true;
  const cleanHost = host.replace(/^\[|\]$/g, "").toLowerCase();

  if (
    cleanHost === "localhost" ||
    cleanHost.endsWith(".localhost") ||
    cleanHost.endsWith(".local") ||
    cleanHost.endsWith(".internal") ||
    cleanHost.endsWith(".lan")
  ) {
    return true;
  }

  // Reject any raw IPv4 or IPv6 literal (including 127.*, 10.*, 192.168.*, 172.16-31.*, 169.254.*, ::1)
  if (net.isIP(cleanHost) !== 0) {
    return true;
  }

  if (
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(
      cleanHost
    )
  ) {
    return true;
  }

  return false;
}

export function validateDirectStorefrontUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    throw new ValidationError(
      "Direct storefront URL must be between 1 and 512 characters.",
      400
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError(
      "Direct storefront URL must be a valid https:// URL.",
      400
    );
  }

  if (parsed.protocol !== "https:") {
    throw new ValidationError(
      "Direct storefront URL must use https://.",
      400
    );
  }

  if (parsed.username || parsed.password) {
    throw new ValidationError(
      "Direct storefront URL must not embed credentials.",
      400
    );
  }

  if (parsed.port && parsed.port !== "443") {
    throw new ValidationError(
      "Direct storefront URL must use standard HTTPS port 443.",
      400
    );
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (isPrivateOrBlockedHostname(host)) {
    throw new ValidationError(
      "Direct storefront URL cannot target private, loopback, or internal hosts.",
      400
    );
  }

  const domainAllowed = ALLOWED_DIRECT_STOREFRONT_DOMAINS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );

  if (!domainAllowed) {
    throw new ValidationError(
      `Direct storefront domain "${host}" is not in the approved hospitality ordering allowlist (${ALLOWED_DIRECT_STOREFRONT_DOMAINS.join(
        ", "
      )}).`,
      400
    );
  }

  parsed.hash = "";
  return parsed.toString();
}
