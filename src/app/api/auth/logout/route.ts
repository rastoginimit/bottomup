import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import {
  enforceRateLimit,
  PRIVATE_NO_STORE_HEADERS,
  safeErrorResponse,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "auth-logout", 30, 60_000);

    const response = NextResponse.json(
      { ok: true, authenticated: false, user: null },
      {
        status: 200,
        headers: PRIVATE_NO_STORE_HEADERS,
      }
    );
    clearSessionCookie(response);
    return response;
  } catch (err) {
    return safeErrorResponse(err, "Unable to sign out.");
  }
}
