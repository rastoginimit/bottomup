"use client";

import React, { useMemo, useRef } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Star,
} from "lucide-react";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { computeParadoxMetrics, formatAud } from "@/lib/domain-math";
import {
  FulfillmentMode,
  MenuItem,
  PartnerListing,
  Restaurant,
  WinBackCampaign,
} from "@/types/domain";

const MOST_SEARCHED_CANONICAL_SLUGS = [
  "daal-makhni",
  "butter-chicken",
  "curry-laksa",
  "chicken-parmigiana",
  "birria-tacos",
  "garlic-cheese-naan",
] as const;

interface CarouselEntry {
  item: MenuItem;
  restaurant: Restaurant;
  compareAllCount?: number;
}

interface CarouselDishCardProps {
  entry: CarouselEntry;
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
  onCompareCanonicalDish?: (canonicalDishName: string) => void;
}

export function CarouselDishCard({
  entry,
  partnerListings,
  activeWinBack,
  cartQty,
  distanceKm,
  onUpdateCartQty,
  onInspectDish,
  onInspectVenue,
  onOpenQuickRate,
  onCompareCanonicalDish,
}: CarouselDishCardProps) {
  const { item, restaurant, compareAllCount } = entry;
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

  return (
    <article className="group flex w-[278px] sm:w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs hover:border-slate-300 hover:shadow-md transition-all">
      {/* Photo Banner */}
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
        className="relative h-36 w-full cursor-pointer overflow-hidden"
      >
        <DishPlateVisual
          illustration={item.plateIllustration}
          dishName={item.name}
          imageUrl={item.imageUrl}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {hasChefUpgrade && (
          <div className="absolute top-2.5 left-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Chef Updated
            </span>
          </div>
        )}

        {distanceKm !== undefined && (
          <div className="absolute top-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-xs px-2 py-0.5 text-[11px] font-bold text-slate-800 border border-slate-200/90 shadow-2xs tabular-nums">
              📍 {distanceKm.toFixed(1)} km
            </span>
          </div>
        )}

        {paradox.delta >= 0.5 && (
          <div className="absolute bottom-2 right-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/90 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200 border border-emerald-400/40 shadow-xs tabular-nums">
              ✨ +{paradox.delta.toFixed(1)}★ Gem
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3 gap-2">
        <div className="space-y-1.5">
          {/* Unmistakable Side-by-Side Dish ★ vs Venue ★ Pills */}
          <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
            <button
              type="button"
              onClick={() => onInspectDish(item, "reviews")}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold border cursor-pointer ${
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
              className="inline-flex items-center gap-1 rounded-full bg-slate-50 border border-slate-200/90 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <span>🏪 Venue {restaurant.venueRating.toFixed(1)}★</span>
            </button>
          </div>

          <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-orange-700 transition-colors">
            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="max-w-full truncate text-left hover:underline cursor-pointer"
            >
              {item.name}
            </button>
          </h3>

          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
            <button
              type="button"
              onClick={() => onInspectVenue(restaurant)}
              className="truncate font-semibold text-slate-700 hover:text-orange-700 hover:underline cursor-pointer"
            >
              {restaurant.name} · {restaurant.suburb}
            </button>

            <span className="shrink-0 font-bold text-slate-900">
              {formatAud(lowestListedPrice)}
              {restaurant.directOrderAvailable && !isOutsideDirectDelivery && (
                <span className="text-emerald-700"> · Direct</span>
              )}
              {restaurant.directOrderAvailable && isOutsideDirectDelivery && (
                <span className="text-amber-700"> · Direct Pickup</span>
              )}
            </span>
          </div>

          {compareAllCount !== undefined && onCompareCanonicalDish && (
            <button
              type="button"
              onClick={() => onCompareCanonicalDish(item.canonicalDishName)}
              className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-bold text-orange-700 hover:text-orange-900 hover:underline cursor-pointer"
            >
              <span>
                Compare all {compareAllCount} {item.canonicalDishName}
              </span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Action Row */}
        <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onOpenQuickRate(item, restaurant)}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-amber-300 hover:bg-amber-50/60 transition-colors cursor-pointer"
          >
            <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
            <span>Rate</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onInspectDish(item, "order")}
              className="min-h-9 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              Compare
            </button>

            {cartQty > 0 ? (
              <div className="inline-flex min-h-9 items-center rounded-xl border-2 border-emerald-700 bg-emerald-50 px-1 tabular-nums">
                <button
                  type="button"
                  onClick={() => onUpdateCartQty(item.id, cartQty - 1)}
                  aria-label={`Remove one ${item.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-900 hover:bg-emerald-200/70 cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center text-xs font-extrabold text-emerald-950">
                  {cartQty}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateCartQty(item.id, cartQty + 1)}
                  aria-label={`Add one more ${item.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-900 hover:bg-emerald-200/70 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onUpdateCartQty(item.id, 1)}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3 text-amber-300" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function CarouselRail({
  title,
  subtitle,
  entries,
  partnerListings,
  activeWinBackByDishId,
  cartQtyMap,
  distanceByVenueId,
  onUpdateCartQty,
  onInspectDish,
  onInspectVenue,
  onOpenQuickRate,
  onCompareCanonicalDish,
}: {
  title: string;
  subtitle: string;
  entries: CarouselEntry[];
  partnerListings: PartnerListing[];
  activeWinBackByDishId: Map<string, WinBackCampaign>;
  cartQtyMap: Map<string, number>;
  distanceByVenueId: Map<string, number>;
  onUpdateCartQty: (menuItemId: string, nextQty: number) => void;
  onInspectDish: (
    item: MenuItem,
    initialTab?: "order" | "cook" | "reviews"
  ) => void;
  onInspectVenue: (restaurant: Restaurant) => void;
  onOpenQuickRate: (item: MenuItem, restaurant: Restaurant) => void;
  onCompareCanonicalDish?: (canonicalDishName: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (entries.length === 0) return null;

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <section aria-label={title} className="space-y-2.5">
      <div className="flex items-end justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <h2 className="truncate font-editorial text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {title}
          </h2>
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
        </div>

        <div className="hidden sm:flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => scrollByAmount(-320)}
            aria-label={`Scroll ${title} left`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(320)}
            aria-label={`Scroll ${title} right`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
      >
        {entries.map((entry) => (
          <CarouselDishCard
            key={entry.item.id}
            entry={entry}
            partnerListings={partnerListings}
            activeWinBack={activeWinBackByDishId.get(entry.item.id)}
            cartQty={cartQtyMap.get(entry.item.id) ?? 0}
            distanceKm={distanceByVenueId.get(entry.restaurant.id)}
            onUpdateCartQty={onUpdateCartQty}
            onInspectDish={onInspectDish}
            onInspectVenue={onInspectVenue}
            onOpenQuickRate={onOpenQuickRate}
            onCompareCanonicalDish={onCompareCanonicalDish}
          />
        ))}
      </div>
    </section>
  );
}

interface DiscoveryCarouselsProps {
  scopedDishes: MenuItem[];
  restaurantMap: Map<string, Restaurant>;
  partnerListings: PartnerListing[];
  activeWinBackByDishId: Map<string, WinBackCampaign>;
  cartQtyMap: Map<string, number>;
  distanceByVenueId: Map<string, number>;
  fulfillmentMode: FulfillmentMode;
  onUpdateCartQty: (menuItemId: string, nextQty: number) => void;
  onInspectDish: (
    item: MenuItem,
    initialTab?: "order" | "cook" | "reviews"
  ) => void;
  onInspectVenue: (restaurant: Restaurant) => void;
  onOpenQuickRate: (item: MenuItem, restaurant: Restaurant) => void;
  onCompareCanonicalDish: (canonicalDishName: string) => void;
}

export function DiscoveryCarousels({
  scopedDishes,
  restaurantMap,
  partnerListings,
  activeWinBackByDishId,
  cartQtyMap,
  distanceByVenueId,
  fulfillmentMode,
  onUpdateCartQty,
  onInspectDish,
  onInspectVenue,
  onOpenQuickRate,
  onCompareCanonicalDish,
}: DiscoveryCarouselsProps) {
  const featuredEntries = useMemo<CarouselEntry[]>(() => {
    return scopedDishes
      .filter(
        (item) =>
          Boolean(item.isFeatured) ||
          Boolean(item.recipeUpdatedAt) ||
          activeWinBackByDishId.has(item.id)
      )
      .map((item) => {
        const restaurant = restaurantMap.get(item.restaurantId);
        return restaurant ? { item, restaurant } : null;
      })
      .filter((x): x is CarouselEntry => x !== null)
      .sort((a, b) => b.item.dishRating - a.item.dishRating);
  }, [scopedDishes, restaurantMap, activeWinBackByDishId]);

  const mostSearchedEntries = useMemo<CarouselEntry[]>(() => {
    const out: CarouselEntry[] = [];
    for (const slug of MOST_SEARCHED_CANONICAL_SLUGS) {
      const peers = scopedDishes
        .filter((d) => d.canonicalDishSlug === slug)
        .sort((a, b) => {
          if (b.dishRating !== a.dishRating) return b.dishRating - a.dishRating;
          return a.basePriceAud - b.basePriceAud;
        });
      if (peers.length === 0) continue;
      const best = peers[0];
      const restaurant = restaurantMap.get(best.restaurantId);
      if (!restaurant) continue;
      out.push({
        item: best,
        restaurant,
        compareAllCount: peers.length,
      });
    }
    return out;
  }, [scopedDishes, restaurantMap]);

  const hiddenGemEntries = useMemo<CarouselEntry[]>(() => {
    return scopedDishes
      .map((item) => {
        const restaurant = restaurantMap.get(item.restaurantId);
        if (!restaurant) return null;
        const paradox = computeParadoxMetrics(
          item.dishRating,
          restaurant.venueRating
        );
        if (paradox.delta < 0.5) return null;
        return { item, restaurant, delta: paradox.delta };
      })
      .filter(
        (
          x
        ): x is { item: MenuItem; restaurant: Restaurant; delta: number } =>
          x !== null
      )
      .sort((a, b) => {
        if (b.delta !== a.delta) return b.delta - a.delta;
        return b.item.dishRating - a.item.dishRating;
      })
      .map(({ item, restaurant }) => ({ item, restaurant }));
  }, [scopedDishes, restaurantMap]);

  const directFavoriteEntries = useMemo<CarouselEntry[]>(() => {
    const hasActivePin = distanceByVenueId.size > 0;
    return scopedDishes
      .filter((item) => {
        if (item.dishRating < 4.4) return false;
        const restaurant = restaurantMap.get(item.restaurantId);
        if (!restaurant || !restaurant.directOrderAvailable) return false;
        if (hasActivePin && fulfillmentMode === "Delivery") {
          const dist = distanceByVenueId.get(restaurant.id);
          const maxRadius = restaurant.directDeliveryRadiusKm ?? 10;
          if (dist !== undefined && dist > maxRadius) {
            return false;
          }
        }
        return true;
      })
      .map((item) => {
        const restaurant = restaurantMap.get(item.restaurantId);
        return restaurant ? { item, restaurant } : null;
      })
      .filter((x): x is CarouselEntry => x !== null)
      .sort((a, b) => {
        if (b.item.dishRating !== a.item.dishRating) {
          return b.item.dishRating - a.item.dishRating;
        }
        return a.item.basePriceAud - b.item.basePriceAud;
      })
      .slice(0, 10);
  }, [scopedDishes, restaurantMap, distanceByVenueId, fulfillmentMode]);

  if (
    featuredEntries.length === 0 &&
    mostSearchedEntries.length === 0 &&
    hiddenGemEntries.length === 0 &&
    directFavoriteEntries.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-6 pb-2 border-b border-slate-100">
      <CarouselRail
        title="🔥 Featured Signatures"
        subtitle="Flagship plates & chef-upgraded kitchen specials"
        entries={featuredEntries}
        partnerListings={partnerListings}
        activeWinBackByDishId={activeWinBackByDishId}
        cartQtyMap={cartQtyMap}
        distanceByVenueId={distanceByVenueId}
        onUpdateCartQty={onUpdateCartQty}
        onInspectDish={onInspectDish}
        onInspectVenue={onInspectVenue}
        onOpenQuickRate={onOpenQuickRate}
      />

      <CarouselRail
        title="🔍 Most Searched Dishes"
        subtitle="Top cravings · tap Compare all to rank every local kitchen"
        entries={mostSearchedEntries}
        partnerListings={partnerListings}
        activeWinBackByDishId={activeWinBackByDishId}
        cartQtyMap={cartQtyMap}
        distanceByVenueId={distanceByVenueId}
        onUpdateCartQty={onUpdateCartQty}
        onInspectDish={onInspectDish}
        onInspectVenue={onInspectVenue}
        onOpenQuickRate={onOpenQuickRate}
        onCompareCanonicalDish={onCompareCanonicalDish}
      />

      <CarouselRail
        title="💎 Local Hidden Gems"
        subtitle="Dishes outperforming their overall venue score by +0.5★ to +1.0★"
        entries={hiddenGemEntries}
        partnerListings={partnerListings}
        activeWinBackByDishId={activeWinBackByDishId}
        cartQtyMap={cartQtyMap}
        distanceByVenueId={distanceByVenueId}
        onUpdateCartQty={onUpdateCartQty}
        onInspectDish={onInspectDish}
        onInspectVenue={onInspectVenue}
        onOpenQuickRate={onOpenQuickRate}
      />

      <CarouselRail
        title="💚 Zero-Markup Direct Favorites"
        subtitle="Top-rated plates at 0%-commission Direct venues within delivery range"
        entries={directFavoriteEntries}
        partnerListings={partnerListings}
        activeWinBackByDishId={activeWinBackByDishId}
        cartQtyMap={cartQtyMap}
        distanceByVenueId={distanceByVenueId}
        onUpdateCartQty={onUpdateCartQty}
        onInspectDish={onInspectDish}
        onInspectVenue={onInspectVenue}
        onOpenQuickRate={onOpenQuickRate}
      />
    </div>
  );
}
