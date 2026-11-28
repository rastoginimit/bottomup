import { NextRequest, NextResponse } from "next/server";
import { updateDiagnosticAlertStatus } from "@/lib/db/repository";
import {
  authorizeB2BMutation,
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
} from "@/lib/security";
import { DiagnosticAlertStatus } from "@/types/domain";

export async function PATCH(request: NextRequest) {
  try {
    authorizeB2BMutation(request);
    enforceRateLimit(request, "b2b:alerts", 20, 60_000);

    const body = await readBoundedJson<{
      alertId?: string;
      status?: DiagnosticAlertStatus;
    }>(request, 8_192);

    if (!body.alertId || typeof body.alertId !== "string") {
      throw new ValidationError("alertId is required.", 400);
    }

    if (
      body.status !== "open" &&
      body.status !== "acknowledged" &&
      body.status !== "resolved"
    ) {
      throw new ValidationError(
        "status must be open, acknowledged, or resolved.",
        400
      );
    }

    const alert = await updateDiagnosticAlertStatus({
      alertId: body.alertId,
      status: body.status,
    });

    return NextResponse.json({ ok: true, alert });
  } catch (err) {
    return safeErrorResponse(err, "Failed to update diagnostic alert.");
  }
}
