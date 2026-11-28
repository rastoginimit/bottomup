import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { findAppUserByIdentifier } from "@/lib/db/repository";
import { ValidationError } from "@/lib/security";
import {
  AppUser,
  AustralianCity,
  PublicSessionUser,
  UserRole,
} from "@/types/domain";

export const AUTH_COOKIE_NAME = "bottomup_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

// Precomputed scrypt(N=16384, r=8, p=1) hash verified on unknown usernames to prevent timing enumeration
const DUMMY_TIMING_GUARD_HASH =
  "scrypt:16384:8:1:853fdb32d01e537888f530ac970dc8c4:198e99991c916593cb277bff951d901f7efcc2bb894ae01838b504898256d4f5c49bc08142de85f5f9151e204ae70b3a9eb53e3e4b1799c825bea5839c2eaa97";

interface SignedSessionClaims {
  v: 2;
  sub: string;
  usr: string;
  eml: string;
  nam: string;
  hdl: string;
  ini: string;
  rol: UserRole;
  cit: AustralianCity;
  rst: string | null;
  iat: number;
  exp: number;
}

function isPowerOfTwo(n: number): boolean {
  return Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
}

export function hashPassword(password: string, explicitSalt?: Buffer): string {
  if (!password || password.length > 256) {
    throw new ValidationError(
      "Password must be between 1 and 256 characters.",
      400
    );
  }
  const salt = explicitSalt ?? crypto.randomBytes(16);
  const derivedKey = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt.toString(
    "hex"
  )}:${derivedKey.toString("hex")}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const boundedCandidate = password.slice(0, 256);
  const parts = storedHash.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }

  const [, nStr, rStr, pStr, saltHex, keyHex] = parts;
  const N = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);

  if (
    !isPowerOfTwo(N) ||
    N < 1024 ||
    N > 65536 ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > 16 ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > 4
  ) {
    return false;
  }

  if (
    !/^[0-9a-f]{32,128}$/i.test(saltHex) ||
    saltHex.length % 2 !== 0 ||
    !/^[0-9a-f]{64,256}$/i.test(keyHex) ||
    keyHex.length % 2 !== 0
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedKey = Buffer.from(keyHex, "hex");
  const derivedKey = crypto.scryptSync(
    boundedCandidate,
    salt,
    expectedKey.length,
    { N, r, p }
  );

  const isEqual =
    derivedKey.length === expectedKey.length &&
    crypto.timingSafeEqual(derivedKey, expectedKey);

  return password.length > 0 && password.length <= 256 && isEqual;
}

/**
 * Derives the server HMAC key for signing `bottomup_session` cookies:
 * 1. Explicit `AUTH_SESSION_SECRET` (>= 32 chars)
 * 2. Domain-separated HMAC-SHA256 derived from `SUPABASE_SERVICE_ROLE_KEY` or `B2B_OWNER_ACCESS_TOKEN`
 * 3. Deterministic dev secret when `NODE_ENV !== "production"`; `503 ValidationError` in production if unconfigured
 */
export function getAuthSessionSecret(): Buffer {
  const explicitSecret = process.env.AUTH_SESSION_SECRET?.trim() ?? "";
  if (explicitSecret.length >= 32) {
    return Buffer.from(explicitSecret, "utf8");
  }

  const fallbackSecret =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.B2B_OWNER_ACCESS_TOKEN?.trim() ||
    "";

  if (fallbackSecret.length > 0) {
    return crypto
      .createHmac("sha256", fallbackSecret)
      .update("bottomup-auth-session-v2")
      .digest();
  }

  if (process.env.NODE_ENV !== "production") {
    return crypto
      .createHmac("sha256", "bottomup-local-dev-session-secret-v2")
      .update("bottomup-auth-session-v2")
      .digest();
  }

  throw new ValidationError(
    "Authentication service is unavailable until AUTH_SESSION_SECRET (32+ chars) is configured.",
    503
  );
}

export function toPublicSessionUser(user: AppUser): PublicSessionUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    handle: user.handle,
    avatarInitials: user.avatarInitials,
    role: user.role,
    homeCity: user.homeCity,
    managedRestaurantId: user.managedRestaurantId,
    bio: user.bio,
  };
}

