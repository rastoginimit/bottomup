"use client";

import React from "react";
import { Minus, Plus, Star } from "lucide-react";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { computeParadoxMetrics, formatAud } from "@/lib/domain-math";
import {
  CONSTRUCTIVE_SENTIMENT_TAGS,
  MenuItem,
  PartnerListing,
  Restaurant,
  WinBackCampaign,
} from "@/types/domain";

interface DishCardProps {
  item: MenuItem;
  restaurant: Restaurant;
  partnerListings: PartnerListing[];
  activeWinBack?: WinBackCampaign;
  cartQty: number;
  distanceKm?: number;
  onUpdateCartQty: (menuItemId: string, nextQty: number) => void;
  onInspectDish: (
    item: MenuItem,
    initialTab?: "order" | "cook" | "reviews"
  ) => void;
  onInspectVenue: (restaurant: Restaurant) => void;
  onOpenQuickRate: (item: MenuItem, restaurant: Restaurant) => void;
}

const CONSTRUCTIVE_SET = new Set<string>(CONSTRUCTIVE_SENTIMENT_TAGS);

export function DishCard({
  item,
  restaurant,
  partnerListings,
  activeWinBack,
  cartQty,
  distanceKm,
  onUpdateCartQty,
  onInspectDish,
  onInspectVenue,
  onOpenQuickRate,
}: DishCardProps) {
  const paradox = computeParadoxMetrics(
    item.dishRating,
    restaurant.venueRating
  );

  const isOutsideDirectDelivery =
    distanceKm !== null &&
    distanceKm !== undefined &&
    distanceKm > (restaurant.directDeliveryRadiusKm ?? 10);

  const appListings = partnerListings.filter(
    (pl) => pl.menuItemId === item.id && pl.platform !== "BottomUp Direct"
  );
  const candidatePrices = [
    ...appListings.map((l) => l.listedPriceAud),
    ...(restaurant.directOrderAvailable && !isOutsideDirectDelivery
      ? [item.basePriceAud]
      : []),
  ];
  const lowestListedPrice =
    candidatePrices.length > 0
      ? Math.min(...candidatePrices)
      : item.basePriceAud;

  const hasChefUpgrade = Boolean(item.recipeUpdatedAt || activeWinBack);
  const displayTags = item.topSentimentTags.slice(0, 2);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs hover:border-slate-300 hover:shadow-md transition-all">
      {/* Plate Visual (`h-40 sm:h-44`) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onInspectDish(item, "order")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onInspectDish(item, "order");
          }
        }}
        aria-label={`Inspect ${item.name} at ${restaurant.name}`}
        className="relative h-40 sm:h-44 w-full cursor-pointer overflow-hidden"
      >
        <DishPlateVisual
          illustration={item.plateIllustration}
          dishName={item.name}
          imageUrl={item.imageUrl}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {hasChefUpgrade && (
          <div className="absolute top-2.5 left-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold text-emerald-300 border border-emerald-400/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Chef Updated
            </span>
          </div>
        )}

        {distanceKm !== undefined && (
          <div className="absolute top-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-bold text-slate-800 border border-slate-200/90 shadow-2xs tabular-nums">
              📍 {distanceKm.toFixed(1)} km
            </span>
          </div>
        )}

        {paradox.delta >= 0.5 && (
          <div className="absolute bottom-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-extrabold text-emerald-200 border border-emerald-400/40 shadow-xs tabular-nums">
              ✨ +{paradox.delta.toFixed(1)}★ Gem
            </span>
          </div>
        )}

        {paradox.delta <= -0.5 && (
          <div className="absolute bottom-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-950/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-extrabold text-rose-200 border border-rose-400/40 shadow-xs tabular-nums">
              ⚠️ {paradox.delta.toFixed(1)}★ Below Venue
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5 gap-2.5 bg-white">
        <div className="space-y-1.5">
          {/* Row 1: Side-by-Side Dish ★ vs Venue ★ Badges */}
          <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
            <button
              type="button"
              onClick={() => onInspectDish(item, "reviews")}
              aria-label={`Dish rated ${item.dishRating.toFixed(1)} stars from ${
                item.reviewCount
              } reviews`}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold border cursor-pointer ${
                item.dishRating >= 4.5
                  ? "bg-amber-50 border-amber-300 text-slate-900"
                  : item.dishRating < 3.8
                  ? "bg-rose-50 border-rose-200 text-rose-900"
                  : "bg-slate-100 border-slate-200 text-slate-900"
              }`}
            >
              <span>
                🍽️ Dish {item.dishRating.toFixed(1)}★ ({item.reviewCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => onInspectVenue(restaurant)}
              aria-label={`Inspect ${restaurant.name} menu (${restaurant.venueRating.toFixed(
                1
              )} stars venue rating)`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-50 border border-slate-200/90 px-2.5 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <span>🏪 Venue {restaurant.venueRating.toFixed(1)}★</span>
            </button>
          </div>

          {/* Row 2: Dish Title */}
          <h3 className="min-w-0 truncate text-base font-bold text-slate-900 group-hover:text-orange-700 transition-colors">
            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="max-w-full truncate text-left hover:underline cursor-pointer"
            >
              {item.name}
            </button>
          </h3>

          {/* Row 3: Venue Name · Suburb */}
          <div className="flex items-center gap-1 truncate text-xs text-slate-500 tabular-nums">
            <button
              type="button"
              onClick={() => onInspectVenue(restaurant)}
              className="truncate font-semibold text-slate-700 hover:text-orange-700 hover:underline cursor-pointer"
            >
              {restaurant.name}
            </button>
            <span className="shrink-0">·</span>
            <span className="truncate">{restaurant.suburb}</span>
          </div>

          {/* Row 4: Max 2 unquoted sentiment tags + Price & Direct hint */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex min-w-0 items-center gap-1 overflow-hidden">
              {displayTags.length > 0 ? (
                displayTags.map((tag) => {
                  const isWarn = CONSTRUCTIVE_SET.has(tag);
                  return (
                    <span
                      key={tag}
                      className={`truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                        isWarn
                          ? "bg-rose-50 text-rose-800 border border-rose-200/70"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {tag}
                    </span>
                  );
                })
              ) : (
                <span className="truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {item.category}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="shrink-0 text-right text-xs font-bold text-slate-900 hover:text-orange-700 tabular-nums cursor-pointer"
            >
              <span>From {formatAud(lowestListedPrice)}</span>
              {restaurant.directOrderAvailable && !isOutsideDirectDelivery && (
                <span className="text-emerald-700"> · Direct</span>
              )}
              {restaurant.directOrderAvailable && isOutsideDirectDelivery && (
                <span className="text-amber-700"> · Direct Pickup</span>
              )}
            </button>
          </div>
        </div>

        {/* Row 5: Clean Split Action Bar */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onOpenQuickRate(item, restaurant)}
            className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:border-amber-300 hover:bg-amber-50/60 transition-colors cursor-pointer"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            <span>Rate</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="min-h-10 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              Compare
            </button>

            {cartQty > 0 ? (
              <div className="inline-flex min-h-10 items-center rounded-xl border-2 border-emerald-700 bg-emerald-50 px-1 tabular-nums">
                <button
                  type="button"
                  onClick={() => onUpdateCartQty(item.id, cartQty - 1)}
                  aria-label={`Remove one ${item.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-900 hover:bg-emerald-200/70 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-extrabold text-emerald-950">
                  {cartQty}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateCartQty(item.id, cartQty + 1)}
                  aria-label={`Add one more ${item.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-900 hover:bg-emerald-200/70 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onUpdateCartQty(item.id, 1)}
                className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-amber-300" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
