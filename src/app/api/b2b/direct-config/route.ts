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

export async function PATCH(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "b2b:direct-config", 15, 60_000);
    await requireRestaurantOwnerSession(undefined, request);

    const body = await readBoundedJson<Record<string, unknown>>(
      request,
      12_288
    );

    if (!body.restaurantId || typeof body.restaurantId !== "string") {
      throw new ValidationError("restaurantId is required.", 400);
    }

    await requireRestaurantOwnerSession(body.restaurantId, request);

    let directDeliveryRadiusKm: number | undefined;
    if (
      body.directDeliveryRadiusKm !== undefined &&
      body.directDeliveryRadiusKm !== null
    ) {
      if (typeof body.directDeliveryRadiusKm === "boolean") {
        throw new ValidationError(
          "Max direct delivery radius must be a valid number between 1 and 30 km.",
          400
        );
      }
      directDeliveryRadiusKm = Number(body.directDeliveryRadiusKm);
    }

    const result = await updateRestaurantDirectConfig({
      restaurantId: body.restaurantId,
      directOrderAvailable: Boolean(body.directOrderAvailable),
      directDeliveryFlatFeeAud:
        body.directDeliveryFlatFeeAud !== undefined &&
        body.directDeliveryFlatFeeAud !== null &&
        typeof body.directDeliveryFlatFeeAud !== "boolean"
          ? Number(body.directDeliveryFlatFeeAud)
          : 3.9,
      minimumDirectOrderAud:
        body.minimumDirectOrderAud !== undefined &&
        body.minimumDirectOrderAud !== null &&
        typeof body.minimumDirectOrderAud !== "boolean"
          ? Number(body.minimumDirectOrderAud)
          : 20,
      directDeliveryRadiusKm,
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
