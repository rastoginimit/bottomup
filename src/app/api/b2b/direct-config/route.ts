import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantOwnerSession } from "@/lib/auth";
import { updateRestaurantDirectConfig } from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";
import { UpdateDirectConfigInput } from "@/types/domain";

export async function PATCH(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "b2b:direct-config", 15, 60_000);
    await requireRestaurantOwnerSession(undefined, request);

    const body = await readBoundedJson<Partial<UpdateDirectConfigInput>>(
      request,
      12_288
    );

    if (!body.restaurantId || typeof body.restaurantId !== "string") {
      throw new ValidationError("restaurantId is required.", 400);
    }

    await requireRestaurantOwnerSession(body.restaurantId, request);

    const result = await updateRestaurantDirectConfig({
      restaurantId: body.restaurantId,
      directOrderAvailable: Boolean(body.directOrderAvailable),
      directDeliveryFlatFeeAud:
        body.directDeliveryFlatFeeAud !== undefined
          ? Number(body.directDeliveryFlatFeeAud)
          : 3.9,
      minimumDirectOrderAud:
        body.minimumDirectOrderAud !== undefined
          ? Number(body.minimumDirectOrderAud)
          : 20,
      directDeliveryRadiusKm:
        body.directDeliveryRadiusKm !== undefined
          ? Number(body.directDeliveryRadiusKm)
          : undefined,
      directOrderUrl:
        typeof body.directOrderUrl === "string"
          ? body.directOrderUrl
          : undefined,
      directPromoNote:
        typeof body.directPromoNote === "string"
          ? body.directPromoNote
          : undefined,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return safeErrorResponse(
      err,
      "Failed to update restaurant direct ordering config."
    );
  }
}
