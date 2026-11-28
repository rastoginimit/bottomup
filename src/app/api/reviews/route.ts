import { NextRequest, NextResponse } from "next/server";
import { requireDinerSession } from "@/lib/auth";
import { createDishReview } from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";
import { CreateReviewInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "reviews:create", 15, 60_000);
    const sessionUser = await requireDinerSession(request);

    const body = await readBoundedJson<Partial<CreateReviewInput>>(
      request,
      16_384
    );

    if (!body.menuItemId || typeof body.menuItemId !== "string") {
      throw new ValidationError("menuItemId is required.", 400);
    }

    const rating = body.rating !== undefined ? Number(body.rating) : 5;

    const result = await createDishReview({
      menuItemId: body.menuItemId,
      reviewerUserId: sessionUser.id,
      reviewerName: sessionUser.displayName,
      reviewerHandle: sessionUser.handle,
      avatarInitials: sessionUser.avatarInitials,
      rating,
      tasteScore:
        body.tasteScore !== undefined ? Number(body.tasteScore) : rating,
      portionScore:
        body.portionScore !== undefined ? Number(body.portionScore) : rating,
      valueScore:
        body.valueScore !== undefined ? Number(body.valueScore) : rating,
      spiceAccuracyScore:
        body.spiceAccuracyScore !== undefined
          ? Number(body.spiceAccuracyScore)
          : rating,
      selectedTags: Array.isArray(body.selectedTags) ? body.selectedTags : [],
      comment: String(body.comment ?? ""),
      orderedVia: body.orderedVia ?? "Dine-In",
    });

    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (err) {
    return safeErrorResponse(err, "Failed to save dish review.");
  }
}
