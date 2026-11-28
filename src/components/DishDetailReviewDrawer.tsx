"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  ChefHat,
  ClipboardCheck,
  Compass,
  Copy,
  ExternalLink,
  Film,
  Flame,
  Footprints,
  HeartHandshake,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { compareDishAcrossPartners } from "@/lib/cart-optimizer";
import {
  computeParadoxMetrics,
  formatAud,
  get5kmDishBenchmarks,
  roundToCents,
} from "@/lib/domain-math";
import { toSafeExternalHttpsUrl } from "@/lib/url-safety";
import {
  CityFilter,
  CONSTRUCTIVE_SENTIMENT_TAGS,
  CreateReviewResult,
  DishReview,
  FulfillmentMode,
  MenuItem,
  OrderChannel,
  PartnerListing,
  POSITIVE_SENTIMENT_TAGS,
  RecipeVideo,
  Restaurant,
  WinBackCampaign,
} from "@/types/domain";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { ParadoxBadge } from "@/components/ParadoxBadge";
import { RecipeVideoCard } from "@/components/RecipeVideoCard";

export type DishDrawerTab = "order" | "cook" | "reviews";

interface DishDetailReviewDrawerProps {
  item: MenuItem | null;
  initialTab?: DishDrawerTab;
  openNonce?: number;
  selectedCity: CityFilter;
  allowDishPicker?: boolean;
  returnVenue: Restaurant | null;
  onBackToVenue: () => void;
  allMenuItems: MenuItem[];
  allRestaurants: Restaurant[];
  allReviews: DishReview[];
  allPartnerListings: PartnerListing[];
  allRecipeVideos: RecipeVideo[];
  allWinBackCampaigns: WinBackCampaign[];
  fulfillmentMode: FulfillmentMode;
  onChangeFulfillmentMode: (mode: FulfillmentMode) => void;
  hasDeliveryPass: boolean;
  onToggleDeliveryPass: () => void;
  cartQty: number;
  onAddQtyToCart: (
    menuItemId: string,
    deltaQty: number,
    openCartAfter?: boolean
  ) => void;
  onSelectDish: (item: MenuItem) => void;
  onInspectVenue: (restaurant: Restaurant) => void;
  onReviewSubmitted: (result: CreateReviewResult) => void;
  onRecipeUpvoted: (updatedRecipe: RecipeVideo) => void;
  onOpenSubmitRecipe: (canonicalDishSlug: string) => void;
  onClose: () => void;
}

const ORDER_CHANNEL_OPTIONS: OrderChannel[] = [
  "Dine-In",
  "BottomUp Direct",
  "Direct Pickup",
  "UberEats",
  "DoorDash",
  "Menulog",
];

function InteractiveStarRow({
  label,
  value,
  onChange,
  large = false,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  large?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span
        className={
          large
            ? "text-sm font-bold text-stone-900"
            : "text-xs font-medium text-stone-700"
        }
      >
        {label}
      </span>
      <div className="inline-flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= value;
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              aria-label={`${label}: ${star} out of 5 stars`}
              className="p-0.5 rounded-md hover:scale-110 transition-transform cursor-pointer"
            >
              <Star
                className={`${large ? "h-6 w-6" : "h-4 w-4"} ${
                  active
                    ? "fill-amber-500 text-amber-500"
                    : "fill-stone-200 text-stone-300"
                }`}
              />
            </button>
          );
        })}
        <span className="ml-1 w-6 text-right text-xs font-bold text-stone-900 tabular-nums">
          {value}.0
        </span>
      </div>
    </div>
  );
}

/**
 * Keyed by `item.id` so switching dishes via 5km Peer Benchmark or Quick Picker
 * cleanly resets all scores, tags (`[]` by default), and tasting notes!
 */
