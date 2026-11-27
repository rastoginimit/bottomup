import { NextRequest, NextResponse } from "next/server";
import { upvoteRecipeVideo } from "@/lib/db/repository";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { recipeId?: string };

    if (!body.recipeId || typeof body.recipeId !== "string") {
      return NextResponse.json(
        { ok: false, error: "recipeId is required." },
        { status: 400 }
      );
    }

    const recipe = await upvoteRecipeVideo(body.recipeId);
    return NextResponse.json({ ok: true, recipe });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to upvote recipe.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
