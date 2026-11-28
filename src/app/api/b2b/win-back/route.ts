import { NextRequest, NextResponse } from "next/server";
import { launchWinBackCampaign } from "@/lib/db/repository";
import { LaunchWinBackInput } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<LaunchWinBackInput>;

    if (!body.restaurantId || !body.menuItemId) {
      return NextResponse.json(
        { ok: false, error: "restaurantId and menuItemId are required." },
        { status: 400 }
      );
    }

    const result = await launchWinBackCampaign({
      restaurantId: body.restaurantId,
      menuItemId: body.menuItemId,
      title: body.title,
      recipeUpdateChangelog: String(body.recipeUpdateChangelog ?? ""),
      voucherType:
        body.voucherType === "fixed_aud" ? "fixed_aud" : "percentage",
      voucherValue: Number(body.voucherValue ?? 25),
      promoCode: String(body.promoCode ?? ""),
    });

    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to launch win-back campaign.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
