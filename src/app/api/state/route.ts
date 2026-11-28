import { NextRequest, NextResponse, connection } from "next/server";
import { getOptionalSessionUser } from "@/lib/auth";
import {
  getDatabaseSnapshot,
  scopeDatabaseSnapshotForSession,
} from "@/lib/db/repository";
import { safeErrorResponse } from "@/lib/security";

export async function GET(request: NextRequest) {
  try {
    await connection();
    const [snapshot, sessionUser] = await Promise.all([
      getDatabaseSnapshot(),
      getOptionalSessionUser(request),
    ]);
    const scopedSnapshot = scopeDatabaseSnapshotForSession(
      snapshot,
      sessionUser
    );
    return NextResponse.json(scopedSnapshot, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return safeErrorResponse(err, "Unable to load application state.");
  }
}
