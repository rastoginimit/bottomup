import { NextRequest, NextResponse } from "next/server";
import { updateDiagnosticAlertStatus } from "@/lib/db/repository";
import { DiagnosticAlertStatus } from "@/types/domain";

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      alertId?: string;
      status?: DiagnosticAlertStatus;
    };

    if (!body.alertId || typeof body.alertId !== "string") {
      return NextResponse.json(
        { ok: false, error: "alertId is required." },
        { status: 400 }
      );
    }

    if (
      body.status !== "open" &&
      body.status !== "acknowledged" &&
      body.status !== "resolved"
    ) {
      return NextResponse.json(
        { ok: false, error: "status must be open, acknowledged, or resolved." },
        { status: 400 }
      );
    }

    const alert = await updateDiagnosticAlertStatus({
      alertId: body.alertId,
      status: body.status,
    });

    return NextResponse.json({ ok: true, alert });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update diagnostic alert.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
