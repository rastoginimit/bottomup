import { NextRequest, NextResponse, connection } from "next/server";
import { getOptionalSessionUser } from "@/lib/auth";
import { PRIVATE_NO_STORE_HEADERS, safeErrorResponse } from "@/lib/security";
import { AuthSessionResponse } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    await connection();
    const user = await getOptionalSessionUser(request);
    const payload: AuthSessionResponse = {
      ok: true,
      authenticated: Boolean(user),
      user,
    };
    return NextResponse.json(payload, {
      status: 200,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to read session.");
  }
}
