import { NextRequest, NextResponse } from "next/server";
import {
  applySessionCookie,
  authenticateUserCredentials,
  createSessionToken,
} from "@/lib/auth";
import {
  enforceRateLimit,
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

    const user = await authenticateUserCredentials(identifier, password);
    const token = createSessionToken(user);

    const response = NextResponse.json(
      { ok: true, authenticated: true, user },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
    applySessionCookie(response, token);
    return response;
  } catch (err) {
    return safeErrorResponse(err, "Unable to sign in.");
  }
}
