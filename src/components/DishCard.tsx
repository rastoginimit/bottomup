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
  onUpdateCartQty,
  onInspectDish,
  onInspectVenue,
  onOpenQuickRate,
}: DishCardProps) {
  const paradox = computeParadoxMetrics(
    item.dishRating,
    restaurant.venueRating
  );

  // Determine lowest listed price across available listings (or basePriceAud)
  const itemListings = partnerListings.filter(
    (pl) => pl.menuItemId === item.id
  );
  const lowestListedPrice =
    itemListings.length > 0
      ? Math.min(...itemListings.map((l) => l.listedPriceAud))
      : item.basePriceAud;

  const hasChefUpgrade = Boolean(item.recipeUpdatedAt || activeWinBack);
  const displayTags = item.topSentimentTags.slice(0, 2);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs hover:border-stone-300 hover:shadow-md transition-all">
      {/* Plate Visual (`h-40 sm:h-44`) with max 1 bottom-right Paradox Pill + optional top-left Chef Updated dot */}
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-950/80 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold text-emerald-300 border border-emerald-400/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Chef Updated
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

      {/* Decluttered 4-Line Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5 gap-2">
        <div className="space-y-1">
          {/* Row 1: Dish Title + Hero Dish ★ Pill */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 flex-1 truncate text-base font-bold text-stone-900 group-hover:text-orange-800 transition-colors">
              <button
                type="button"
                onClick={() => onInspectDish(item, "order")}
                className="max-w-full truncate text-left hover:underline cursor-pointer"
              >
                {item.name}
              </button>
            </h3>

            <button
              type="button"
              onClick={() => onInspectDish(item, "reviews")}
              aria-label={`${item.dishRating.toFixed(1)} stars from ${
                item.reviewCount
              } reviews`}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold border tabular-nums cursor-pointer ${
                item.dishRating >= 4.5
                  ? "bg-amber-50 border-amber-300 text-stone-900"
                  : item.dishRating < 3.8
                  ? "bg-rose-50 border-rose-200 text-rose-950"
                  : "bg-stone-100 border-stone-200 text-stone-900"
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 fill-current ${
                  item.dishRating < 3.8 ? "text-rose-500" : "text-amber-500"
                }`}
              />
              <span>{item.dishRating.toFixed(1)}★</span>
              <span className="font-medium text-stone-500">
                ({item.reviewCount})
              </span>
            </button>
          </div>

          {/* Row 2: Venue Name · Suburb · Venue ★ (single clean muted line) */}
          <div className="flex items-center gap-1 truncate text-xs text-stone-500 tabular-nums">
            <button
              type="button"
              onClick={() => onInspectVenue(restaurant)}
              className="truncate font-semibold text-stone-700 hover:text-orange-800 hover:underline cursor-pointer"
            >
              {restaurant.name}
            </button>
            <span className="shrink-0">·</span>
            <span className="truncate">{restaurant.suburb}</span>
            <span className="shrink-0">·</span>
            <span className="shrink-0">
              {restaurant.venueRating.toFixed(1)}★ venue
            </span>
          </div>

          {/* Row 3: Max 2 unquoted sentiment tags + Price & Direct hint */}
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
                          ? "bg-rose-50 text-rose-800"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {tag}
                    </span>
                  );
                })
              ) : (
                <span className="truncate rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600">
                  {item.category}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="shrink-0 text-right text-xs font-bold text-stone-900 hover:text-orange-800 tabular-nums cursor-pointer"
            >
              <span>From {formatAud(lowestListedPrice)}</span>
              {restaurant.directOrderAvailable && (
                <span className="text-emerald-700"> · Direct</span>
              )}
            </button>
          </div>
        </div>

        {/* Row 4: Clean Split Action Bar (`min-h-10` / touch-friendly) */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-100">
          <button
            type="button"
            onClick={() => onOpenQuickRate(item, restaurant)}
            className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-bold text-stone-800 hover:border-amber-300 hover:bg-amber-50/70 transition-colors cursor-pointer"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            <span>Rate</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="min-h-10 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 hover:text-stone-900 transition-colors cursor-pointer"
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
                className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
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
