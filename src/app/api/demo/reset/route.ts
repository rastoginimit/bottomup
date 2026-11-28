import { NextRequest, NextResponse } from "next/server";
import { resetDemoState } from "@/lib/db/repository";
import {
  authorizeDemoReset,
  enforceRateLimit,
  safeErrorResponse,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    authorizeDemoReset(request);
    enforceRateLimit(request, "demo:reset", 6, 60_000);

    const freshDb = await resetDemoState();
    return NextResponse.json({ ok: true, data: freshDb });
  } catch (err) {
    return safeErrorResponse(err, "Failed to reset demo data.");
  }
}
