"use client";

import React, { useEffect } from "react";
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Footprints,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Split,
  Store,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { formatAud } from "@/lib/domain-math";
import {
  CartItem,
  CityFilter,
  FulfillmentMode,
  MenuItem,
  PartnerPlatform,
  Restaurant,
  SmartCartOptimizationResult,
  VenuePlatformLeg,
} from "@/types/domain";
import { DishPlateVisual } from "@/components/DishPlateVisual";

interface SmartCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCity: CityFilter;
  distanceByVenueId?: Map<string, number>;
  cartItems: CartItem[];
  fulfillmentMode: FulfillmentMode;
  onChangeFulfillmentMode: (mode: FulfillmentMode) => void;
  hasDeliveryPass: boolean;
  onToggleDeliveryPass: () => void;
  selectedStrategy: "split" | "single";
  onSelectStrategy: (strategy: "split" | "single") => void;
  selectedSinglePlatform: PartnerPlatform | null;
  onSelectSinglePlatform: (platform: PartnerPlatform) => void;
  optimization: SmartCartOptimizationResult;
  allMenuItems: MenuItem[];
  allRestaurants: Restaurant[];
  onUpdateQty: (menuItemId: string, nextQty: number) => void;
  onClearCart: () => void;
  onLoadDaalParadoxPreset: () => void;
  onLoadMixedSplitPreset: () => void;
  onProceedToHandoff: (legs: VenuePlatformLeg[], strategyTitle: string) => void;
}

