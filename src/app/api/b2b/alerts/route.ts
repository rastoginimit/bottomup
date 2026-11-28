import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantOwnerSession } from "@/lib/auth";
import {
  getDiagnosticAlertById,
  updateDiagnosticAlertStatus,
} from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";
import { DiagnosticAlertStatus } from "@/types/domain";

export async function PATCH(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "b2b:alerts", 20, 60_000);
    await requireRestaurantOwnerSession(undefined, request);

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

    const existingAlert = await getDiagnosticAlertById(body.alertId);
    if (!existingAlert) {
      throw new ValidationError("Diagnostic alert not found.", 404);
    }

    await requireRestaurantOwnerSession(existingAlert.restaurantId, request);

    const alert = await updateDiagnosticAlertStatus({
      alertId: body.alertId,
      status: body.status,
    });

    return NextResponse.json({ ok: true, alert });
  } catch (err) {
    return safeErrorResponse(err, "Failed to update diagnostic alert.");
  }
}
