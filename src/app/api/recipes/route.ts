import { NextRequest, NextResponse } from "next/server";
import { createRecipeVideo } from "@/lib/db/repository";
import { CreateRecipeVideoInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<CreateRecipeVideoInput>;

    if (!body.videoUrl || typeof body.videoUrl !== "string") {
      return NextResponse.json(
        { ok: false, error: "videoUrl is required." },
        { status: 400 }
      );
    }

    const recipe = await createRecipeVideo({
      videoUrl: body.videoUrl,
      canonicalDishSlug: String(body.canonicalDishSlug ?? "daal-makhni"),
      canonicalDishName: body.canonicalDishName,
      title: String(body.title ?? ""),
      creatorName: String(body.creatorName ?? "Local Creator"),
      creatorHandle: body.creatorHandle,
      creatorRole: body.creatorRole,
      creatorType:
        body.creatorType === "Chef" ||
        body.creatorType === "Home Cook" ||
        body.creatorType === "Foodie Creator"
          ? body.creatorType
          : "Home Cook",
      formatBadge: body.formatBadge,
      difficulty:
        body.difficulty === "Easy Weeknight" ||
        body.difficulty === "Weekend Project" ||
        body.difficulty === "Masterclass"
          ? body.difficulty
          : "Easy Weeknight",
      prepTimeMinutes: Number(body.prepTimeMinutes ?? 15),
      cookTimeMinutes: Number(body.cookTimeMinutes ?? 25),
      servings: Number(body.servings ?? 4),
      estimatedHomeCostPerServeAud: Number(
        body.estimatedHomeCostPerServeAud ?? 5.5
      ),
      hookLine: String(body.hookLine ?? ""),
      australianGrocerTip: String(body.australianGrocerTip ?? ""),
      chefSecretTip: String(body.chefSecretTip ?? ""),
      ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
      steps: Array.isArray(body.steps) ? body.steps : [],
    });

    return NextResponse.json({ ok: true, recipe }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to submit recipe video.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
