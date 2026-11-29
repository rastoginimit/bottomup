import { NextRequest, NextResponse } from "next/server";
import {
  applySessionCookie,
  authenticateUserCredentials,
} from "@/lib/auth";
import {
  enforceRateLimit,
  enforceRateLimitByKey,
  PRIVATE_NO_STORE_HEADERS,
  readBoundedJson,
  safeErrorResponse,
  verifySameOrigin,
} from "@/lib/security";
import { LoginInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "auth-login", 12, 60_000);

    const body = await readBoundedJson<
      Partial<LoginInput> & { username?: string }
    >(request, 4_096);

    const identifier =
      typeof body.identifier === "string"
        ? body.identifier
        : typeof body.username === "string"
        ? body.username
        : "";
    const password = typeof body.password === "string" ? body.password : "";

    const normalizedId = identifier.trim().toLowerCase().slice(0, 160);
    if (normalizedId) {
      enforceRateLimitByKey(`auth-user:${normalizedId}`, 10, 5 * 60_000);
    }

    const { user, token } = await authenticateUserCredentials(
      identifier,
      password
    );

    const response = NextResponse.json(
      { ok: true, authenticated: true, user },
      {
        status: 200,
        headers: PRIVATE_NO_STORE_HEADERS,
      }
    );
    applySessionCookie(response, token);
    return response;
  } catch (err) {
    return safeErrorResponse(err, "Unable to sign in.");
  }
}
