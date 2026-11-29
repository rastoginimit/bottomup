"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Star,
  Zap,
} from "lucide-react";
import { DishPlateVisual } from "@/components/DishPlateVisual";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { formatAud } from "@/lib/domain-math";
import {
  CONSTRUCTIVE_SENTIMENT_TAGS,
  CreateReviewResult,
  MenuItem,
  OrderChannel,
  POSITIVE_SENTIMENT_TAGS,
  PublicSessionUser,
  Restaurant,
} from "@/types/domain";

const ORDER_CHANNEL_OPTIONS: OrderChannel[] = [
  "Dine-In",
  "BottomUp Direct",
  "Direct Pickup",
  "UberEats",
  "DoorDash",
  "Menulog",
];

const STAR_LABELS: Record<number, string> = {
  5: "5.0★ · Must-Order Signature",
  4: "4.0★ · Solid & Worth Ordering",
  3: "3.0★ · Mixed / Average",
  2: "2.0★ · Below Expectations",
  1: "1.0★ · Skip This Dish",
};

function SubScoreStarRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-stone-700">{label}</span>
      <div className="inline-flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            aria-label={`${label}: ${star} stars`}
            className="p-1 rounded-md hover:scale-110 transition-transform cursor-pointer"
          >
            <Star
              className={`h-4 w-4 ${
                star <= value
                  ? "fill-amber-500 text-amber-500"
                  : "fill-stone-200 text-stone-300"
              }`}
            />
          </button>
        ))}
        <span className="w-6 text-right text-xs font-bold text-stone-900 tabular-nums">
          {value}.0
        </span>
      </div>
    </div>
  );
}

interface QuickRateSheetProps {
  target: { item: MenuItem; restaurant: Restaurant } | null;
  sessionUser: PublicSessionUser | null;
  onClose: () => void;
  onAuthenticatedDiner: (user: PublicSessionUser) => Promise<void> | void;
  onReviewCreated: (
    result: CreateReviewResult,
    item: MenuItem
  ) => void;
}

