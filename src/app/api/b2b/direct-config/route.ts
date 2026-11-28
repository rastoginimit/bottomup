import { NextRequest, NextResponse } from "next/server";
import { updateRestaurantDirectConfig } from "@/lib/db/repository";
import { UpdateDirectConfigInput } from "@/types/domain";

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<UpdateDirectConfigInput>;

    if (!body.restaurantId || typeof body.restaurantId !== "string") {
      return NextResponse.json(
        { ok: false, error: "restaurantId is required." },
        { status: 400 }
      );
    }

    const result = await updateRestaurantDirectConfig({
      restaurantId: body.restaurantId,
      directOrderAvailable: Boolean(body.directOrderAvailable),
      directDeliveryFlatFeeAud: Number(body.directDeliveryFlatFeeAud ?? 3.9),
      minimumDirectOrderAud: Number(body.minimumDirectOrderAud ?? 20),
      directOrderUrl: body.directOrderUrl,
      directPromoNote: body.directPromoNote,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to update restaurant direct ordering config.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
