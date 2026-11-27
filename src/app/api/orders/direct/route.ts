import { NextRequest, NextResponse } from "next/server";
import { createDirectOrder } from "@/lib/db/repository";
import { CreateDirectOrderInput, FulfillmentMode } from "@/types/domain";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<CreateDirectOrderInput>;

    if (!body.restaurantId || typeof body.restaurantId !== "string") {
      return NextResponse.json(
        { ok: false, error: "restaurantId is required." },
        { status: 400 }
      );
    }

    const fulfillmentMode: FulfillmentMode =
      body.fulfillmentMode === "Pickup" ? "Pickup" : "Delivery";

    const order = await createDirectOrder({
      restaurantId: body.restaurantId,
      customerName: String(body.customerName ?? "Local Diner"),
      fulfillmentMode,
      items: Array.isArray(body.items) ? body.items : [],
    });

    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to place direct order.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
