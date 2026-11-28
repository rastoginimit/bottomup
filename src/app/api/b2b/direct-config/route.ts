import { NextRequest, NextResponse } from "next/server";
import { updateRestaurantDirectConfig } from "@/lib/db/repository";
import {
  authorizeB2BMutation,
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
} from "@/lib/security";
import { UpdateDirectConfigInput } from "@/types/domain";

export async function PATCH(request: NextRequest) {
  try {
    authorizeB2BMutation(request);
    enforceRateLimit(request, "b2b:direct-config", 15, 60_000);

    const body = await readBoundedJson<Partial<UpdateDirectConfigInput>>(
      request,
      12_288
    );

    if (!body.restaurantId || typeof body.restaurantId !== "string") {
      throw new ValidationError("restaurantId is required.", 400);
    }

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
