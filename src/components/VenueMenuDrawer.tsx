"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Clock,
  MapPin,
  MessageSquarePlus,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  X,
} from "lucide-react";
import { getDishCardPriceSummary } from "@/lib/cart-optimizer";
import { computeParadoxMetrics, formatAud } from "@/lib/domain-math";
import { isSafeDishImageUrl } from "@/lib/url-safety";
import {
  CONSTRUCTIVE_SENTIMENT_TAGS,
  MenuCategory,
  MenuItem,
  PartnerListing,
  Restaurant,
  WinBackCampaign,
} from "@/types/domain";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { ParadoxBadge } from "@/components/ParadoxBadge";

interface VenueMenuDrawerProps {
  restaurant: Restaurant | null;
  menuItems: MenuItem[];
  partnerListings: PartnerListing[];
  winBackCampaigns: WinBackCampaign[];
  cartQtyMap: Map<string, number>;
  distanceKm?: number;
  onUpdateCartQty: (menuItemId: string, nextQty: number) => void;
  onClose: () => void;
  onInspectDish: (item: MenuItem) => void;
  onOpenQuickRate: (item: MenuItem, restaurant: Restaurant) => void;
}

const CONSTRUCTIVE_SET = new Set<string>(CONSTRUCTIVE_SENTIMENT_TAGS);

