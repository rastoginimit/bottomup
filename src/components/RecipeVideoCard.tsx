"use client";

import React, { useState } from "react";
import {
  BookOpen,
  ChefHat,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Play,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import { formatAud, roundToCents } from "@/lib/domain-math";
import {
  buildAussieShoppingListText,
  formatDurationBadge,
  getYouTubeNoCookieEmbedUrl,
  scaleIngredientAmount,
} from "@/lib/recipe-utils";
import { toSafeExternalHttpsUrl } from "@/lib/url-safety";
import {
  MenuItem,
  PublicSessionUser,
  RecipeVideo,
  Restaurant,
} from "@/types/domain";

interface RecipeVideoCardProps {
  recipe: RecipeVideo;
  sessionUser?: PublicSessionUser | null;
  onRequireDinerAuth?: (onAuthenticatedDiner: () => void) => void;
  referenceTakeawayPriceAud?: number;
  bestLocalMatch?: {
    item: MenuItem;
    restaurant: Restaurant;
  } | null;
  onUpvote: (updatedRecipe: RecipeVideo) => void;
  onAddBestLocalToCart?: (menuItemId: string) => void;
  onInspectBestLocalDish?: (item: MenuItem) => void;
}

export function RecipeVideoCard({
  recipe,
  sessionUser,
  onRequireDinerAuth,
  referenceTakeawayPriceAud,
  bestLocalMatch,
  onUpvote,
  onAddBestLocalToCart,
  onInspectBestLocalDish,
}: RecipeVideoCardProps) {
  const [targetServings, setTargetServings] = useState<number>(recipe.servings);
  const [isPlayingEmbed, setIsPlayingEmbed] = useState(false);
  const [showMethodSteps, setShowMethodSteps] = useState(false);
  const [copiedShopping, setCopiedShopping] = useState(false);
  const [isUpvoting, setIsUpvoting] = useState(false);
  const [hasUpvotedLocally, setHasUpvotedLocally] = useState(false);

  const embedUrl = getYouTubeNoCookieEmbedUrl(recipe.youtubeVideoId);
  const safeVideoUrl = toSafeExternalHttpsUrl(recipe.videoUrl);
  const totalMinutes = recipe.prepTimeMinutes + recipe.cookTimeMinutes;

  const localUnitBenchmarkAud =
    referenceTakeawayPriceAud ??
    bestLocalMatch?.item.basePriceAud ??
    22.0;

  const batchTotalHomeAud = roundToCents(
    recipe.estimatedHomeCostPerServeAud * targetServings
  );
  const batchEquivalentTakeawayAud = roundToCents(
    localUnitBenchmarkAud * targetServings
  );
  const batchSavingsAud = roundToCents(
    Math.max(0, batchEquivalentTakeawayAud - batchTotalHomeAud)
  );

  const handleCopyShoppingList = async () => {
    const text = buildAussieShoppingListText(recipe, targetServings);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShopping(true);
      setTimeout(() => setCopiedShopping(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const servingOptions = Array.from(
    new Set([2, 4, 6, recipe.servings])
  ).sort((a, b) => a - b);

  const executeUpvote = async () => {
    if (isUpvoting || hasUpvotedLocally) return;
    setIsUpvoting(true);
    try {
      const res = await fetch("/api/recipes/upvote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      const payload = await res.json();
      if (res.ok && payload.ok && payload.recipe) {
        setHasUpvotedLocally(true);
        onUpvote(payload.recipe as RecipeVideo);
      }
    } finally {
      setIsUpvoting(false);
    }
  };

  const handleUpvoteClick = () => {
    if (isUpvoting || hasUpvotedLocally) return;
    if (sessionUser?.role === "restaurant_owner") return;
    if (!sessionUser) {
      if (onRequireDinerAuth) {
        onRequireDinerAuth(() => {
          void executeUpvote();
        });
      }
      return;
    }
    void executeUpvote();
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs hover:shadow-md transition-all">
      {/* Video Poster / Privacy-Enhanced YouTube Player */}
      <div className="relative w-full">
        {isPlayingEmbed && embedUrl ? (
          <div className="relative aspect-video w-full bg-stone-950">
            <iframe
              src={`${embedUrl}&autoplay=1`}
              title={recipe.title}
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
            <button
              type="button"
              onClick={() => setIsPlayingEmbed(false)}
              className="absolute top-2.5 right-2.5 rounded-lg bg-stone-950/85 px-2.5 py-1 text-[11px] font-bold text-white border border-white/20 hover:bg-stone-900 cursor-pointer"
            >
              ← Storyboard View
            </button>
          </div>
        ) : (
          <div
            className={`relative bg-gradient-to-br ${recipe.videoPosterGradient} p-5 text-white`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-white/15 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-bold text-amber-300 border border-white/15">
                  {recipe.videoPlatform}
                </span>
                <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-semibold text-stone-100 border border-white/10">
                  {recipe.formatBadge}
                </span>
                <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] text-stone-200 tabular-nums">
                  {formatDurationBadge(recipe.durationSeconds)}
                </span>
              </div>

              <span className="rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-200 border border-emerald-400/40 tabular-nums">
                Home ~{formatAud(recipe.estimatedHomeCostPerServeAud)}/serve
              </span>
            </div>

            <h3 className="mt-3 font-editorial text-lg font-bold leading-snug text-white sm:text-xl">
              {recipe.title}
            </h3>

            <p className="mt-2 text-xs italic leading-relaxed text-amber-100/90">
              &ldquo;{recipe.hookLine}&rdquo;
            </p>

            {/* Creator & Play Action Row */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="text-xs">
                <div className="font-bold text-white">
                  {recipe.creatorName}{" "}
                  <span className="font-normal text-stone-300">
                    ({recipe.creatorHandle})
                  </span>
                </div>
                <div className="text-[11px] text-stone-300">
                  {recipe.creatorRole} · {recipe.difficulty}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {embedUrl ? (
                  <button
                    type="button"
                    onClick={() => setIsPlayingEmbed(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-stone-950 shadow-xs hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Play {recipe.videoPlatform}</span>
                  </button>
                ) : null}

                {safeVideoUrl && (
                  <a
                    href={safeVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25 border border-white/20 transition-colors"
                  >
                    <span>
                      {embedUrl ? "Source" : `Watch on ${recipe.videoPlatform}`}
                    </span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5 space-y-4">
        {/* Batch Cost & Time Arbitrage Strip */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50/70 p-3 border border-slate-200/80 text-center tabular-nums">
          <div>
            <div className="text-[10px] font-bold uppercase text-stone-500">
              Total Time
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold text-stone-900">
              <Clock className="h-3 w-3 text-orange-700" />
              {totalMinutes >= 90
                ? `${(totalMinutes / 60).toFixed(1)} hrs`
                : `${totalMinutes} mins`}
            </div>
          </div>

          <div className="border-x border-stone-200 px-1">
            <div className="text-[10px] font-bold uppercase text-stone-500">
              {targetServings}-Serve Pot
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-emerald-800">
              ~{formatAud(batchTotalHomeAud)} AUD
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase text-stone-500">
              vs {targetServings}× Takeaway
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-emerald-700">
              Save ~{formatAud(batchSavingsAud)}
            </div>
          </div>
        </div>

        {/* Culinary Physics Secret + Aussie Grocer Tip */}
        <div className="space-y-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-stone-800">
            <div className="inline-flex items-center gap-1 font-bold text-amber-950 mb-0.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-700" />
              <span>Culinary Physics Secret</span>
            </div>
            <p className="leading-relaxed">{recipe.chefSecretTip}</p>
          </div>

          {recipe.australianGrocerTip && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-700">
              <div className="inline-flex items-center gap-1 font-bold text-stone-900 mb-0.5">
                <Store className="h-3.5 w-3.5 text-emerald-700" />
                <span>🇦🇺 Aussie Supermarket & Grocer Tip</span>
              </div>
              <p className="leading-relaxed">{recipe.australianGrocerTip}</p>
            </div>
          )}
        </div>

        {/* Servings Scaler (2 / 4 / 6) + Copy Aussie Shopping List */}
        <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-stone-800">Serves:</span>
              <div className="inline-flex rounded-lg border border-slate-200/80 bg-slate-100 p-0.5 tabular-nums">
                {servingOptions.map((srv) => {
                  const active = targetServings === srv;
                  return (
                    <button
                      key={srv}
                      type="button"
                      onClick={() => setTargetServings(srv)}
                      aria-pressed={active}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                        active
                          ? "bg-stone-900 text-white"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {srv}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyShoppingList}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              {copiedShopping ? (
                <>
                  <ClipboardCheck className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="text-emerald-800">
                    Copied Shopping List!
                  </span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-stone-500" />
                  <span>📋 Copy Aussie Shopping List</span>
                </>
              )}
            </button>
          </div>

          <ul className="divide-y divide-stone-100 text-xs tabular-nums">
            {recipe.ingredients.map((ing, idx) => (
              <li
                key={`${ing.item}-${idx}`}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span className="text-stone-800">{ing.item}</span>
                <span className="shrink-0 font-bold text-stone-900">
                  {scaleIngredientAmount(
                    ing.amount,
                    recipe.servings,
                    targetServings
                  )}
                </span>
              </li>
            ))}
          </ul>

          {/* Toggleable Step-by-Step Method */}
          <div className="pt-1 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setShowMethodSteps((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-bold text-orange-800 hover:text-orange-950 py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  {showMethodSteps ? "Hide" : "Show"} Step-by-Step Method (
                  {recipe.steps.length} steps)
                </span>
              </span>
              {showMethodSteps ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showMethodSteps && (
              <ol className="mt-2 space-y-2 text-xs text-stone-700 list-decimal pl-4">
                {recipe.steps.map((step, i) => (
                  <li key={i} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer: Persistent Upvote + Priya's Loop-Closer Order Tonight CTA */}
        <div className="mt-auto pt-2 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            {sessionUser?.role !== "restaurant_owner" ? (
              <button
                type="button"
                disabled={isUpvoting || hasUpvotedLocally}
                onClick={handleUpvoteClick}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition-colors tabular-nums ${
                  hasUpvotedLocally
                    ? "bg-amber-100 text-amber-950 border-amber-300 cursor-default"
                    : "bg-white text-slate-800 border-slate-200/90 hover:bg-slate-50 cursor-pointer"
                }`}
              >
                <ChefHat className="h-3.5 w-3.5 text-orange-700" />
                <span>
                  {hasUpvotedLocally ? "✓ Cooked This" : "🍳 Cooked This"} —
                  Helpful ({recipe.likesCount.toLocaleString()})
                </span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-stone-500 tabular-nums">
                {recipe.likesCount.toLocaleString()} helpful votes
              </span>
            )}

            <span className="text-[11px] text-stone-400 tabular-nums">
              {recipe.viewsCount.toLocaleString()} views
            </span>
          </div>

          {bestLocalMatch && onAddBestLocalToCart && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/75 p-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-900">
                  <Flame className="inline h-3 w-3 text-orange-600 mr-0.5" />
                  Too tired to wash pots tonight?
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onInspectBestLocalDish?.(bestLocalMatch.item)
                  }
                  className="truncate font-semibold text-stone-900 hover:underline text-left cursor-pointer tabular-nums"
                >
                  #1 Local: {bestLocalMatch.restaurant.name} (
                  {bestLocalMatch.item.dishRating.toFixed(1)}★ ·{" "}
                  {formatAud(bestLocalMatch.item.basePriceAud)})
                </button>
              </div>

              <button
                type="button"
                onClick={() => onAddBestLocalToCart(bestLocalMatch.item.id)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-900 transition-colors cursor-pointer"
              >
                <ShoppingBag className="h-3 w-3 text-amber-300" />
                <span>+ Cart</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
