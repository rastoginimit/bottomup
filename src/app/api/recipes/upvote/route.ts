import { NextRequest, NextResponse } from "next/server";
import { requireDinerSession } from "@/lib/auth";
import { upvoteRecipeVideo } from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "recipes:upvote", 25, 60_000);
    await requireDinerSession(request);

    const body = await readBoundedJson<{ recipeId?: string }>(request, 4_096);

    if (!body.recipeId || typeof body.recipeId !== "string") {
      throw new ValidationError("recipeId is required.", 400);
    }

    const recipe = await upvoteRecipeVideo(body.recipeId);
    return NextResponse.json({ ok: true, recipe });
  } catch (err) {
    return safeErrorResponse(err, "Failed to upvote recipe.");
  }
}
