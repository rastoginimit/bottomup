import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getDatabaseSnapshot } from "@/lib/db/repository";
import { safeErrorResponse } from "@/lib/security";

export async function GET() {
  try {
    await connection();
    const snapshot = await getDatabaseSnapshot();
    return NextResponse.json(snapshot, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to load application state.");
  }
}