export function SmartCartDrawer({
  isOpen,
  onClose,
  selectedCity,
  distanceByVenueId,
  cartItems,
  fulfillmentMode,
  onChangeFulfillmentMode,
  hasDeliveryPass,
  onToggleDeliveryPass,
  selectedStrategy,
  onSelectStrategy,
  selectedSinglePlatform,
  onSelectSinglePlatform,
  optimization,
  allMenuItems,
  allRestaurants,
  onUpdateQty,
  onClearCart,
  onLoadDaalParadoxPreset,
  onLoadMixedSplitPreset,
  onProceedToHandoff,
}: SmartCartDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const itemMap = new Map(allMenuItems.map((m) => [m.id, m]));
  const venueMap = new Map(allRestaurants.map((r) => [r.id, r]));

  // Group cart items by restaurant for crystal-clear display
  const groupedByVenue = new Map<
    string,
    { restaurant: Restaurant; rows: { item: MenuItem; quantity: number }[] }
  >();

  for (const ci of cartItems) {
    if (ci.quantity <= 0) continue;
    const item = itemMap.get(ci.menuItemId);
    if (!item) continue;
    const venue = venueMap.get(item.restaurantId);
    if (!venue) continue;
    const existing = groupedByVenue.get(venue.id) ?? {
      restaurant: venue,
      rows: [],
    };
    existing.rows.push({ item, quantity: ci.quantity });
    groupedByVenue.set(venue.id, existing);
  }

  const activeCoveringSingleOptions = optimization.singlePartnerOptions.filter(
    (o) => o.coversAllVenues
  );
  const nonCoveringSingleOptions = optimization.singlePartnerOptions.filter(
    (o) => !o.coversAllVenues
  );

  const chosenSingleOption =
    activeCoveringSingleOptions.find(
      (o) => o.platform === selectedSinglePlatform
    ) ??
    optimization.bestSinglePartner ??
    null;

  const effectiveStrategy =
    selectedStrategy === "single" && chosenSingleOption ? "single" : "split";

  const activeLegs =
    effectiveStrategy === "single" && chosenSingleOption
      ? chosenSingleOption.legs
      : optimization.splitPartnerPlan.legs;

  const activeGrandTotal =
    effectiveStrategy === "single" && chosenSingleOption
      ? chosenSingleOption.grandTotalAud
      : optimization.splitPartnerPlan.grandTotalAud;

  const activeStrategyTitle =
    effectiveStrategy === "single" && chosenSingleOption
      ? `Option A · Single-Partner (${chosenSingleOption.platform})`
      : `Option B · Cheapest Per-Venue (${optimization.splitPartnerPlan.distinctPlatforms.join(
          " + "
        )})`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-cart-drawer-title"
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-slate-800 bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Smart Multi-Partner Cart Optimizer · AUD $</span>
              </div>
              <h2
                id="smart-cart-drawer-title"
                className="mt-1 font-editorial text-2xl font-bold tracking-tight"
              >
                Compare Direct vs Delivery Apps
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Smart Cart"
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Fulfillment Mode Toggle */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Fulfillment mode"
              className="inline-flex rounded-xl bg-white/10 p-1 border border-white/15"
            >
              <button
                type="button"
                onClick={() => onChangeFulfillmentMode("Delivery")}
                aria-pressed={fulfillmentMode === "Delivery"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  fulfillmentMode === "Delivery"
                    ? "bg-amber-400 text-stone-950 shadow-2xs"
                    : "text-stone-200 hover:text-white"
                }`}
              >
                <Bike className="h-3.5 w-3.5" />
                <span>🛵 Delivery</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeFulfillmentMode("Pickup")}
                aria-pressed={fulfillmentMode === "Pickup"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  fulfillmentMode === "Pickup"
                    ? "bg-amber-400 text-stone-950 shadow-2xs"
                    : "text-stone-200 hover:text-white"
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                <span>🏃 Pickup ($0 Delivery)</span>
              </button>
            </div>

            {optimization.totalItemsCount > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="inline-flex items-center gap-1 text-xs font-medium text-stone-300 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Cart</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {optimization.totalItemsCount === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-7 text-center space-y-5 shadow-2xs">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-800">
                <ShoppingBag className="h-7 w-7" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-editorial text-xl font-bold text-stone-900">
                  Your Smart Cart is Empty
                </h3>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-stone-600">
                  Mix signature plates across multiple Sydney or Melbourne
                  restaurants. BottomUp calculates restaurant-grouped delivery
                  fees once per venue and compares{" "}
                  <strong>1-App Convenience</strong> vs{" "}
                  <strong>Split-Partner Max Savings</strong>!
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={onLoadDaalParadoxPreset}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-4 py-3 text-xs font-bold text-white shadow-xs hover:bg-orange-800 transition-colors cursor-pointer"
                >
                  <Zap className="h-4 w-4 text-amber-300" />
                  <span>
                    ⚡ Load &ldquo;Daal Paradox&rdquo; 2-Venue Feast (
                    {selectedCity === "Melbourne" ? "Melbourne" : "Sydney"})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onLoadMixedSplitPreset}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Split className="h-3.5 w-3.5 text-emerald-700" />
                  <span>
                    {selectedCity === "Melbourne"
                      ? "🔀 Load Mixed Direct + App 2-Venue Split Demo (Brunswick St + Flinders Ln)"
                      : "🔀 Load Mixed Direct + App 2-Venue Split Demo (Glebe + Oxford Moderne)"}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 1. Restaurant-Grouped Basket Items */}
              <section aria-label="Items in cart" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Your Basket ({optimization.totalItemsCount}{" "}
                    {optimization.totalItemsCount === 1 ? "item" : "items"}{" "}
                    across {optimization.venueCount}{" "}
                    {optimization.venueCount === 1 ? "venue" : "venues"})
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Delivery fee charged once per venue
                  </span>
                </div>

                {Array.from(groupedByVenue.values()).map(
                  ({ restaurant, rows }) => {
                    const venueDistKm = distanceByVenueId?.get(restaurant.id);
                    const maxDirectRadiusKm =
                      restaurant.directDeliveryRadiusKm ?? 10;
                    const isOutOfDirectZone =
                      restaurant.directOrderAvailable &&
                      fulfillmentMode === "Delivery" &&
                      venueDistKm !== undefined &&
                      venueDistKm > maxDirectRadiusKm;

                    return (
                      <div
                        key={restaurant.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Store className="h-4 w-4 text-orange-700" />
                            <span className="text-sm font-bold text-slate-900">
                              {restaurant.name}
                            </span>
                            <span className="text-xs text-slate-500">
                              ({restaurant.suburb})
                            </span>
                            {venueDistKm !== undefined && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
                                📍 {venueDistKm.toFixed(1)} km
                              </span>
                            )}
                          </div>

                          {!restaurant.directOrderAvailable ? (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                              Partner Apps Only (Direct Off)
                            </span>
                          ) : isOutOfDirectZone ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 border border-amber-300 tabular-nums">
                                Outside {maxDirectRadiusKm}km venue delivery zone (
                                {venueDistKm!.toFixed(1)}km away)
                              </span>
                              <button
                                type="button"
                                onClick={() => onChangeFulfillmentMode("Pickup")}
                                className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                Switch to Pickup ($0)
                              </button>
                            </div>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-200 tabular-nums">
                              💚 0% Direct Available (≤{maxDirectRadiusKm}km)
                            </span>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          {rows.map(({ item, quantity }) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <DishPlateVisual
                                  illustration={item.plateIllustration}
                                  dishName={item.name}
                                  imageUrl={item.imageUrl}
                                  compact
                                  className="h-12 w-14 shrink-0 rounded-lg"
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-slate-900">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    Base menu {formatAud(item.basePriceAud)} ea ·{" "}
                                    {item.dishRating.toFixed(1)}★
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <div className="inline-flex items-center rounded-xl border border-slate-200/90 bg-white">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateQty(item.id, quantity - 1)
                                    }
                                    aria-label={`Decrease ${item.name} quantity`}
                                    className="p-1.5 text-slate-700 hover:text-orange-700 cursor-pointer"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="w-6 text-center text-xs font-extrabold text-slate-900 tabular-nums">
                                    {quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateQty(item.id, quantity + 1)
                                    }
                                    aria-label={`Increase ${item.name} quantity`}
                                    className="p-1.5 text-slate-700 hover:text-orange-700 cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <span className="w-16 text-right text-xs font-bold text-slate-900 tabular-nums">
                                  {formatAud(item.basePriceAud * quantity)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                )}
              </section>

              {/* 2. Dual Strategy Optimizer Comparison */}
              <section
                aria-label="Checkout optimization strategies"
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Smart Checkout Optimizer · Choose Strategy
                  </h3>

                  {fulfillmentMode === "Delivery" && (
                    <button
                      type="button"
                      onClick={onToggleDeliveryPass}
                      aria-pressed={hasDeliveryPass}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                        hasDeliveryPass
                          ? "bg-amber-400 text-stone-950 border-amber-500"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span>
                        {hasDeliveryPass ? "✓" : "○"} Have Uber One / DashPass
                        ($0 App Delivery)?
                      </span>
                    </button>
                  )}
                </div>

                {hasDeliveryPass && fulfillmentMode === "Delivery" && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/85 p-3 text-xs text-amber-950">
                    <strong>Delivery Pass Reality Check:</strong> Even with{" "}
                    <strong>$0.00 app delivery</strong>, hidden{" "}
                    <strong>14–18% menu markups + 10–12% service fees</strong>{" "}
                    still make aggregator apps cost more than{" "}
                    <strong>0%-Commission Restaurant Direct</strong>!
                  </div>
                )}

                {/* Option B — Split-Partner Cheapest Total */}
                <div
                  onClick={() => onSelectStrategy("split")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectStrategy("split");
                    }
                  }}
                  className={`rounded-2xl border-2 p-4 transition-all cursor-pointer ${
                    effectiveStrategy === "split"
                      ? "border-emerald-600 bg-emerald-50/55 shadow-xs"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                          Option B · Cheapest Per-Venue Split
                        </span>
                        {optimization.splitPartnerPlan
                          .savingsVsHighestSingleAud > 0 && (
                          <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                            Save{" "}
                            {formatAud(
                              optimization.splitPartnerPlan
                                .savingsVsHighestSingleAud
                            )}{" "}
                            vs Highest App
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-600">
                        Routes each restaurant independently to its lowest
                        all-in platform
                        {optimization.splitPartnerPlan
                          .savingsVsBestSingleAud > 0
                          ? ` — saves an extra ${formatAud(
                              optimization.splitPartnerPlan
                                .savingsVsBestSingleAud
                            )} vs the best single-app checkout!`
                          : "."}
                      </p>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xl font-extrabold text-stone-900">
                        {formatAud(optimization.splitPartnerPlan.grandTotalAud)}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        ~{optimization.splitPartnerPlan.maxEtaMinutes}m max ETA
                      </div>
                    </div>
                  </div>

                  {/* Per-Venue Routing Pills */}
                  <div className="mt-3 space-y-1.5 border-t border-emerald-200/70 pt-3">
                    {optimization.splitPartnerPlan.legs.map((leg) => (
                      <div
                        key={leg.restaurant.id}
                        className="rounded-xl bg-white/90 px-3 py-2 text-xs border border-stone-200/80 tabular-nums space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                            <span className="font-semibold text-stone-900">
                              {leg.restaurant.name}
                            </span>
                            <span className="text-stone-400">→</span>
                            <span
                              className={`rounded-md px-2 py-0.5 font-bold ${
                                leg.isZeroCommission
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-orange-100 text-orange-900"
                              }`}
                            >
                              {leg.platform}
                            </span>
                          </div>
                          <div className="font-bold text-stone-900">
                            {formatAud(leg.legTotalAud)}
                            {leg.savedVsHighestAppAud > 0 && (
                              <span className="ml-1.5 text-[11px] font-semibold text-emerald-700">
                                (-{formatAud(leg.savedVsHighestAppAud)})
                              </span>
                            )}
                          </div>
                        </div>

                        {leg.isZeroCommission && leg.smallOrderFeeAud > 0 && (
                          <p className="text-[11px] text-amber-800">
                            Includes {formatAud(leg.smallOrderFeeAud)} small-order
                            top-up below {formatAud(leg.minBasketAud)} Direct
                            minimum (waived on Pickup).
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Option A — Single-Partner Convenience (1 App Checkout) */}
                <div
                  onClick={() => {
                    if (chosenSingleOption) {
                      onSelectStrategy("single");
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (
                      (e.key === "Enter" || e.key === " ") &&
                      chosenSingleOption
                    ) {
                      e.preventDefault();
                      onSelectStrategy("single");
                    }
                  }}
                  className={`rounded-2xl border-2 p-4 transition-all cursor-pointer ${
                    effectiveStrategy === "single"
                      ? "border-orange-700 bg-orange-50/45 shadow-xs"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-stone-900">
                        Option A · Single-Partner Convenience (1 App Checkout)
                      </div>
                      <p className="mt-0.5 text-xs text-stone-600">
                        Keep every restaurant inside one platform ecosystem for
                        a single-account checkout.
                      </p>
                    </div>

                    {chosenSingleOption && (
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-xl font-extrabold text-stone-900">
                          {formatAud(chosenSingleOption.grandTotalAud)}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          via {chosenSingleOption.platform}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Single-Platform Ranking Table */}
                  <div className="mt-3 space-y-1.5 border-t border-stone-100 pt-3">
                    {activeCoveringSingleOptions.map((opt, idx) => {
                      const isPicked =
                        chosenSingleOption?.platform === opt.platform;
                      return (
                        <button
                          key={opt.platform}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStrategy("single");
                            onSelectSinglePlatform(opt.platform);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer tabular-nums ${
                            isPicked && effectiveStrategy === "single"
                              ? "bg-orange-100/80 border border-orange-300 font-bold text-slate-900"
                              : "bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-800"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              {opt.platform}
                            </span>
                            {idx === 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-300">
                                🏆 Best 1-App Total
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-500">
                              ~{opt.maxEtaMinutes}m
                            </span>
                            <span className="font-extrabold text-slate-900">
                              {formatAud(opt.grandTotalAud)}
                            </span>
                          </div>
                        </button>
                      );
                    })}

                    {nonCoveringSingleOptions.map((opt) => (
                      <div
                        key={opt.platform}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 border border-slate-200/80"
                      >
                        <span className="font-semibold">{opt.platform}</span>
                        <span>
                          Unavailable for 1-checkout:{" "}
                          {opt.missingVenueNames.join(", ")} (Direct Off or Out of Delivery Zone)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Sticky Footer Checkout Handoff Bar */}
        {optimization.totalItemsCount > 0 && (
          <div className="border-t border-stone-200 bg-white p-4 sm:px-6 space-y-2">
            <div className="flex items-center justify-between text-xs text-stone-600 tabular-nums">
              <span>Selected: {activeStrategyTitle}</span>
              <span className="font-extrabold text-base text-stone-900">
                {formatAud(activeGrandTotal)} AUD
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                onProceedToHandoff(activeLegs, activeStrategyTitle)
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-orange-800 transition-colors cursor-pointer"
            >
              <span>
                Proceed to Order Handoff ({formatAud(activeGrandTotal)})
              </span>
              <ArrowRight className="h-4 w-4 text-amber-300" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