export function VenueMenuDrawer({
  restaurant,
  menuItems,
  partnerListings,
  winBackCampaigns,
  cartQtyMap,
  distanceKm,
  onUpdateCartQty,
  onClose,
  onInspectDish,
  onOpenQuickRate,
}: VenueMenuDrawerProps) {
  const [failedHeroUrl, setFailedHeroUrl] = useState<string | null>(null);
  const [categoryState, setCategoryState] = useState<{
    venueId: string | undefined;
    category: "All" | MenuCategory;
  }>({
    venueId: restaurant?.id,
    category: "All",
  });

  const selectedCategory: "All" | MenuCategory =
    categoryState.venueId === restaurant?.id ? categoryState.category : "All";

  const setSelectedCategory = (next: "All" | MenuCategory) => {
    setCategoryState({ venueId: restaurant?.id, category: next });
  };

  useEffect(() => {
    if (!restaurant) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [restaurant, onClose]);

  const venueItems = useMemo(() => {
    if (!restaurant) return [];
    return menuItems
      .filter((i) => i.restaurantId === restaurant.id)
      .sort((a, b) => b.dishRating - a.dishRating);
  }, [restaurant, menuItems]);

  const categories = useMemo(() => {
    const present = Array.from(new Set(venueItems.map((i) => i.category)));
    return present;
  }, [venueItems]);

  const visibleItems = useMemo(() => {
    if (selectedCategory === "All") return venueItems;
    return venueItems.filter((i) => i.category === selectedCategory);
  }, [venueItems, selectedCategory]);

  if (!restaurant) return null;

  const heroUrl = restaurant.heroImageUrl;
  const showHeroPhoto = Boolean(
    heroUrl && isSafeDishImageUrl(heroUrl) && failedHeroUrl !== heroUrl
  );

  const mustOrderItems = venueItems.filter((item) => {
    const p = computeParadoxMetrics(item.dishRating, restaurant.venueRating);
    return (
      item.dishRating >= 4.5 ||
      p.badgeType === "hidden-gem" ||
      p.badgeType === "standout"
    );
  });

  const watchOutItems = venueItems.filter((item) => {
    const p = computeParadoxMetrics(item.dishRating, restaurant.venueRating);
    return p.badgeType === "overhyped-trap" || item.dishRating < 3.8;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="venue-menu-drawer-title"
    >
      <div
        className="relative flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero Photo Header with graceful onError fallback to heroGradient */}
        <div
          className={`relative overflow-hidden bg-gradient-to-br ${restaurant.heroGradient} px-6 py-7 text-white sm:px-8 shrink-0`}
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
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/65 to-slate-950/40" />
            </>
          )}

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-amber-300">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{restaurant.address}</span>
                {distanceKm !== undefined && (
                  <span className="rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-900 tabular-nums">
                    📍 {distanceKm.toFixed(1)} km
                  </span>
                )}
              </div>
              <h2
                id="venue-menu-drawer-title"
                className="mt-1.5 font-editorial text-2xl font-bold tracking-tight sm:text-3xl drop-shadow-xs"
              >
                {restaurant.name}
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-200">
                {restaurant.signatureStory}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close restaurant menu inspector"
              className="rounded-xl bg-slate-950/60 p-2 text-white hover:bg-slate-950/80 border border-white/20 transition-colors cursor-pointer shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/65 backdrop-blur-xs px-3 py-1.5 font-bold text-white border border-white/20 tabular-nums">
              <Star
                className="h-4 w-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              {restaurant.venueRating.toFixed(1)}★ Venue Overall (
              {restaurant.venueReviewCount} ratings)
            </span>
            <span className="inline-flex items-center gap-1 rounded-xl bg-black/45 backdrop-blur-xs px-3 py-1.5 text-slate-200 border border-white/15 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-amber-300" />~
              {restaurant.prepTimeMinutes}m prep · ABN {restaurant.abn}
            </span>
            {restaurant.directOrderAvailable ? (
              <span className="inline-flex items-center rounded-xl bg-emerald-950/80 backdrop-blur-xs px-3 py-1.5 font-semibold text-emerald-100 border border-emerald-400/50 tabular-nums">
                💚 Direct Active (${restaurant.directDeliveryFlatFeeAud.toFixed(2)}{" "}
                ≤{restaurant.directDeliveryRadiusKm ?? 10}km / $0 pickup)
              </span>
            ) : (
              <span className="inline-flex items-center rounded-xl bg-black/45 px-3 py-1.5 text-slate-200 border border-white/15">
                Partner Delivery Apps Only (Direct Ordering Not Enabled)
              </span>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-5 sm:p-7 space-y-6 bg-white">
          {/* Menu Intelligence Summary */}
          <section aria-label="Menu Intelligence Summary">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              BottomUp Menu Intelligence · What to Order vs What to Avoid
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Must Order */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Award className="h-4 w-4 text-emerald-700" />
                  <span>
                    🏆 Must-Order Signatures ({mustOrderItems.length})
                  </span>
                </div>
                {mustOrderItems.length > 0 ? (
                  <ul className="mt-2.5 space-y-1.5">
                    {mustOrderItems.slice(0, 3).map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectDish(item)}
                          className="truncate font-semibold text-slate-900 hover:text-emerald-800 hover:underline text-left cursor-pointer"
                        >
                          {item.name}
                        </button>
                        <span className="shrink-0 font-bold text-emerald-800 tabular-nums">
                          {item.dishRating.toFixed(1)}★ ·{" "}
                          {formatAud(item.basePriceAud)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    Consistent plates across this menu — sort below by dish
                    score.
                  </p>
                )}
              </div>

              {/* Watch Out / Below Venue Avg */}
              <div className="rounded-2xl border border-rose-200 bg-rose-50/75 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                  <AlertTriangle className="h-4 w-4 text-rose-700" />
                  <span>
                    ⚠️ Dishes Below Venue Avg ({watchOutItems.length})
                  </span>
                </div>
                {watchOutItems.length > 0 ? (
                  <ul className="mt-2.5 space-y-1.5">
                    {watchOutItems.map((item) => {
                      const p = computeParadoxMetrics(
                        item.dishRating,
                        restaurant.venueRating
                      );
                      return (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onInspectDish(item)}
                            className="truncate font-semibold text-slate-900 hover:text-rose-800 hover:underline text-left cursor-pointer"
                          >
                            {item.name}
                          </button>
                          <span className="shrink-0 font-bold text-rose-800 tabular-nums">
                            {item.dishRating.toFixed(1)}★ ({p.shortDeltaText})
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    Zero dishes trail this venue&apos;s average by 0.5★ or more!
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/80 pb-3">
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === "All"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50"
              }`}
            >
              All Dishes ({venueItems.length})
            </button>
            {categories.map((cat) => {
              const count = venueItems.filter((i) => i.category === cat).length;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50"
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          {/* Full Categorized Dish List */}
          <div className="space-y-3">
            {visibleItems.map((item) => {
              const paradox = computeParadoxMetrics(
                item.dishRating,
                restaurant.venueRating
              );
              const priceSummary = getDishCardPriceSummary(
                item,
                restaurant,
                partnerListings,
                distanceKm
              );
              const cartQty = cartQtyMap.get(item.id) ?? 0;
              const activeWinBack = winBackCampaigns.find(
                (wb) => wb.menuItemId === item.id && wb.status === "active"
              );

              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs hover:border-slate-300 transition-all"
                >
                  <DishPlateVisual
                    illustration={item.plateIllustration}
                    dishName={item.name}
                    imageUrl={item.imageUrl}
                    compact
                    className="h-24 w-full sm:w-28 shrink-0 rounded-xl"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-700">
                        {item.category}
                      </span>
                      <ParadoxBadge paradox={paradox} size="sm" />
                      {(item.recipeUpdatedAt || activeWinBack) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 border border-emerald-300 tabular-nums">
                          <Sparkles className="h-3 w-3 text-emerald-700" />
                          ✨ Chef Updated Recipe
                          {activeWinBack
                            ? ` · ${activeWinBack.promoCode} (${
                                activeWinBack.voucherType === "fixed_aud"
                                  ? `$${activeWinBack.voucherValue.toFixed(
                                      0
                                    )} OFF`
                                  : `${activeWinBack.voucherValue}% OFF`
                              })`
                            : ""}
                        </span>
                      )}
                    </div>

                    <h4 className="mt-1 text-base font-bold text-slate-900">
                      <button
                        type="button"
                        onClick={() => onInspectDish(item)}
                        className="hover:text-orange-700 hover:underline text-left cursor-pointer"
                      >
                        {item.name}
                      </button>
                    </h4>

                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      {item.description}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 tabular-nums">
                      <span>Taste {item.tasteAvg.toFixed(1)}</span>
                      <span>·</span>
                      <span>Portion {item.portionAvg.toFixed(1)}</span>
                      <span>·</span>
                      <span>Value {item.valueAvg.toFixed(1)}</span>
                      <span>·</span>
                      <span>Spice {item.spiceAccuracyAvg.toFixed(1)}</span>
                      {item.topSentimentTags.slice(0, 2).map((tag) => {
                        const isWarn = CONSTRUCTIVE_SET.has(tag);
                        return (
                          <span
                            key={tag}
                            className={`rounded-md px-2 py-0.5 font-medium border ${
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

                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 tabular-nums">
                      <Tag className="h-3 w-3" />
                      <span>{priceSummary.pillText}</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                    <div className="text-left sm:text-right tabular-nums">
                      <div className="inline-flex items-center gap-1 text-lg font-extrabold text-slate-900">
                        <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                        {item.dishRating.toFixed(1)}
                      </div>
                      <div className="text-xs font-bold text-slate-700">
                        {formatAud(item.basePriceAud)} · {item.reviewCount} rev
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenQuickRate(item, restaurant)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 hover:border-amber-300 hover:bg-amber-50/80 transition-colors cursor-pointer"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        <span>Rate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onInspectDish(item)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5 text-slate-500" />
                        <span>Compare</span>
                      </button>

                      {cartQty > 0 ? (
                        <div className="inline-flex min-h-10 items-center rounded-xl border-2 border-emerald-700 bg-emerald-50 px-1 py-0.5 tabular-nums">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCartQty(item.id, cartQty - 1)
                            }
                            aria-label={`Decrease ${item.name} quantity`}
                            className="p-1.5 text-emerald-900 hover:bg-emerald-200/70 rounded cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-extrabold text-emerald-950">
                            {cartQty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCartQty(item.id, cartQty + 1)
                            }
                            aria-label={`Increase ${item.name} quantity`}
                            className="p-1.5 text-emerald-900 hover:bg-emerald-200/70 rounded cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUpdateCartQty(item.id, 1)}
                          className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
                          <span>+ Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
