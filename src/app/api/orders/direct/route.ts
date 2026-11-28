import { NextRequest, NextResponse } from "next/server";
import { requireDinerSession } from "@/lib/auth";
import { createDirectOrder } from "@/lib/db/repository";
import {
  enforceRateLimit,
  readBoundedJson,
  safeErrorResponse,
  ValidationError,
  verifySameOrigin,
} from "@/lib/security";
import { CreateDirectOrderInput, FulfillmentMode } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    enforceRateLimit(request, "orders:direct", 12, 60_000);
    const sessionUser = await requireDinerSession(request);

    const body = await readBoundedJson<Partial<CreateDirectOrderInput>>(
      request,
      16_384
    );

    if (!body.restaurantId || typeof body.restaurantId !== "string") {
      throw new ValidationError("restaurantId is required.", 400);
    }

    const fulfillmentMode: FulfillmentMode =
      body.fulfillmentMode === "Pickup" ? "Pickup" : "Delivery";

    const providedCustomerName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";

    const order = await createDirectOrder({
      restaurantId: body.restaurantId,
      customerName: providedCustomerName || sessionUser.displayName,
      fulfillmentMode,
      items: Array.isArray(body.items) ? body.items : [],
    });

    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch (err) {
    return safeErrorResponse(err, "Failed to place direct order.");
  }
}
