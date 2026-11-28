import { NextRequest, NextResponse } from "next/server";
import { requireDinerSession } from "@/lib/auth";
import { createRecipeVideo } from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";
import { CreateRecipeVideoInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "recipes:create", 10, 60_000);
    const sessionUser = await requireDinerSession(request);

    const body = await readBoundedJson<Partial<CreateRecipeVideoInput>>(
      request,
      24_576
    );

    if (!body.videoUrl || typeof body.videoUrl !== "string") {
      throw new ValidationError("videoUrl is required.", 400);
    }

    const providedCreatorName =
      typeof body.creatorName === "string" ? body.creatorName.trim() : "";
    const providedCreatorHandle =
      typeof body.creatorHandle === "string" ? body.creatorHandle.trim() : "";

    const recipe = await createRecipeVideo({
      videoUrl: body.videoUrl,
      canonicalDishSlug: String(body.canonicalDishSlug ?? "daal-makhni"),
      canonicalDishName: body.canonicalDishName,
      title: String(body.title ?? ""),
      creatorName: providedCreatorName || sessionUser.displayName,
      creatorHandle: providedCreatorHandle || sessionUser.handle,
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
      prepTimeMinutes:
        body.prepTimeMinutes !== undefined ? Number(body.prepTimeMinutes) : 15,
      cookTimeMinutes:
        body.cookTimeMinutes !== undefined ? Number(body.cookTimeMinutes) : 25,
      servings: body.servings !== undefined ? Number(body.servings) : 4,
      estimatedHomeCostPerServeAud:
        body.estimatedHomeCostPerServeAud !== undefined
          ? Number(body.estimatedHomeCostPerServeAud)
          : 5.5,
      hookLine: String(body.hookLine ?? ""),
      australianGrocerTip: String(body.australianGrocerTip ?? ""),
      chefSecretTip: String(body.chefSecretTip ?? ""),
      ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
      steps: Array.isArray(body.steps) ? body.steps : [],
    });

    return NextResponse.json({ ok: true, recipe }, { status: 201 });
  } catch (err) {
    return safeErrorResponse(err, "Failed to submit recipe video.");
  }
}
