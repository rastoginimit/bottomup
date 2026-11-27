import { NextRequest, NextResponse } from "next/server";
import { createDishReview } from "@/lib/db/repository";
import { CreateReviewInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<CreateReviewInput>;

    if (!body.menuItemId || typeof body.menuItemId !== "string") {
      return NextResponse.json(
        { ok: false, error: "menuItemId is required." },
        { status: 400 }
      );
    }

    const result = await createDishReview({
      menuItemId: body.menuItemId,
      reviewerName: String(body.reviewerName ?? "Local Foodie"),
      rating: Number(body.rating ?? 5),
      tasteScore: Number(body.tasteScore ?? body.rating ?? 5),
      portionScore: Number(body.portionScore ?? body.rating ?? 5),
      valueScore: Number(body.valueScore ?? body.rating ?? 5),
      spiceAccuracyScore: Number(body.spiceAccuracyScore ?? body.rating ?? 5),
      selectedTags: Array.isArray(body.selectedTags) ? body.selectedTags : [],
      comment: String(body.comment ?? ""),
      orderedVia: body.orderedVia ?? "Dine-In",
    });

    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save dish review.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
