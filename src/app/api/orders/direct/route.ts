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

    const body = await readBoundedJson<Record<string, unknown>>(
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

    const hasLat = body.dinerLat !== undefined && body.dinerLat !== null;
    const hasLng = body.dinerLng !== undefined && body.dinerLng !== null;

    let dinerLat: number | undefined;
    let dinerLng: number | undefined;

    if (hasLat || hasLng) {
      if (
        !hasLat ||
        !hasLng ||
        typeof body.dinerLat === "boolean" ||
        typeof body.dinerLng === "boolean"
      ) {
        throw new ValidationError(
          "Both dinerLat (-90..90) and dinerLng (-180..180) must be provided together as finite numbers.",
          400
        );
      }
      const parsedLat = Number(body.dinerLat);
      const parsedLng = Number(body.dinerLng);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        throw new ValidationError(
          "dinerLat must be between -90 and 90, and dinerLng must be between -180 and 180.",
          400
        );
      }
      dinerLat = parsedLat;
      dinerLng = parsedLng;
    }

    const orderPayload: CreateDirectOrderInput = {
      restaurantId: body.restaurantId,
      customerName: providedCustomerName || sessionUser.displayName,
      fulfillmentMode,
      items: Array.isArray(body.items)
        ? (body.items as CreateDirectOrderInput["items"])
        : [],
      dinerLat,
      dinerLng,
    };

    const order = await createDirectOrder(orderPayload);

    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch (err) {
    return safeErrorResponse(err, "Failed to place direct order.");
  }
}
