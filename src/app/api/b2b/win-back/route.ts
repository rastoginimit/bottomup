import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantOwnerSession } from "@/lib/auth";
import { launchWinBackCampaign } from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";
import { LaunchWinBackInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "b2b:win-back", 12, 60_000);
    await requireRestaurantOwnerSession(undefined, request);

    const body = await readBoundedJson<Partial<LaunchWinBackInput>>(
      request,
      16_384
    );

    if (
      !body.restaurantId ||
      typeof body.restaurantId !== "string" ||
      !body.menuItemId ||
      typeof body.menuItemId !== "string"
    ) {
      throw new ValidationError(
        "restaurantId and menuItemId are required.",
        400
      );
    }

    await requireRestaurantOwnerSession(body.restaurantId, request);

    const result = await launchWinBackCampaign({
      restaurantId: body.restaurantId,
      menuItemId: body.menuItemId,
      title: typeof body.title === "string" ? body.title : undefined,
      recipeUpdateChangelog: String(body.recipeUpdateChangelog ?? ""),
      voucherType:
        body.voucherType === "fixed_aud" ? "fixed_aud" : "percentage",
      voucherValue:
        body.voucherValue !== undefined ? Number(body.voucherValue) : 25,
      promoCode: String(body.promoCode ?? ""),
    });

    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (err) {
    return safeErrorResponse(err, "Failed to launch win-back campaign.");
  }
}
