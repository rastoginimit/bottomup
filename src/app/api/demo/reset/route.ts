import { NextResponse } from "next/server";
import { resetDemoState } from "@/lib/db/repository";

export async function POST() {
  try {
    const freshDb = await resetDemoState();
    return NextResponse.json({ ok: true, data: freshDb });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reset demo data.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