export function createSessionToken(user: PublicSessionUser): string {
  const secret = getAuthSessionSecret();
  const nowSec = Math.floor(Date.now() / 1000);
  const claims: SignedSessionClaims = {
    v: 2,
    sub: user.id,
    usr: user.username,
    eml: user.email,
    nam: user.displayName,
    hdl: user.handle,
    ini: user.avatarInitials,
    rol: user.role,
    cit: user.homeCity,
    rst: user.managedRestaurantId,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(claims), "utf8").toString(
    "base64url"
  );
  const signatureB64 = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${signatureB64}`;
}

export function verifySessionToken(rawToken: string): PublicSessionUser | null {
  if (!rawToken || rawToken.length > 2048) {
    return null;
  }

  const segments = rawToken.split(".");
  if (segments.length !== 2) {
    return null;
  }

  const [payloadB64, signatureB64] = segments;
  if (!payloadB64 || !signatureB64) {
    return null;
  }

  let secret: Buffer;
  try {
    secret = getAuthSessionSecret();
  } catch {
    return null;
  }

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(signatureB64, "base64url");
  } catch {
    return null;
  }

  if (
    providedSig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(providedSig, expectedSig)
  ) {
    return null;
  }

  try {
    const decodedJson = Buffer.from(payloadB64, "base64url").toString("utf8");
    const claims = JSON.parse(decodedJson) as Partial<SignedSessionClaims>;
    const nowSec = Math.floor(Date.now() / 1000);

    if (
      claims.v !== 2 ||
      typeof claims.exp !== "number" ||
      claims.exp <= nowSec ||
      typeof claims.sub !== "string" ||
      !claims.sub ||
      typeof claims.usr !== "string" ||
      !claims.usr ||
      typeof claims.eml !== "string" ||
      typeof claims.nam !== "string" ||
      !claims.nam ||
      typeof claims.hdl !== "string" ||
      !claims.hdl ||
      typeof claims.ini !== "string" ||
      !claims.ini
    ) {
      return null;
    }

    if (claims.rol !== "diner" && claims.rol !== "restaurant_owner") {
      return null;
    }
    if (claims.cit !== "Sydney" && claims.cit !== "Melbourne") {
      return null;
    }

    const managedRestaurantId =
      typeof claims.rst === "string" && claims.rst.length > 0
        ? claims.rst
        : null;

    // Enforce strict role <-> restaurant invariant on decoded token claims
    if (claims.rol === "diner" && managedRestaurantId !== null) {
      return null;
    }
    if (claims.rol === "restaurant_owner" && managedRestaurantId === null) {
      return null;
    }

    return {
      id: claims.sub,
      username: claims.usr,
      email: claims.eml,
      displayName: claims.nam,
      handle: claims.hdl,
      avatarInitials: claims.ini,
      role: claims.rol,
      homeCity: claims.cit,
      managedRestaurantId,
    };
  } catch {
    return null;
  }
}

export function applySessionCookie(
  response: NextResponse,
  token: string
): void {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function authenticateUserCredentials(
  identifier: string,
  password: string
): Promise<PublicSessionUser> {
  const cleanIdentifier = identifier.trim();
  if (!cleanIdentifier || !password) {
    throw new ValidationError("Username and password are required.", 400);
  }
  if (cleanIdentifier.length > 160 || password.length > 256) {
    verifyPassword(password, DUMMY_TIMING_GUARD_HASH);
    throw new ValidationError("Invalid username or password.", 401);
  }

  const matchedUser = await findAppUserByIdentifier(cleanIdentifier);
  if (!matchedUser) {
    // Always run full scrypt verification against dummy hash to prevent username timing enumeration
    verifyPassword(password, DUMMY_TIMING_GUARD_HASH);
    throw new ValidationError("Invalid username or password.", 401);
  }

  const passwordValid = verifyPassword(password, matchedUser.passwordHash);
  if (!passwordValid) {
    throw new ValidationError("Invalid username or password.", 401);
  }

  return toPublicSessionUser(matchedUser);
}

export async function getOptionalSessionUser(
  request?: NextRequest
): Promise<PublicSessionUser | null> {
  let rawCookie: string | undefined;
  if (request) {
    rawCookie = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  } else {
    try {
      const cookieStore = await cookies();
      rawCookie = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    } catch {
      return null;
    }
  }

  if (!rawCookie) {
    return null;
  }

  return verifySessionToken(rawCookie);
}

export async function requireDinerSession(
  request?: NextRequest
): Promise<PublicSessionUser> {
  const user = await getOptionalSessionUser(request);
  if (!user) {
    throw new ValidationError(
      "Authentication required. Please sign in with a Diner account to perform this action.",
      401
    );
  }

  if (user.role !== "diner") {
    throw new ValidationError(
      "Forbidden: Restaurant Owner accounts cannot post diner reviews, place diner direct orders, or submit community recipes.",
      403
    );
  }

  return user;
}

export async function requireRestaurantOwnerSession(
  expectedRestaurantId?: string,
  request?: NextRequest
): Promise<PublicSessionUser> {
  const user = await getOptionalSessionUser(request);
  if (!user) {
    throw new ValidationError(
      "Authentication required. Please sign in with a Restaurant Owner account.",
      401
    );
  }

  if (user.role !== "restaurant_owner" || !user.managedRestaurantId) {
    throw new ValidationError(
      "Forbidden: Diner accounts cannot access Restaurant Owner B2B controls.",
      403
    );
  }

  if (
    expectedRestaurantId !== undefined &&
    user.managedRestaurantId !== expectedRestaurantId
  ) {
    throw new ValidationError(
      "Forbidden: Your Restaurant Owner account can only manage its assigned venue.",
      403
    );
  }

  return user;
}
