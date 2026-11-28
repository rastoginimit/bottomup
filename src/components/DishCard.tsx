"use client";

import React from "react";
import {
  Film,
  Flame,
  MapPin,
  MessageSquarePlus,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
} from "lucide-react";
import { getDishCardPriceSummary } from "@/lib/cart-optimizer";
import { computeParadoxMetrics, formatAud } from "@/lib/domain-math";
import {
  CONSTRUCTIVE_SENTIMENT_TAGS,
  MenuItem,
  PartnerListing,
  Restaurant,
  WinBackCampaign,
} from "@/types/domain";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { ParadoxBadge } from "@/components/ParadoxBadge";

interface DishCardProps {
  item: MenuItem;
  restaurant: Restaurant;
  venueTopDish?: MenuItem;
  partnerListings: PartnerListing[];
  recipeSummary?: { count: number; minHomeCostAud: number };
  activeWinBack?: WinBackCampaign;
  cartQty: number;
  onUpdateCartQty: (menuItemId: string, nextQty: number) => void;
  onInspectDish: (
    item: MenuItem,
    initialTab?: "order" | "cook" | "reviews"
  ) => void;
  onInspectVenue: (restaurant: Restaurant) => void;
}

const CONSTRUCTIVE_SET = new Set<string>(CONSTRUCTIVE_SENTIMENT_TAGS);

