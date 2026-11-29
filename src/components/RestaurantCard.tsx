"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Clock,
  Crosshair,
  MapPin,
  Star,
} from "lucide-react";
import { computeParadoxMetrics, formatAud } from "@/lib/domain-math";
import { isSafeDishImageUrl } from "@/lib/url-safety";
import { MenuItem, Restaurant } from "@/types/domain";
import { ParadoxBadge } from "@/components/ParadoxBadge";

interface RestaurantCardProps {
  restaurant: Restaurant;
  menuItems: MenuItem[];
  highlightedDish?: MenuItem;
  distanceKm?: number;
  onInspectVenue: (restaurant: Restaurant) => void;
  onInspectDish: (item: MenuItem) => void;
}

export function RestaurantCard({
  restaurant,
  menuItems,
  highlightedDish,
  distanceKm,
  onInspectVenue,
  onInspectDish,
}: RestaurantCardProps) {
  const [failedHeroUrl, setFailedHeroUrl] = useState<string | null>(null);
  const heroUrl = restaurant.heroImageUrl;
  const showHeroPhoto = Boolean(
    heroUrl && isSafeDishImageUrl(heroUrl) && failedHeroUrl !== heroUrl
  );

  const sortedByRating = [...menuItems].sort(
    (a, b) => b.dishRating - a.dishRating
  );
  const topDish = sortedByRating[0];
  const lowestDish = sortedByRating[sortedByRating.length - 1];

  const lowestParadox = lowestDish
    ? computeParadoxMetrics(lowestDish.dishRating, restaurant.venueRating)
    : null;

  const highlightedParadox = highlightedDish
    ? computeParadoxMetrics(highlightedDish.dishRating, restaurant.venueRating)
    : null;

  const hiddenGemCount = menuItems.filter(
    (m) =>
      computeParadoxMetrics(m.dishRating, restaurant.venueRating).badgeType ===
      "hidden-gem"
  ).length;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs hover:border-slate-300 hover:shadow-md transition-all">
      {/* Venue Hero Photo Banner with graceful onError fallback to heroGradient */}
      <div
        onClick={() => onInspectVenue(restaurant)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onInspectVenue(restaurant);
          }
        }}
        className={`relative min-h-44 overflow-hidden bg-gradient-to-br ${restaurant.heroGradient} p-5 text-white flex flex-col justify-between cursor-pointer`}
      >
        {showHeroPhoto && heroUrl && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroUrl}
              alt={restaurant.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedHeroUrl(heroUrl)}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/35" />
          </>
        )}

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-amber-300">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {restaurant.suburb}, {restaurant.city} {restaurant.postcode}
              </span>
              <span>·</span>
              <span>{"$".repeat(restaurant.priceTier)}</span>
              {distanceKm !== undefined && (
                <span className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-900 tabular-nums">
                  📍 {distanceKm.toFixed(1)} km
                </span>
              )}
            </div>
            <h3 className="mt-1 font-editorial text-xl font-bold tracking-tight text-white drop-shadow-xs">
              {restaurant.name}
            </h3>
          </div>

          <div className="rounded-xl bg-slate-950/65 backdrop-blur-xs px-3 py-1.5 text-right border border-white/20 tabular-nums shrink-0">
            <div className="inline-flex items-center gap-1 text-base font-extrabold text-white">
              <Star
                className="h-4 w-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              {restaurant.venueRating.toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-200">
              Venue ({restaurant.venueReviewCount})
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5">
          {restaurant.cuisineTypes.map((c) => (
            <span
              key={c}
              className="rounded-full bg-black/45 backdrop-blur-xs px-2.5 py-0.5 text-[11px] text-slate-100 border border-white/15"
            >
              {c}
            </span>
          ))}
          {hiddenGemCount > 0 && (
            <span className="rounded-full bg-emerald-500/30 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100 border border-emerald-400/50">
              ✨ {hiddenGemCount} Hidden Gem{" "}
              {hiddenGemCount > 1 ? "Plates" : "Plate"}
            </span>
          )}
          {restaurant.directOrderAvailable ? (
            <span className="rounded-full bg-emerald-950/75 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 border border-emerald-400/40 tabular-nums">
              💚 0% Direct (≤{restaurant.directDeliveryRadiusKm ?? 10}km)
            </span>
          ) : (
            <span className="rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] text-slate-200 border border-white/15">
              Apps Only
            </span>
          )}
        </div>
      </div>

      {/* Editorial Story + Menu Intelligence Preview */}
      <div className="flex flex-1 flex-col p-5 bg-white">
        {/* Craving / Search Match Spotlight */}
        {highlightedDish && highlightedParadox && (
          <button
            type="button"
            onClick={() => onInspectDish(highlightedDish)}
            className="mb-3.5 flex w-full flex-col gap-1.5 rounded-xl border-2 border-orange-300 bg-orange-50/75 p-3 text-left hover:bg-orange-100/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-orange-900">
                <Crosshair className="h-3 w-3 text-orange-700" />
                Matched Dish Rank
              </span>
              <ParadoxBadge paradox={highlightedParadox} size="sm" />
            </div>
            <div className="flex items-center justify-between gap-2 tabular-nums">
              <span className="truncate text-xs font-bold text-slate-900">
                {highlightedDish.name} ·{" "}
                {formatAud(highlightedDish.basePriceAud)}
              </span>
              <span className="shrink-0 rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-extrabold text-white">
                {highlightedDish.dishRating.toFixed(1)}★
              </span>
            </div>
          </button>
        )}

        <p className="text-xs leading-relaxed text-slate-600">
          {restaurant.signatureStory}
        </p>

        <div className="mt-4 space-y-2">
          {topDish && (
            <button
              type="button"
              onClick={() => onInspectDish(topDish)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-left hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  <Award className="h-3 w-3" aria-hidden="true" />
                  Best Plate to Order
                </div>
                <div className="truncate text-xs font-semibold text-slate-900">
                  {topDish.name} · {formatAud(topDish.basePriceAud)}
                </div>
              </div>
              <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-emerald-800 border border-emerald-200 tabular-nums">
                {topDish.dishRating.toFixed(1)}★
              </span>
            </button>
          )}

          {lowestDish &&
            lowestDish.id !== topDish?.id &&
            lowestParadox &&
            lowestParadox.delta <= -0.4 && (
              <button
                type="button"
                onClick={() => onInspectDish(lowestDish)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-left hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-800">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    Trails Venue Average ({lowestParadox.shortDeltaText})
                  </div>
                  <div className="truncate text-xs font-semibold text-slate-900">
                    {lowestDish.name} · {formatAud(lowestDish.basePriceAud)}
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-rose-800 border border-rose-200 tabular-nums">
                  {lowestDish.dishRating.toFixed(1)}★
                </span>
              </button>
            )}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />~
            {restaurant.prepTimeMinutes} mins · {menuItems.length} rated dishes
          </span>

          <button
            type="button"
            onClick={() => onInspectVenue(restaurant)}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 transition-colors cursor-pointer"
          >
            <span>Inspect Full Menu</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
