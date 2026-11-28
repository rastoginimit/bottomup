import { NextRequest, NextResponse } from "next/server";
import { getOptionalSessionUser } from "@/lib/auth";
import {
  resetDemoState,
  scopeDatabaseSnapshotForSession,
} from "@/lib/db/repository";
import {
  authorizeDemoReset,
  enforceRateLimit,
  safeErrorResponse,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    authorizeDemoReset(request);
    enforceRateLimit(request, "demo:reset", 6, 60_000);

    const [freshDb, sessionUser] = await Promise.all([
      resetDemoState(),
      getOptionalSessionUser(request),
    ]);
    const scopedDb = scopeDatabaseSnapshotForSession(freshDb, sessionUser);
    return NextResponse.json({ ok: true, data: scopedDb });
  } catch (err) {
    return safeErrorResponse(err, "Failed to reset demo data.");
  }
}