export function DishCard({
  item,
  restaurant,
  venueTopDish,
  partnerListings,
  recipeSummary,
  activeWinBack,
  cartQty,
  onUpdateCartQty,
  onInspectDish,
  onInspectVenue,
}: DishCardProps) {
  const paradox = computeParadoxMetrics(
    item.dishRating,
    restaurant.venueRating
  );

  const priceSummary = getDishCardPriceSummary(
    item,
    restaurant,
    partnerListings
  );

  const subScores = [
    { label: "Taste", value: item.tasteAvg },
    { label: "Portion", value: item.portionAvg },
    { label: "Value", value: item.valueAvg },
    { label: "Spice", value: item.spiceAccuracyAvg },
  ];

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs hover:shadow-md hover:border-stone-300 transition-all">
      {/* Plate Header */}
      <div className="relative h-40 w-full">
        <DishPlateVisual
          illustration={item.plateIllustration}
          dishName={item.name}
          imageUrl={item.imageUrl}
          className="h-full w-full"
        />

        {/* Top-left Suburb */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-stone-950/75 backdrop-blur-xs px-2.5 py-1 text-[11px] font-medium text-stone-100 border border-white/15">
            <MapPin className="h-3 w-3 text-amber-400" aria-hidden="true" />
            {restaurant.suburb}, {restaurant.state}
          </span>
        </div>

        {/* Top-right Base Price AUD */}
        <div className="absolute top-3 right-3">
          <span className="inline-flex items-center rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-1 text-xs font-bold text-stone-900 shadow-xs tabular-nums border border-stone-200">
            {formatAud(item.basePriceAud)}
          </span>
        </div>

        {/* Bottom-right Paradox Badge */}
        <div className="absolute bottom-2.5 right-3">
          <ParadoxBadge paradox={paradox} size="sm" />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Dish Rating vs Venue Rating Strip */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-800">
              {item.canonicalDishName} · {item.category}
            </p>
            <h3 className="mt-0.5 text-lg font-bold leading-snug text-stone-900 group-hover:text-orange-800 transition-colors">
              <button
                type="button"
                onClick={() => onInspectDish(item)}
                className="text-left hover:underline cursor-pointer"
              >
                {item.name}
              </button>
            </h3>
          </div>

          {/* Hero Dish Score Block */}
          <div className="flex flex-col items-end shrink-0">
            <div
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 border tabular-nums ${
                item.dishRating >= 4.5
                  ? "bg-amber-50/90 border-amber-300 text-stone-900"
                  : item.dishRating < 3.8
                  ? "bg-rose-50/80 border-rose-200 text-rose-950"
                  : "bg-stone-100 border-stone-200 text-stone-900"
              }`}
            >
              <Star
                className={`h-4 w-4 fill-current ${
                  item.dishRating >= 4.5
                    ? "text-amber-500"
                    : item.dishRating < 3.8
                    ? "text-rose-500"
                    : "text-amber-500"
                }`}
                aria-hidden="true"
              />
              <span className="text-base font-extrabold">
                {item.dishRating.toFixed(1)}
              </span>
              <span className="text-[11px] font-medium text-stone-500">
                Dish
              </span>
            </div>
            <span className="mt-1 text-[11px] text-stone-500 tabular-nums">
              {item.reviewCount} {item.reviewCount === 1 ? "review" : "reviews"}
            </span>
          </div>
        </div>

        {/* Venue Link & Venue Avg Pill */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3 py-2 border border-stone-200/80">
          <button
            type="button"
            onClick={() => onInspectVenue(restaurant)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 hover:text-orange-800 transition-colors cursor-pointer"
          >
            <Store className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
            <span className="truncate max-w-[175px]">{restaurant.name}</span>
            <span className="text-[11px] font-normal text-orange-700 underline-offset-2 hover:underline">
              Full Menu →
            </span>
          </button>

          <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600 border border-stone-200 tabular-nums">
            Venue {restaurant.venueRating.toFixed(1)}★
          </span>
        </div>

        {/* Verified Chef Recipe Upgrade & Win-Back Trust Callout */}
        {(item.recipeUpdatedAt || activeWinBack) && (
          <button
            type="button"
            onClick={() => onInspectDish(item, "reviews")}
            className="mt-2 flex items-center justify-between gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-left text-[11px] font-bold text-emerald-950 hover:bg-emerald-100/80 transition-colors cursor-pointer tabular-nums"
          >
            <span className="inline-flex items-center gap-1 truncate">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span className="truncate">
                ✨ Chef Updated Recipe
                {activeWinBack
                  ? ` · ${
                      activeWinBack.voucherType === "fixed_aud"
                        ? `$${activeWinBack.voucherValue.toFixed(0)} OFF`
                        : `${activeWinBack.voucherValue}% OFF`
                    } (${activeWinBack.promoCode})`
                  : ""}
              </span>
            </span>
            <span className="shrink-0 underline text-[10px]">Details →</span>
          </button>
        )}

        {/* Overhyped Trap Context Callout explaining WHY the venue rating is high */}
        {paradox.badgeType === "overhyped-trap" &&
          venueTopDish &&
          venueTopDish.id !== item.id && (
            <button
              type="button"
              onClick={() => onInspectDish(venueTopDish)}
              className="mt-2 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-rose-900 hover:bg-rose-100/70 transition-colors cursor-pointer tabular-nums"
            >
              💡 Venue famed for{" "}
              <strong>
                {venueTopDish.dishRating.toFixed(1)}★ {venueTopDish.name}
              </strong>{" "}
              — skip this dish →
            </button>
          )}

        {/* Partner Price Range / Direct Savings Pill */}
        <button
          type="button"
          onClick={() => onInspectDish(item, "order")}
          className={`mt-2 flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer tabular-nums ${
            priceSummary.hasDirect
              ? "bg-emerald-50/65 text-emerald-900 border-emerald-200 hover:bg-emerald-100/70"
              : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
          }`}
        >
          <span className="inline-flex items-center gap-1 truncate">
            <Tag className="h-3 w-3 shrink-0" />
            <span className="truncate">{priceSummary.pillText}</span>
          </span>
          <span className="shrink-0 underline text-[10px]">Compare →</span>
        </button>

        {/* Cook vs Order Quick-Jump Pill */}
        {recipeSummary && recipeSummary.count > 0 && (
          <button
            type="button"
            onClick={() => onInspectDish(item, "cook")}
            className="mt-1.5 flex items-center justify-between gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100/75 transition-colors cursor-pointer tabular-nums"
          >
            <span className="inline-flex items-center gap-1 truncate">
              <Film className="h-3 w-3 shrink-0 text-orange-700" />
              <span className="truncate">
                🎬 {recipeSummary.count}{" "}
                {recipeSummary.count === 1 ? "Recipe" : "Recipes"} · Home ~
                {formatAud(recipeSummary.minHomeCostAud)}/serve
              </span>
            </span>
            <span className="shrink-0 underline text-[10px]">Cook vs Order →</span>
          </button>
        )}

        {/* Description */}
        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-stone-600">
          {item.description}
        </p>

        {/* 4-Dimension Sub-score Strip */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-stone-50 p-2.5 border border-stone-200/70">
          {subScores.map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-[10px] font-medium uppercase tracking-wide text-stone-500">
                {s.label}
              </div>
              <div className="mt-0.5 text-xs font-bold text-stone-900 tabular-nums">
                {s.value.toFixed(1)}
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className={`h-full rounded-full ${
                    s.value >= 4.4
                      ? "bg-emerald-600"
                      : s.value < 3.5
                      ? "bg-rose-500"
                      : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.min(100, (s.value / 5) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Dietary, Spice & Sentiment Tags */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {item.spiceLevel > 0 && (
            <span
              title={`Spice level: ${item.spiceLevel} of 3`}
              className="inline-flex items-center gap-0.5 rounded-md bg-orange-50 px-1.5 py-0.5 text-[11px] font-medium text-orange-800 border border-orange-200/80"
            >
              {Array.from({ length: item.spiceLevel }).map((_, i) => (
                <Flame
                  key={i}
                  className="h-3 w-3 fill-orange-500 text-orange-600"
                  aria-hidden="true"
                />
              ))}
            </span>
          )}

          {item.dietaryTags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700"
            >
              {tag}
            </span>
          ))}

          {item.topSentimentTags.slice(0, 2).map((tag) => {
            const isWarn = CONSTRUCTIVE_SET.has(tag);
            return (
              <span
                key={tag}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                  isWarn
                    ? "bg-rose-50 text-rose-800 border-rose-200"
                    : "bg-emerald-50/70 text-emerald-900 border-emerald-200"
                }`}
              >
                “{tag}”
              </span>
            );
          })}
        </div>

        {/* Card Footer CTAs: Review + Smart Cart Stepper */}
        <div className="mt-auto pt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onInspectDish(item)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-stone-900 px-3 py-2.5 text-xs font-semibold text-white hover:bg-orange-800 transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-amber-300" />
            <span>Reviews & Prices</span>
          </button>

          {cartQty > 0 ? (
            <div className="inline-flex items-center rounded-xl border-2 border-emerald-700 bg-emerald-50 px-1 py-1 tabular-nums">
              <button
                type="button"
                onClick={() => onUpdateCartQty(item.id, cartQty - 1)}
                aria-label={`Remove one ${item.name} from Smart Cart`}
                className="rounded-lg p-1.5 text-emerald-900 hover:bg-emerald-200/70 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-6 text-center text-xs font-extrabold text-emerald-950">
                {cartQty}
              </span>
              <button
                type="button"
                onClick={() => onUpdateCartQty(item.id, cartQty + 1)}
                aria-label={`Add one more ${item.name} to Smart Cart`}
                className="rounded-lg p-1.5 text-emerald-900 hover:bg-emerald-200/70 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onUpdateCartQty(item.id, 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2.5 text-xs font-bold text-orange-950 hover:bg-orange-100 transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-orange-700" />
              <span>+ Cart</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
