"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Compass,
  Flame,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  X,
} from "lucide-react";
import {
  computeParadoxMetrics,
  formatAud,
  get5kmDishBenchmarks,
} from "@/lib/domain-math";
import {
  CONSTRUCTIVE_SENTIMENT_TAGS,
  CreateReviewResult,
  DishReview,
  MenuItem,
  OrderChannel,
  POSITIVE_SENTIMENT_TAGS,
  Restaurant,
} from "@/types/domain";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { ParadoxBadge } from "@/components/ParadoxBadge";

interface DishDetailReviewDrawerProps {
  item: MenuItem | null;
  allowDishPicker?: boolean;
  allMenuItems: MenuItem[];
  allRestaurants: Restaurant[];
  allReviews: DishReview[];
  onSelectDish: (item: MenuItem) => void;
  onInspectVenue: (restaurant: Restaurant) => void;
  onReviewSubmitted: (result: CreateReviewResult) => void;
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

export function DishDetailReviewDrawer({
  item,
  allowDishPicker = false,
  allMenuItems,
  allRestaurants,
  allReviews,
  onSelectDish,
  onInspectVenue,
  onReviewSubmitted,
  onClose,
}: DishDetailReviewDrawerProps) {
  const [rating, setRating] = useState(5);
  const [tasteScore, setTasteScore] = useState(5);
  const [portionScore, setPortionScore] = useState(5);
  const [valueScore, setValueScore] = useState(5);
  const [spiceAccuracyScore, setSpiceAccuracyScore] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    "Authentic Smoky",
    "Rich & Creamy",
  ]);
  const [orderedVia, setOrderedVia] = useState<OrderChannel>("Dine-In");
  const [reviewerName, setReviewerName] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submissionFeedback, setSubmissionFeedback] = useState<{
    itemId: string | undefined;
    errorMessage: string | null;
    impactBanner: CreateReviewResult | null;
  }>({
    itemId: item?.id,
    errorMessage: null,
    impactBanner: null,
  });

  const errorMessage =
    submissionFeedback.itemId === item?.id
      ? submissionFeedback.errorMessage
      : null;
  const impactBanner =
    submissionFeedback.itemId === item?.id
      ? submissionFeedback.impactBanner
      : null;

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

  const itemReviews = useMemo(() => {
    if (!item) return [];
    return allReviews
      .filter((r) => r.menuItemId === item.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [item, allReviews]);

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

  if (!item || !restaurant) return null;

  const paradox = computeParadoxMetrics(
    item.dishRating,
    restaurant.venueRating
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
    if (next <= 3) {
      setSelectedTags(["Watery Gravy", "Overpriced"]);
    } else {
      setSelectedTags(["Authentic Smoky", "Rich & Creamy"]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmissionFeedback({
      itemId: item.id,
      errorMessage: null,
      impactBanner: null,
    });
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
      setSubmissionFeedback({
        itemId: item.id,
        errorMessage: null,
        impactBanner: result,
      });
      setComment("");
      onReviewSubmitted(result);
    } catch (err) {
      setSubmissionFeedback({
        itemId: item.id,
        errorMessage:
          err instanceof Error ? err.message : "Failed to submit review.",
        impactBanner: null,
      });
    } finally {
      setSubmitting(false);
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
        <div className="relative h-48 w-full shrink-0">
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
            {formatAud(item.basePriceAud)} AUD
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-5 sm:p-7 space-y-6">
          {/* Optional Dish Picker when opened from + Rate a Dish */}
          {allowDishPicker && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3.5">
              <label
                htmlFor="quick-dish-selector"
                className="block text-xs font-bold uppercase tracking-wider text-orange-900 mb-1.5"
              >
                Select Dish to Rate or Compare
              </label>
              <select
                id="quick-dish-selector"
                value={item.id}
                onChange={(e) => {
                  const chosen = allMenuItems.find(
                    (m) => m.id === e.target.value
                  );
                  if (chosen) onSelectDish(chosen);
                }}
                className="w-full rounded-xl border border-orange-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:outline-2 focus:outline-orange-700"
              >
                {allMenuItems.map((m) => {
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

          {/* Dish Title & Rating Paradox Card */}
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

            <div className="mt-2 flex flex-wrap items-center gap-2">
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
                <span className="text-orange-700 underline">
                  Inspect Full Menu →
                </span>
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-stone-700">
              {item.description}
            </p>

            {/* Dish vs Venue Comparison Box */}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-stone-200 bg-white p-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Dish Culinary Score
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-2xl font-extrabold text-stone-900">
                    {item.dishRating.toFixed(1)}★
                  </span>
                  <span className="text-xs text-stone-500">
                    ({item.reviewCount}{" "}
                    {item.reviewCount === 1 ? "review" : "reviews"})
                  </span>
                </div>
              </div>

              <div className="border-l border-stone-200 pl-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Venue Overall Sign
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-xl font-bold text-stone-700">
                    {restaurant.venueRating.toFixed(1)}★
                  </span>
                  <span className="text-xs font-semibold text-stone-600">
                    ({paradox.shortDeltaText} delta)
                  </span>
                </div>
              </div>

              <p className="col-span-2 border-t border-stone-100 pt-2.5 text-xs text-stone-600">
                {paradox.explanation}
              </p>
            </div>

            {/* 4 Sub-scores */}
            <div className="mt-3 grid grid-cols-4 gap-2">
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
          </div>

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
                  Ranked #{benchmark5km.targetRank} of {benchmark5km.peerCount}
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

          {/* Celebratory Rating Shift Impact Banner */}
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
                    <strong>{impactBanner.previousDishRating.toFixed(1)}★</strong>{" "}
                    → <strong>{impactBanner.newDishRating.toFixed(1)}★</strong> (
                    {impactBanner.ratingShiftDelta >= 0 ? "+" : ""}
                    {impactBanner.ratingShiftDelta.toFixed(1)}★ shift across{" "}
                    {impactBanner.newReviewCount} verified dish reviews).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Frictionless Structured Review Composer */}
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
                Culinary Tasting Tags (pick up to 4)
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
                  onChange={(e) =>
                    setOrderedVia(e.target.value as OrderChannel)
                  }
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
                placeholder={`How was the ${item.name} at ${restaurant.name}? Was the flavour, smoke, crunch, or portion worth ${formatAud(item.basePriceAud)}?`}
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

          {/* Existing Diner Reviews Feed */}
          <section aria-label="Diner dish reviews" className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Diner Dish Reviews ({itemReviews.length})
            </h3>

            {itemReviews.map((rev) => (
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
                          {new Date(rev.createdAt).toLocaleDateString("en-AU", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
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
                    Taste {rev.tasteScore} · Portion {rev.portionScore} · Value{" "}
                    {rev.valueScore} · Spice {rev.spiceAccuracyScore}
                  </span>
                </div>
              </article>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