function DishReviewComposer({
  item,
  restaurant,
  onReviewSubmitted,
}: {
  item: MenuItem;
  restaurant: Restaurant;
  onReviewSubmitted: (result: CreateReviewResult) => void;
}) {
  const [rating, setRating] = useState(5);
  const [tasteScore, setTasteScore] = useState(5);
  const [portionScore, setPortionScore] = useState(5);
  const [valueScore, setValueScore] = useState(5);
  const [spiceAccuracyScore, setSpiceAccuracyScore] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [orderedVia, setOrderedVia] = useState<OrderChannel>("Dine-In");
  const [reviewerName, setReviewerName] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [impactBanner, setImpactBanner] = useState<CreateReviewResult | null>(
    null
  );

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : prev.length < 4
        ? [...prev, tag]
        : prev
    );
  };

  const handleOverallStarChange = (next: number) => {
    setRating(next);
    setTasteScore(next);
    setPortionScore(next);
    setValueScore(next);
    setSpiceAccuracyScore(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setImpactBanner(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuItemId: item.id,
          reviewerName: reviewerName.trim() || "Sydney/Melb Foodie",
          rating,
          tasteScore,
          portionScore,
          valueScore,
          spiceAccuracyScore,
          selectedTags,
          comment,
          orderedVia,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Unable to submit review.");
      }

      const result = payload.result as CreateReviewResult;
      setImpactBanner(result);
      setComment("");
      setSelectedTags([]);
      onReviewSubmitted(result);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to submit review."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {impactBanner && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 shadow-xs"
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold">
                Dish Score Updated Live & Persisted!
              </h4>
              <p className="mt-1 text-xs leading-relaxed tabular-nums">
                Your review updated <strong>{item.name}</strong> from{" "}
                <strong>{impactBanner.previousDishRating.toFixed(1)}★</strong> →{" "}
                <strong>{impactBanner.newDishRating.toFixed(1)}★</strong> (
                {impactBanner.ratingShiftDelta >= 0 ? "+" : ""}
                {impactBanner.ratingShiftDelta.toFixed(1)}★ shift across{" "}
                {impactBanner.newReviewCount} verified dish reviews).
              </p>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-stone-300 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-editorial text-lg font-bold text-stone-900">
            Rate This Dish
          </h3>
          <span className="text-[11px] text-stone-500">
            Updates live dish ranking immediately
          </span>
        </div>

        <div className="rounded-xl bg-[#FAF8F5] p-3.5 space-y-2.5 border border-stone-200">
          <InteractiveStarRow
            label="Overall Dish Rating"
            value={rating}
            onChange={handleOverallStarChange}
            large
          />
          <div className="border-t border-stone-200 pt-2.5 grid gap-2 sm:grid-cols-2">
            <InteractiveStarRow
              label="Taste"
              value={tasteScore}
              onChange={setTasteScore}
            />
            <InteractiveStarRow
              label="Portion"
              value={portionScore}
              onChange={setPortionScore}
            />
            <InteractiveStarRow
              label="Value ($AUD)"
              value={valueScore}
              onChange={setValueScore}
            />
            <InteractiveStarRow
              label="Spice Accuracy"
              value={spiceAccuracyScore}
              onChange={setSpiceAccuracyScore}
            />
          </div>
        </div>

        {/* Culinary Sentiment Tag Chips */}
        <div>
          <span className="block text-xs font-bold text-stone-700 mb-2">
            Optional Culinary Tasting Tags (pick up to 4)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {POSITIVE_SENTIMENT_TAGS.map((tag) => {
              const selected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={selected}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? "bg-emerald-700 text-white"
                      : "bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100"
                  }`}
                >
                  + {tag}
                </button>
              );
            })}
            {CONSTRUCTIVE_SENTIMENT_TAGS.map((tag) => {
              const selected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={selected}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? "bg-rose-700 text-white"
                      : "bg-rose-50 text-rose-900 border border-rose-200 hover:bg-rose-100"
                  }`}
                >
                  ! {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ordered Via & Name */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reviewer-name-input"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              Your Name
            </label>
            <input
              id="reviewer-name-input"
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="e.g. Maya Patel"
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-2 focus:outline-orange-700"
            />
          </div>

          <div>
            <label
              htmlFor="ordered-via-select"
              className="block text-xs font-bold text-stone-700 mb-1"
            >
              Ordered Via
            </label>
            <select
              id="ordered-via-select"
              value={orderedVia}
              onChange={(e) => setOrderedVia(e.target.value as OrderChannel)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-900 focus:outline-2 focus:outline-orange-700"
            >
              {ORDER_CHANNEL_OPTIONS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tasting Comment */}
        <div>
          <label
            htmlFor="review-comment-textarea"
            className="block text-xs font-bold text-stone-700 mb-1"
          >
            Dish Tasting Note
          </label>
          <textarea
            id="review-comment-textarea"
            rows={3}
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={`How was the ${item.name} at ${restaurant.name}? Was the flavour, smoke, crunch, or portion worth ${formatAud(
              item.basePriceAud
            )}?`}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-2 focus:outline-orange-700"
          />
        </div>

        {errorMessage && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 border border-rose-200">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-4 py-3 text-xs font-bold text-white shadow-xs hover:bg-orange-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {submitting
              ? "Saving Dish Review…"
              : `Publish ${rating}★ Dish Review`}
          </span>
        </button>
      </form>
    </div>
  );
}

export function DishDetailReviewDrawer({
  item,
  initialTab = "order",
  openNonce = 0,
  selectedCity,
  allowDishPicker = false,
  returnVenue,
  onBackToVenue,
  allMenuItems,
  allRestaurants,
  allReviews,
  allPartnerListings,
  allRecipeVideos,
  allWinBackCampaigns,
  fulfillmentMode,
  onChangeFulfillmentMode,
  hasDeliveryPass,
  onToggleDeliveryPass,
  cartQty,
  onAddQtyToCart,
  onSelectDish,
  onInspectVenue,
  onReviewSubmitted,
  onRecipeUpvoted,
  onOpenSubmitRecipe,
  onClose,
}: DishDetailReviewDrawerProps) {
  const [pickerSearch, setPickerSearch] = useState("");
  const [copiedPromoItemId, setCopiedPromoItemId] = useState<string | null>(
    null
  );
  const [compareQtyState, setCompareQtyState] = useState<{
    itemId: string | undefined;
    qty: number;
  }>({ itemId: item?.id, qty: 1 });

  const sessionKey = `${openNonce}-${initialTab}`;
  const [tabOverride, setTabOverride] = useState<{
    sessionKey: string;
    tab: DishDrawerTab;
  } | null>(null);

  const activeTab: DishDrawerTab =
    tabOverride && tabOverride.sessionKey === sessionKey
      ? tabOverride.tab
      : initialTab;

  const setActiveTab = (tab: DishDrawerTab) => {
    setTabOverride({ sessionKey, tab });
  };

  const compareQty =
    compareQtyState.itemId === item?.id ? compareQtyState.qty : 1;

  const setCompareQty = (nextQty: number) => {
    setCompareQtyState({
      itemId: item?.id,
      qty: Math.max(1, Math.min(10, nextQty)),
    });
  };

  const restaurantMap = useMemo(
    () => new Map(allRestaurants.map((r) => [r.id, r])),
    [allRestaurants]
  );

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [item, onClose]);

  const restaurant = item ? restaurantMap.get(item.restaurantId) ?? null : null;

  const scopedPickerItems = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return allMenuItems.filter((m) => {
      const v = restaurantMap.get(m.restaurantId);
      if (!v) return false;
      if (selectedCity !== "All Australia" && v.city !== selectedCity) {
        return false;
      }
      if (q.length > 0) {
        const hay =
          `${m.name} ${m.canonicalDishName} ${v.name} ${v.suburb}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allMenuItems, restaurantMap, selectedCity, pickerSearch]);

  const itemReviews = useMemo(() => {
    if (!item) return [];
    return allReviews
      .filter((r) => r.menuItemId === item.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [item, allReviews]);

  const matchingRecipes = useMemo(() => {
    if (!item) return [];
    return allRecipeVideos.filter(
      (rv) => rv.canonicalDishSlug === item.canonicalDishSlug
    );
  }, [item, allRecipeVideos]);

  const activeWinBack = useMemo(() => {
    if (!item) return null;
    return (
      allWinBackCampaigns.find(
        (c) => c.menuItemId === item.id && c.status === "active"
      ) ?? null
    );
  }, [item, allWinBackCampaigns]);

  const benchmark5km = useMemo(() => {
    if (!item || !restaurant) return null;
    return get5kmDishBenchmarks(
      item,
      restaurant,
      allMenuItems,
      allRestaurants,
      5
    );
  }, [item, restaurant, allMenuItems, allRestaurants]);

  const partnerComparisonOptions = useMemo(() => {
    if (!item || !restaurant) return [];
    return compareDishAcrossPartners(
      item,
      restaurant,
      allPartnerListings,
      compareQty,
      fulfillmentMode,
      hasDeliveryPass
    );
  }, [
    item,
    restaurant,
    allPartnerListings,
    compareQty,
    fulfillmentMode,
    hasDeliveryPass,
  ]);

  if (!item || !restaurant) return null;

  const paradox = computeParadoxMetrics(
    item.dishRating,
    restaurant.venueRating
  );

  const cheapestTonightOption =
    partnerComparisonOptions
      .filter((o) => o.available)
      .sort((a, b) => a.totalLandedAud - b.totalLandedAud)[0] ?? null;

  const lowestHomeCostAud =
    matchingRecipes.length > 0
      ? Math.min(...matchingRecipes.map((r) => r.estimatedHomeCostPerServeAud))
      : null;

  const quickestRecipeMins =
    matchingRecipes.length > 0
      ? Math.min(
          ...matchingRecipes.map((r) => r.prepTimeMinutes + r.cookTimeMinutes)
        )
      : null;

  const best5kmPeer =
    benchmark5km && benchmark5km.peers.length > 0
      ? {
          item: benchmark5km.peers[0].menuItem,
          restaurant: benchmark5km.peers[0].restaurant,
        }
      : { item, restaurant };

  const handleCopyPromoCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromoItemId(item.id);
      setTimeout(() => setCopiedPromoItemId(null), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-detail-drawer-title"
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-[#FAF8F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Visual Banner */}
        <div className="relative h-44 w-full shrink-0">
          <DishPlateVisual
            illustration={item.plateIllustration}
            dishName={item.name}
            imageUrl={item.imageUrl}
            className="h-full w-full"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dish detail drawer"
            className="absolute top-4 right-4 rounded-xl bg-stone-950/70 p-2 text-white hover:bg-stone-900 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="absolute top-4 left-4">
            <ParadoxBadge paradox={paradox} />
          </div>

          <div className="absolute bottom-3 right-4 rounded-full bg-white/95 px-3 py-1 text-sm font-extrabold text-stone-900 shadow-xs tabular-nums">
            Base {formatAud(item.basePriceAud)} AUD
          </div>
        </div>

        {/* Summary Header */}
        <div className="px-5 pt-5 pb-3 sm:px-7 space-y-4 bg-[#FAF8F5]">
          {returnVenue && (
            <button
              type="button"
              onClick={onBackToVenue}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-orange-700" />
              <span>← Back to {returnVenue.name} Menu</span>
            </button>
          )}

          {allowDishPicker && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3.5 space-y-2">
              <label
                htmlFor="quick-dish-selector"
                className="block text-xs font-bold uppercase tracking-wider text-orange-900"
              >
                Select Dish in {selectedCity} ({scopedPickerItems.length})
              </label>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Quick filter dish or venue name…"
                  aria-label="Filter dishes in selector"
                  className="w-full rounded-xl border border-orange-200 bg-white py-1.5 pl-8 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-2 focus:outline-orange-700"
                />
              </div>

              <select
                id="quick-dish-selector"
                value={
                  scopedPickerItems.some((m) => m.id === item.id)
                    ? item.id
                    : scopedPickerItems[0]?.id ?? item.id
                }
                onChange={(e) => {
                  const chosen = allMenuItems.find(
                    (m) => m.id === e.target.value
                  );
                  if (chosen) onSelectDish(chosen);
                }}
                className="w-full rounded-xl border border-orange-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:outline-2 focus:outline-orange-700"
              >
                {(scopedPickerItems.length > 0
                  ? scopedPickerItems
                  : [item]
                ).map((m) => {
                  const v = restaurantMap.get(m.restaurantId);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} — {v?.name} ({v?.suburb}) ·{" "}
                      {m.dishRating.toFixed(1)}★
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-orange-800">
              <span>{item.canonicalDishName}</span>
              <span>·</span>
              <span>{item.category}</span>
              {item.spiceLevel > 0 && (
                <span className="inline-flex items-center gap-0.5 text-orange-700">
                  ·{" "}
                  {Array.from({ length: item.spiceLevel }).map((_, i) => (
                    <Flame
                      key={i}
                      className="h-3.5 w-3.5 fill-orange-500 text-orange-600"
                    />
                  ))}
                </span>
              )}
            </div>

            <h2
              id="dish-detail-drawer-title"
              className="mt-1 font-editorial text-2xl font-bold text-stone-900 sm:text-3xl"
            >
              {item.name}
            </h2>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInspectVenue(restaurant);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 hover:text-orange-800 cursor-pointer"
              >
                <Store className="h-3.5 w-3.5 text-stone-500" />
                <span>{restaurant.name}</span>
                <span className="text-stone-500">
                  ({restaurant.suburb}, {restaurant.city})
                </span>
                <span className="text-orange-700 underline">Full Menu →</span>
              </button>

              <span className="text-xs font-extrabold text-stone-900 tabular-nums">
                Dish {item.dishRating.toFixed(1)}★ vs Venue{" "}
                {restaurant.venueRating.toFixed(1)}★ ({paradox.shortDeltaText})
              </span>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-stone-600">
              {item.description}
            </p>
          </div>
        </div>

        {/* Sticky 3-Tab Switcher preventing scroll fatigue */}
        <div className="sticky top-0 z-20 border-y border-stone-200 bg-[#FAF8F5]/95 px-5 py-2.5 backdrop-blur-md sm:px-7">
          <div
            role="tablist"
            aria-label="Dish inspector sections"
            className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-200/70 p-1 tabular-nums"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "order"}
              onClick={() => setActiveTab("order")}
              className={`rounded-lg px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                activeTab === "order"
                  ? "bg-stone-900 text-white shadow-2xs"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              🛵 Order & Prices
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "cook"}
              onClick={() => setActiveTab("cook")}
              className={`rounded-lg px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                activeTab === "cook"
                  ? "bg-stone-900 text-white shadow-2xs"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              🎬 Cook vs Order ({matchingRecipes.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "reviews"}
              onClick={() => setActiveTab("reviews")}
              className={`rounded-lg px-2.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                activeTab === "reviews"
                  ? "bg-stone-900 text-white shadow-2xs"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              ⭐ Reviews ({itemReviews.length})
            </button>
          </div>
        </div>

        {/* Tab Panels */}
        <div className="flex-1 p-5 sm:p-7 space-y-6">
          {/* Verified Chef Updated Recipe + Win-Back Offer Banner */}
          {(item.recipeUpdatedAt || activeWinBack) && (
            <section
              aria-label="Chef Updated Recipe and Win-Back Offer"
              className="rounded-2xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      <Sparkles className="h-3 w-3 text-amber-300" />
                      <span>
                        ✨ Chef Updated Recipe
                        {activeWinBack
                          ? ` + Win-Back Offer (${activeWinBack.promoCode})`
                          : ""}
                      </span>
                    </span>
                    {(item.recipeUpdatedAt || activeWinBack?.launchedAt) && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 border border-emerald-200 tabular-nums">
                        Updated{" "}
                        {new Date(
                          item.recipeUpdatedAt ?? activeWinBack!.launchedAt
                        ).toLocaleDateString("en-AU", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                  {activeWinBack && (
                    <h3 className="font-editorial text-base font-bold text-stone-900">
                      {activeWinBack.title}
                    </h3>
                  )}
                </div>

                {activeWinBack && (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-stone-950 border border-amber-500 tabular-nums">
                    <Tag className="h-3.5 w-3.5" />
                    {activeWinBack.voucherType === "fixed_aud"
                      ? `${formatAud(activeWinBack.voucherValue)} OFF`
                      : `${activeWinBack.voucherValue}% OFF`}
                  </span>
                )}
              </div>

              {(item.recipeUpdateChangelog || activeWinBack?.chefNote) && (
                <p className="text-xs leading-relaxed text-stone-700 rounded-xl bg-white/90 p-3 border border-emerald-200/80">
                  <strong className="text-emerald-950">
                    Kitchen Changelog:{" "}
                  </strong>
                  {item.recipeUpdateChangelog || activeWinBack?.chefNote}
                </p>
              )}

              {activeWinBack && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-stone-600">
                    Invited cohort: {activeWinBack.targetCohortDescription}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyPromoCode(activeWinBack.promoCode)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-50 transition-colors cursor-pointer tabular-nums"
                    >
                      {copiedPromoItemId === item.id ? (
                        <>
                          <ClipboardCheck className="h-3.5 w-3.5 text-emerald-700" />
                          <span>✓ Copied {activeWinBack.promoCode}!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-emerald-700" />
                          <span>Copy Promo Code ({activeWinBack.promoCode})</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onAddQtyToCart(item.id, 1, true)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900 transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
                      <span>Re-Taste via Smart Cart →</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ================= TAB 1: ORDER & PRICES ================= */}
          {activeTab === "order" && (
            <>
              <section
                aria-label="Compare Delivery and Direct Prices"
                className="rounded-2xl border border-stone-300 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                      Transparent Price Comparison · AUD $
                    </span>
                    <h3 className="font-editorial text-lg font-bold text-stone-900">
                      Compare Delivery & Direct Prices
                    </h3>
                  </div>

                  {/* Delivery vs Pickup + Quantity Stepper */}
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => onChangeFulfillmentMode("Delivery")}
                        aria-pressed={fulfillmentMode === "Delivery"}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          fulfillmentMode === "Delivery"
                            ? "bg-stone-900 text-white"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        <Bike className="h-3 w-3" />
                        <span>🛵 Delivery</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeFulfillmentMode("Pickup")}
                        aria-pressed={fulfillmentMode === "Pickup"}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          fulfillmentMode === "Pickup"
                            ? "bg-stone-900 text-white"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        <Footprints className="h-3 w-3" />
                        <span>🏃 Pickup</span>
                      </button>
                    </div>

                    <div className="inline-flex items-center rounded-xl border border-stone-300 bg-[#FAF8F5] tabular-nums">
                      <button
                        type="button"
                        onClick={() => setCompareQty(compareQty - 1)}
                        aria-label="Decrease comparison quantity"
                        className="p-1.5 text-stone-700 hover:text-orange-800 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-2 text-xs font-extrabold text-stone-900">
                        Qty {compareQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCompareQty(compareQty + 1)}
                        aria-label="Increase comparison quantity"
                        className="p-1.5 text-stone-700 hover:text-orange-800 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Uber One / DashPass Toggle */}
                {fulfillmentMode === "Delivery" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3 py-2 border border-stone-200">
                    <span className="text-[11px] text-stone-600">
                      Test membership economics ($0 app delivery fee):
                    </span>
                    <button
                      type="button"
                      onClick={onToggleDeliveryPass}
                      aria-pressed={hasDeliveryPass}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                        hasDeliveryPass
                          ? "bg-amber-400 text-stone-950 border-amber-500"
                          : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
                      }`}
                    >
                      {hasDeliveryPass ? "✓" : "○"} Uber One / DashPass ($0
                      Delivery)
                    </button>
                  </div>
                )}

                {/* Partner Comparison Cards */}
                <div className="space-y-2.5">
                  {partnerComparisonOptions.map((opt) => {
                    if (!opt.available) {
                      return (
                        <div
                          key={opt.platform}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-xs text-stone-500"
                        >
                          <span className="font-bold text-stone-700">
                            Restaurant Direct (0% Commission)
                          </span>
                          <span className="rounded-full bg-stone-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
                            {opt.unavailableReason}
                          </span>
                        </div>
                      );
                    }

                    const safeDeepLinkUrl = toSafeExternalHttpsUrl(
                      opt.deepLinkUrl
                    );

                    return (
                      <div
                        key={opt.platform}
                        className={`rounded-xl border p-3.5 transition-all tabular-nums ${
                          opt.isCheapest
                            ? "border-emerald-400 bg-emerald-50/55 shadow-2xs"
                            : "border-stone-200 bg-[#FAF8F5]/70"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-stone-900">
                                {opt.isZeroCommission
                                  ? "BottomUp Direct (Restaurant Kitchen)"
                                  : opt.platform}
                              </span>

                              {opt.isCheapest && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <Trophy className="h-2.5 w-2.5" />
                                  🏆 Cheapest Total
                                  {opt.savingsVsHighestAud > 0
                                    ? ` (Save ${formatAud(
                                        opt.savingsVsHighestAud
                                      )})`
                                    : ""}
                                </span>
                              )}

                              {opt.isFastest && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-300">
                                  <Zap className="h-2.5 w-2.5" />
                                  ⚡ Fastest
                                </span>
                              )}

                              {opt.isZeroCommission && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 border border-emerald-300">
                                  <HeartHandshake className="h-2.5 w-2.5" />
                                  💚 0% Commission — Supports Venue
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-600">
                              <span>
                                Menu:{" "}
                                <strong>{formatAud(opt.subtotalAud)}</strong>{" "}
                                {opt.markupPctVsBase > 0 ? (
                                  <span className="text-rose-700 font-semibold">
                                    (+{opt.markupPctVsBase}% markup)
                                  </span>
                                ) : (
                                  <span className="text-emerald-800 font-semibold">
                                    (0% markup)
                                  </span>
                                )}
                              </span>
                              <span>
                                Service: {formatAud(opt.serviceFeeAud)}
                              </span>
                              <span>
                                Delivery: {formatAud(opt.deliveryFeeAud)}
                              </span>
                              {opt.smallOrderFeeAud > 0 && (
                                <span className="text-amber-800 font-medium">
                                  +{formatAud(opt.smallOrderFeeAud)} under{" "}
                                  {formatAud(opt.minBasketAud)} min
                                </span>
                              )}
                            </div>

                            {opt.promoNote && (
                              <div
                                className={`mt-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                                  opt.isZeroCommission
                                    ? "bg-emerald-100/90 text-emerald-950 border border-emerald-300/80"
                                    : "bg-stone-100 text-stone-600"
                                }`}
                              >
                                <Tag className="h-3 w-3 shrink-0" />
                                <span>{opt.promoNote}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-3 ml-auto">
                            <div className="text-right">
                              <div className="text-base font-extrabold text-stone-900">
                                {formatAud(opt.totalLandedAud)}
                              </div>
                              <div className="text-[10px] text-stone-500">
                                ~{opt.estimatedEtaMinutes} mins
                              </div>
                            </div>

                            {opt.isZeroCommission ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onAddQtyToCart(item.id, compareQty, true)
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                <span>Order Direct</span>
                              </button>
                            ) : safeDeepLinkUrl ? (
                              <a
                                href={safeDeepLinkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                              >
                                <span>Order on {opt.platform}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add to Smart Cart Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
                  <span className="text-xs text-stone-600 tabular-nums">
                    {cartQty > 0
                      ? `Currently ${cartQty} in your Smart Cart`
                      : "Combine dishes across venues in Smart Cart to optimize fees"}
                  </span>

                  <button
                    type="button"
                    onClick={() => onAddQtyToCart(item.id, compareQty, true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-800 transition-colors cursor-pointer tabular-nums"
                  >
                    <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      + Add {compareQty} to Smart Cart (
                      {formatAud(item.basePriceAud * compareQty)} base)
                    </span>
                  </button>
                </div>
              </section>

              {/* 5km Local Peer Benchmark */}
              {benchmark5km && benchmark5km.peerCount > 1 && (
                <section className="rounded-2xl border border-stone-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-700">
                      <Compass className="h-4 w-4 text-orange-700" />
                      <span>
                        5km {restaurant.city} {item.canonicalDishName} Benchmark
                      </span>
                    </div>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-800 tabular-nums">
                      Ranked #{benchmark5km.targetRank} of{" "}
                      {benchmark5km.peerCount}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {benchmark5km.peers.map((peer) => {
                      const isCurrent = peer.menuItem.id === item.id;
                      return (
                        <button
                          key={peer.menuItem.id}
                          type="button"
                          onClick={() => onSelectDish(peer.menuItem)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            isCurrent
                              ? "bg-amber-50 border border-amber-300 font-semibold"
                              : "hover:bg-stone-50 border border-transparent"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-stone-500 mr-1.5 tabular-nums">
                              #{peer.rankInRadius}
                            </span>
                            <span className="font-semibold text-stone-900">
                              {peer.restaurant.name}
                            </span>
                            <span className="text-stone-500 ml-1.5">
                              ({peer.restaurant.suburb} ·{" "}
                              {peer.distanceKm === 0
                                ? "Here"
                                : `${peer.distanceKm.toFixed(1)} km`}
                              )
                            </span>
                          </div>
                          <div className="shrink-0 flex items-center gap-2 tabular-nums">
                            <span className="text-stone-600">
                              {formatAud(peer.menuItem.basePriceAud)}
                            </span>
                            <span className="rounded-md bg-stone-900 px-2 py-0.5 font-bold text-white">
                              {peer.menuItem.dishRating.toFixed(1)}★
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ================= TAB 2: COOK VS ORDER ================= */}
          {activeTab === "cook" && (
            <div className="space-y-5">
              {/* Side-by-Side Order Tonight vs Cook at Home Arbitrage Card */}
              <section className="rounded-2xl border border-stone-300 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950 p-5 text-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                      The Dinner Arbitrage Decision · AUD $
                    </span>
                    <h3 className="font-editorial text-xl font-bold">
                      Order {item.canonicalDishName} Tonight vs. Cook at Home
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSubmitRecipe(item.canonicalDishSlug)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-white/25 border border-white/20 cursor-pointer"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>+ Submit Recipe Video</span>
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 tabular-nums">
                  {/* Left: Order Tonight */}
                  <div className="rounded-xl bg-white/10 p-3.5 border border-white/15 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase text-amber-300">
                      🛵 Order Tonight ({restaurant.suburb})
                    </div>
                    <div className="text-xl font-extrabold text-white">
                      {cheapestTonightOption
                        ? formatAud(cheapestTonightOption.totalLandedAud)
                        : formatAud(item.basePriceAud)}{" "}
                      <span className="text-xs font-normal text-stone-300">
                        landed (1 serve)
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-300">
                      Ready in ~
                      {cheapestTonightOption?.estimatedEtaMinutes ??
                        restaurant.prepTimeMinutes}{" "}
                      mins · Zero dishes to scrub
                    </p>
                    <button
                      type="button"
                      onClick={() => onAddQtyToCart(item.id, 1, true)}
                      className="mt-1 inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300 cursor-pointer"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Order Tonight →</span>
                    </button>
                  </div>

                  {/* Right: Cook at Home */}
                  <div className="rounded-xl bg-emerald-950/65 p-3.5 border border-emerald-400/35 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase text-emerald-300">
                      🍳 Cook at Home (Aussie Grocer Batch)
                    </div>
                    {lowestHomeCostAud !== null ? (
                      <>
                        <div className="text-xl font-extrabold text-emerald-300">
                          ~{formatAud(lowestHomeCostAud)}/serve
                        </div>
                        <p className="text-[11px] text-stone-200">
                          4-serve pot: ~{formatAud(lowestHomeCostAud * 4)} vs{" "}
                          {formatAud(item.basePriceAud * 4)} out —{" "}
                          <strong className="text-emerald-200">
                            save ~
                            {formatAud(
                              roundToCents(
                                Math.max(
                                  0,
                                  item.basePriceAud * 4 - lowestHomeCostAud * 4
                                )
                              )
                            )}
                          </strong>{" "}
                          ({quickestRecipeMins}m fastest method)
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-stone-200">
                        Have a favourite YouTube or Reel recipe for{" "}
                        {item.canonicalDishName}? Share it with the community!
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {matchingRecipes.length > 0 ? (
                <div className="space-y-5">
                  {matchingRecipes.map((rv) => (
                    <RecipeVideoCard
                      key={rv.id}
                      recipe={rv}
                      referenceTakeawayPriceAud={item.basePriceAud}
                      bestLocalMatch={best5kmPeer}
                      onUpvote={onRecipeUpvoted}
                      onAddBestLocalToCart={(menuItemId) =>
                        onAddQtyToCart(menuItemId, 1, true)
                      }
                      onInspectBestLocalDish={(peerDish) => {
                        onSelectDish(peerDish);
                        setActiveTab("order");
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center space-y-3">
                  <ChefHat className="mx-auto h-8 w-8 text-orange-700" />
                  <h4 className="font-editorial text-lg font-bold text-stone-900">
                    No community recipes linked to {item.canonicalDishName} yet
                  </h4>
                  <p className="text-xs text-stone-600 max-w-sm mx-auto">
                    Paste a YouTube Masterclass, YouTube Short, Instagram Reel,
                    or TikTok link to help Aussie home cooks master this plate!
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenSubmitRecipe(item.canonicalDishSlug)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-800 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Submit First Recipe Video</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: REVIEWS ================= */}
          {activeTab === "reviews" && (
            <div className="space-y-6">
              {/* 4 Sub-scores Summary */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: "Taste", val: item.tasteAvg },
                  { label: "Portion", val: item.portionAvg },
                  { label: "Value ($AUD)", val: item.valueAvg },
                  { label: "Spice Match", val: item.spiceAccuracyAvg },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl border border-stone-200 bg-white p-2.5 text-center tabular-nums"
                  >
                    <div className="text-[10px] font-semibold uppercase text-stone-500">
                      {s.label}
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-stone-900">
                      {s.val.toFixed(1)}★
                    </div>
                  </div>
                ))}
              </div>

              {/* Keyed Frictionless Structured Review Composer */}
              <DishReviewComposer
                key={item.id}
                item={item}
                restaurant={restaurant}
                onReviewSubmitted={onReviewSubmitted}
              />

              {/* Existing Diner Reviews Feed */}
              <section aria-label="Diner dish reviews" className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Diner Dish Reviews ({itemReviews.length})
                </h3>

                {itemReviews.map((rev) => {
                  const isLegacyPreUpgradeReview =
                    rev.rating < 4 &&
                    Boolean(
                      item.recipeUpdatedAt &&
                        new Date(rev.createdAt).getTime() <
                          new Date(item.recipeUpdatedAt).getTime()
                    );

                  return (
                    <article
                      key={rev.id}
                      className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-xs font-bold text-amber-300">
                            {rev.avatarInitials}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-stone-900">
                                {rev.reviewerName}
                              </span>
                              <span className="text-[11px] text-stone-400">
                                {rev.reviewerHandle}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                              <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 font-medium text-stone-700">
                                <MapPin className="h-2.5 w-2.5" />
                                {rev.orderedVia}
                              </span>
                              {rev.verifiedOrder && (
                                <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                                  <ShieldCheck className="h-3 w-3" />
                                  Verified Order
                                </span>
                              )}
                              <span>·</span>
                              <span>
                                {new Date(rev.createdAt).toLocaleDateString(
                                  "en-AU",
                                  {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold tabular-nums ${
                            rev.rating >= 4
                              ? "bg-amber-50 text-stone-900 border border-amber-300"
                              : "bg-rose-50 text-rose-900 border border-rose-200"
                          }`}
                        >
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          {rev.rating}.0
                        </span>
                      </div>

                      {isLegacyPreUpgradeReview && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
                          <Sparkles className="h-3 w-3 text-emerald-700 shrink-0" />
                          <span>
                            Reviewed prior to Chef Recipe Upgrade (
                            {new Date(item.recipeUpdatedAt!).toLocaleDateString(
                              "en-AU",
                              { day: "numeric", month: "short" }
                            )}
                            )
                          </span>
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-stone-700">
                        {rev.comment}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {rev.selectedTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700"
                          >
                            “{tag}”
                          </span>
                        ))}
                        <span className="ml-auto text-[10px] text-stone-400 tabular-nums">
                          Taste {rev.tasteScore} · Portion {rev.portionScore} ·
                          Value {rev.valueScore} · Spice{" "}
                          {rev.spiceAccuracyScore}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