export function QuickRateSheet({
  target,
  sessionUser,
  onClose,
  onAuthenticatedDiner,
  onReviewCreated,
}: QuickRateSheetProps) {
  const [rating, setRating] = useState(5);
  const [tasteScore, setTasteScore] = useState(5);
  const [portionScore, setPortionScore] = useState(5);
  const [valueScore, setValueScore] = useState(5);
  const [spiceAccuracyScore, setSpiceAccuracyScore] = useState(5);
  const [orderedVia, setOrderedVia] = useState<OrderChannel>("Dine-In");
  const [showDetailedAccordion, setShowDetailedAccordion] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inline Guest -> Diner manual credentials toggle
  const [showManualLogin, setShowManualLogin] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  if (!target) return null;
  const { item, restaurant } = target;

  const handleOverallStarTap = (nextStar: number) => {
    setRating(nextStar);
    setTasteScore(nextStar);
    setPortionScore(nextStar);
    setValueScore(nextStar);
    setSpiceAccuracyScore(nextStar);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : prev.length < 4
        ? [...prev, tag]
        : prev
    );
  };

  const submitReviewRequest = async () => {
    const trimmedComment = comment.trim();
    const finalComment =
      trimmedComment.length >= 6
        ? trimmedComment
        : selectedTags.length > 0
        ? `Rated ${rating}★ — ${selectedTags.join(", ")}`
        : `Rated ${rating}★ via BottomUp Quick Rate`;

    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuItemId: item.id,
        rating,
        tasteScore,
        portionScore,
        valueScore,
        spiceAccuracyScore,
        selectedTags,
        comment: finalComment,
        orderedVia,
      }),
    });
    const payload = await res.json();
    if (!res.ok || !payload.ok || !payload.result) {
      throw new Error(payload.error || "Unable to post dish rating.");
    }
    return payload.result as CreateReviewResult;
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittingKey("post");
    try {
      const result = await submitReviewRequest();
      onReviewCreated(result, item);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save rating."
      );
    } finally {
      setSubmittingKey(null);
    }
  };

  const handleLoginAndPost = async (
    identifier: string,
    password: string,
    actionKey: string
  ) => {
    setErrorMsg(null);
    setSubmittingKey(actionKey);
    try {
      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const loginPayload = await loginRes.json();
      if (!loginRes.ok || !loginPayload.ok || !loginPayload.user) {
        throw new Error(loginPayload.error || "Invalid login credentials.");
      }

      const loggedInUser = loginPayload.user as PublicSessionUser;
      await onAuthenticatedDiner(loggedInUser);

      if (loggedInUser.role !== "diner") {
        throw new Error(
          "Restaurant Owner accounts cannot rate dishes. Signed into your Owner Portal instead."
        );
      }

      const result = await submitReviewRequest();
      onReviewCreated(result, item);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to sign in and post rating."
      );
    } finally {
      setSubmittingKey(null);
    }
  };

  return (
    <BottomSheet
      isOpen={true}
      onClose={onClose}
      title="Rate This Dish"
      subtitle="Updates live dish score & 5km ranking immediately"
      zIndexClass="z-[55]"
    >
      <form onSubmit={handleDirectSubmit} className="space-y-4">
        {/* 1. Compact Pre-Locked Dish Header (Zero Dish-Picker Dropdown!) */}
        <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3">
          <DishPlateVisual
            illustration={item.plateIllustration}
            dishName={item.name}
            imageUrl={item.imageUrl}
            compact
            className="h-12 w-12 shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-stone-900">
              {item.name}
            </div>
            <div className="truncate text-xs text-stone-500">
              {restaurant.name} · {restaurant.suburb} ·{" "}
              {formatAud(item.basePriceAud)}
            </div>
          </div>
          <div className="shrink-0 rounded-xl bg-amber-50 px-2.5 py-1 text-right border border-amber-200 tabular-nums">
            <div className="inline-flex items-center gap-0.5 text-xs font-extrabold text-stone-900">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              {item.dishRating.toFixed(1)}
            </div>
            <div className="text-[10px] text-stone-500">
              ({item.reviewCount})
            </div>
          </div>
        </div>

        {/* 2. Large 48x48px 5-Star Tap Target */}
        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-center space-y-2">
          <div className="flex items-center justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= rating;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleOverallStarTap(star)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl hover:bg-amber-50 active:scale-95 transition-all cursor-pointer"
                >
                  <Star
                    className={`h-8 w-8 transition-colors ${
                      active
                        ? "fill-amber-500 text-amber-500"
                        : "fill-stone-200 text-stone-300"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <p className="text-xs font-bold text-stone-800 tabular-nums">
            {STAR_LABELS[rating]}
          </p>

          {/* 3. Progressive Disclosure Accordion for Sub-Scores & Channel */}
          <div className="pt-1 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setShowDetailedAccordion((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 hover:text-stone-900 py-1 cursor-pointer"
            >
              <span>Adjust detailed scores & order channel</span>
              {showDetailedAccordion ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showDetailedAccordion && (
              <div className="mt-2.5 space-y-3 text-left rounded-xl bg-slate-50/70 p-3 border border-slate-200/80">
                <div className="grid gap-1.5">
                  <SubScoreStarRow
                    label="Taste"
                    value={tasteScore}
                    onChange={setTasteScore}
                  />
                  <SubScoreStarRow
                    label="Portion"
                    value={portionScore}
                    onChange={setPortionScore}
                  />
                  <SubScoreStarRow
                    label="Value ($AUD)"
                    value={valueScore}
                    onChange={setValueScore}
                  />
                  <SubScoreStarRow
                    label="Spice Accuracy"
                    value={spiceAccuracyScore}
                    onChange={setSpiceAccuracyScore}
                  />
                </div>

                <div className="pt-2 border-t border-stone-200/70">
                  <span className="block text-[11px] font-bold text-stone-600 mb-1.5">
                    Ordered Via
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ORDER_CHANNEL_OPTIONS.map((ch) => {
                      const active = orderedVia === ch;
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setOrderedVia(ch)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "bg-stone-900 text-white border-stone-900"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. 1-Tap Sentiment Tag Pills + Concise Comment */}
        <div className="space-y-2">
          <span className="block text-xs font-bold text-stone-700">
            Quick Tasting Tags (optional, up to 4)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(rating >= 4
              ? [
                  ...POSITIVE_SENTIMENT_TAGS.slice(0, 6),
                  ...CONSTRUCTIVE_SENTIMENT_TAGS.slice(0, 3),
                ]
              : [
                  ...CONSTRUCTIVE_SENTIMENT_TAGS.slice(0, 6),
                  ...POSITIVE_SENTIMENT_TAGS.slice(0, 3),
                ]
            ).map((tag) => {
              const isConstructive = (
                CONSTRUCTIVE_SENTIMENT_TAGS as readonly string[]
              ).includes(tag);
              const selected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={selected}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? isConstructive
                        ? "bg-rose-700 text-white"
                        : "bg-emerald-700 text-white"
                      : isConstructive
                      ? "bg-rose-50 text-rose-900 border border-rose-200"
                      : "bg-emerald-50 text-emerald-900 border border-emerald-200"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="quick-rate-comment"
            className="block text-xs font-bold text-stone-700 mb-1"
          >
            Tasting Note{" "}
            <span className="font-normal text-stone-400">(optional)</span>
          </label>
          <textarea
            id="quick-rate-comment"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={`Optional note on ${item.name} (${formatAud(
              item.basePriceAud
            )})…`}
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-2 focus:outline-orange-700"
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900"
          >
            {errorMsg}
          </div>
        )}

        {/* 5. Authenticated Diner Submit OR Guest -> Diner Pending-Intent Resume */}
        {sessionUser?.role === "diner" ? (
          <div className="space-y-2">
            <button
              type="submit"
              disabled={submittingKey !== null}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-4 py-3 text-sm font-extrabold text-white shadow-xs hover:bg-orange-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {submittingKey === "post"
                  ? "Posting Dish Rating…"
                  : `Post ${rating}★ Rating as ${sessionUser.displayName}`}
              </span>
            </button>
            <p className="text-center text-[11px] text-stone-500">
              Verified Diner attribution: {sessionUser.handle}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-orange-200 bg-orange-50/75 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-orange-950">
                Sign in as a Diner to post your {rating}★ rating
              </span>
              <span className="text-[10px] font-semibold text-orange-800">
                Draft saved above
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={submittingKey !== null}
                onClick={() =>
                  handleLoginAndPost(
                    "dummy_diner_1",
                    "BottomUp2026!",
                    "maya"
                  )
                }
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-orange-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  {submittingKey === "maya"
                    ? "Posting as Maya…"
                    : "Sign in as Maya (@maya_melb) & Post"}
                </span>
              </button>

              <button
                type="button"
                disabled={submittingKey !== null}
                onClick={() =>
                  handleLoginAndPost(
                    "dummy_diner_2",
                    "BottomUp2026!",
                    "liam"
                  )
                }
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-200/90 px-3 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                <span className="truncate">
                  {submittingKey === "liam"
                    ? "Posting as Liam…"
                    : "Sign in as Liam (@liam_syd) & Post"}
                </span>
              </button>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowManualLogin((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 hover:text-stone-950 cursor-pointer"
              >
                <KeyRound className="h-3 w-3" />
                <span>Use username & password</span>
                {showManualLogin ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>

              {showManualLogin && (
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="dummy_diner_1"
                    aria-label="Diner username"
                    className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-xs text-stone-900"
                  />
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="BottomUp2026!"
                    aria-label="Diner password"
                    className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-xs text-stone-900"
                  />
                  <button
                    type="button"
                    disabled={submittingKey !== null}
                    onClick={() =>
                      handleLoginAndPost(
                        loginIdentifier,
                        loginPassword,
                        "manual"
                      )
                    }
                    className="min-h-10 rounded-xl bg-orange-700 px-3 py-2 text-xs font-extrabold text-white hover:bg-orange-800 cursor-pointer disabled:opacity-50"
                  >
                    {submittingKey === "manual" ? "Signing in…" : "Login & Post"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </form>
    </BottomSheet>
  );
}
