"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Compass,
  DollarSign,
  ExternalLink,
  HeartHandshake,
  Lock,
  Megaphone,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  computeParadoxMetrics,
  formatAud,
  get5kmDishBenchmarks,
  roundToCents,
  roundToOneDecimal,
} from "@/lib/domain-math";
import {
  BottomUpDatabase,
  CityFilter,
  DiagnosticAlert,
  DiagnosticAlertStatus,
  LaunchWinBackResult,
  MenuItem,
  Restaurant,
  UpdateDirectConfigResult,
  VoucherType,
  WinBackCampaign,
} from "@/types/domain";
import { ParadoxBadge } from "@/components/ParadoxBadge";

export interface B2BOwnerPortalProps {
  db: BottomUpDatabase;
  selectedCity: CityFilter;
  onDatabaseUpdated: (
    updater: (prev: BottomUpDatabase) => BottomUpDatabase,
    toastMessage?: string
  ) => void;
  onPreviewInDinerView: (restaurant: Restaurant, dish?: MenuItem) => void;
}

const BOTTOMUP_PRO_MONTHLY_AUD = 199;
const B2B_TOKEN_SESSION_KEY = "bottomup_b2b_owner_token_v1";
const B2B_TOKEN_EVENT = "bottomup-b2b-token-change";

function subscribeB2BToken(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(B2B_TOKEN_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(B2B_TOKEN_EVENT, handler);
  };
}

function getB2BTokenClientSnapshot(): string {
  try {
    return window.sessionStorage.getItem(B2B_TOKEN_SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}

function getB2BTokenServerSnapshot(): string {
  return "";
}

function buildB2BJsonHeaders(ownerToken: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (ownerToken.trim().length > 0) {
    headers["x-b2b-owner-token"] = ownerToken.trim();
  }
  return headers;
}

function formatSignedAud(amount: number, showPlus = false): string {
  if (amount < 0) {
    return `-${formatAud(Math.abs(amount))}`;
  }
  if (showPlus && amount > 0) {
    return `+${formatAud(amount)}`;
  }
  return formatAud(amount);
}

interface DirectConfigFormProps {
  venue: Restaurant;
  ownerToken: string;
  onSaved: (result: UpdateDirectConfigResult) => void;
  onPreviewVenueInDinerView: () => void;
}

function DirectConfigForm({
  venue,
  ownerToken,
  onSaved,
  onPreviewVenueInDinerView,
}: DirectConfigFormProps) {
  const [directOrderAvailable, setDirectOrderAvailable] = useState<boolean>(
    venue.directOrderAvailable
  );
  const [directDeliveryFlatFeeAud, setDirectDeliveryFlatFeeAud] =
    useState<string>(venue.directDeliveryFlatFeeAud.toFixed(2));
  const [minimumDirectOrderAud, setMinimumDirectOrderAud] = useState<string>(
    venue.minimumDirectOrderAud.toFixed(0)
  );
  const [directOrderUrl, setDirectOrderUrl] = useState<string>(
    venue.directOrderUrl ?? `https://direct.bottomup.com.au/${venue.slug}`
  );
  const [directPromoNote, setDirectPromoNote] = useState<string>(
    venue.directPromoNote ??
      `0% Menu Markup · $0 Pickup or $${venue.directDeliveryFlatFeeAud.toFixed(
        2
      )} Flat Kitchen Courier`
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedBanner(null);

    try {
      const res = await fetch("/api/b2b/direct-config", {
        method: "PATCH",
        headers: buildB2BJsonHeaders(ownerToken),
        body: JSON.stringify({
          restaurantId: venue.id,
          directOrderAvailable,
          directDeliveryFlatFeeAud: Number(directDeliveryFlatFeeAud),
          minimumDirectOrderAud: Number(minimumDirectOrderAud),
          directOrderUrl,
          directPromoNote,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Failed to update direct config.");
      }

      const result = payload.result as UpdateDirectConfigResult;
      onSaved(result);
      setSavedBanner(
        result.updatedRestaurant.directOrderAvailable
          ? `0%-Commission Direct Ordering is LIVE for ${result.updatedRestaurant.name} ($${result.updatedRestaurant.directDeliveryFlatFeeAud.toFixed(
              2
            )} flat courier · $${result.updatedRestaurant.minimumDirectOrderAud.toFixed(
              0
            )} min basket).`
          : `Direct Ordering paused for ${result.updatedRestaurant.name} — Diner View & Smart Cart updated immediately.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save configuration."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
            Live B2B → B2C Channel Sync
          </span>
          <h4 className="text-base font-bold text-white">
            0%-Commission Direct Ordering Configurator
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Changes sync immediately to Dish Cards, Price Comparisons, and Smart
            Cart Optimization.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={directOrderAvailable}
          onClick={() => setDirectOrderAvailable((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition-all cursor-pointer ${
            directOrderAvailable
              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
              : "bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500"
          }`}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              directOrderAvailable ? "bg-emerald-400" : "bg-slate-500"
            }`}
          />
          <span>
            {directOrderAvailable
              ? "Direct Channel: LIVE (0% Fee)"
              : "Direct Channel: OFF (Enable Live)"}
          </span>
        </button>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="b2b-direct-flat-fee"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Flat Kitchen Courier Fee ($AUD)
          </label>
          <input
            id="b2b-direct-flat-fee"
            type="number"
            step="0.10"
            min="0"
            max="19.90"
            value={directDeliveryFlatFeeAud}
            onChange={(e) => setDirectDeliveryFlatFeeAud(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white tabular-nums focus:outline-2 focus:outline-emerald-500"
          />
        </div>

        <div>
          <label
            htmlFor="b2b-direct-min-order"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Minimum Direct Basket ($AUD)
          </label>
          <input
            id="b2b-direct-min-order"
            type="number"
            step="1"
            min="0"
            max="120"
            value={minimumDirectOrderAud}
            onChange={(e) => setMinimumDirectOrderAud(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white tabular-nums focus:outline-2 focus:outline-emerald-500"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="b2b-direct-url"
          className="block text-xs font-semibold text-slate-300 mb-1"
        >
          Direct Storefront Deep-Link URL
        </label>
        <input
          id="b2b-direct-url"
          type="url"
          value={directOrderUrl}
          onChange={(e) => setDirectOrderUrl(e.target.value)}
          placeholder={`https://direct.bottomup.com.au/${venue.slug}`}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-2 focus:outline-emerald-500"
        />
      </div>

      <div>
        <label
          htmlFor="b2b-direct-promo"
          className="block text-xs font-semibold text-slate-300 mb-1"
        >
          Diner Direct Incentive Note (Shown on Dish & Smart Cart Cards)
        </label>
        <input
          id="b2b-direct-promo"
          type="text"
          value={directPromoNote}
          onChange={(e) => setDirectPromoNote(e.target.value)}
          placeholder="0% Commission Direct · Complimentary Mint Chutney over $40"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:outline-2 focus:outline-emerald-500"
        />
      </div>

      {errorMsg && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
          {errorMsg}
        </p>
      )}

      {savedBanner && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-3 text-xs text-emerald-200 space-y-2"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span className="font-semibold">{savedBanner}</span>
          </div>
          <button
            type="button"
            onClick={onPreviewVenueInDinerView}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            <span>Verify Live in Diner View</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
      >
        <HeartHandshake className="h-4 w-4" />
        <span>
          {saving
            ? "Syncing Direct Channel…"
            : "Save & Sync Direct Ordering Config"}
        </span>
      </button>
    </form>
  );
}

interface WinBackDraftPreset {
  nonce: number;
  venueId: string;
  menuItemId: string;
  changelog: string;
  promoCode: string;
}

interface WinBackLauncherFormProps {
  venue: Restaurant;
  ownerToken: string;
  venueDishes: MenuItem[];
  allDishReviewsCountForDish: (menuItemId: string) => {
    lowStarReviews: number;
    targetedCohort: number;
  };
  initialDishId: string;
  initialChangelog: string;
  initialPromoCode: string;
  onLaunched: (result: LaunchWinBackResult) => void;
  onPreviewDishInDinerView: (dish: MenuItem) => void;
}

function makeSuggestedPromoCode(
  dish: MenuItem,
  vType: VoucherType = "percentage",
  val = 25
): string {
  const token = dish.canonicalDishName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  const safeVal = Math.max(1, Math.round(Number(val) || (vType === "percentage" ? 25 : 8)));
  return vType === "fixed_aud"
    ? `${token || "CHEF"}${safeVal}OFF`
    : `${token || "CHEF"}${safeVal}`;
}

function WinBackLauncherForm({
  venue,
  ownerToken,
  venueDishes,
  allDishReviewsCountForDish,
  initialDishId,
  initialChangelog,
  initialPromoCode,
  onLaunched,
  onPreviewDishInDinerView,
}: WinBackLauncherFormProps) {
  const [menuItemId, setMenuItemId] = useState<string>(initialDishId);
  const [changelog, setChangelog] = useState<string>(initialChangelog);
  const [voucherType, setVoucherType] = useState<VoucherType>("percentage");
  const [voucherValue, setVoucherValue] = useState<string>("25");
  const [promoCode, setPromoCode] = useState<string>(initialPromoCode);
  const [promoCodeTouched, setPromoCodeTouched] = useState<boolean>(false);
  const [campaignTitle, setCampaignTitle] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [launchedResult, setLaunchedResult] =
    useState<LaunchWinBackResult | null>(null);

  const selectedDish =
    venueDishes.find((d) => d.id === menuItemId) ?? venueDishes[0];

  const handleDishSelect = (nextId: string) => {
    setMenuItemId(nextId);
    setPromoCodeTouched(false);
    const nextDish = venueDishes.find((d) => d.id === nextId);
    if (nextDish) {
      setPromoCode(
        makeSuggestedPromoCode(nextDish, voucherType, Number(voucherValue))
      );
      if (nextDish.recipeUpdateChangelog) {
        setChangelog(nextDish.recipeUpdateChangelog);
      } else {
        setChangelog(
          `Upgraded ${nextDish.name} kitchen prep: extended slow-simmer aromatherapy, balanced seasoning to order, and stepped up portion weight by 15%.`
        );
      }
    }
  };

  const handleSwitchVoucherType = (nextType: VoucherType) => {
    setVoucherType(nextType);
    const nextValStr = nextType === "percentage" ? "25" : "8";
    setVoucherValue(nextValStr);
    if (!promoCodeTouched && selectedDish) {
      setPromoCode(
        makeSuggestedPromoCode(selectedDish, nextType, Number(nextValStr))
      );
    }
  };

  const handleVoucherValueChange = (nextValStr: string) => {
    setVoucherValue(nextValStr);
    if (!promoCodeTouched && selectedDish) {
      setPromoCode(
        makeSuggestedPromoCode(selectedDish, voucherType, Number(nextValStr))
      );
    }
  };

  if (!selectedDish) return null;

  const { lowStarReviews, targetedCohort } = allDishReviewsCountForDish(
    selectedDish.id
  );

  // Projected recovery modeling ~38% re-order rate scoring 4.9★ on improved recipe
  const projectedReTastes = Math.max(4, Math.round(targetedCohort * 0.38));
  const projectedNewRating = roundToOneDecimal(
    Math.min(
      4.9,
      (selectedDish.dishRating * selectedDish.reviewCount +
        4.9 * Math.min(8, Math.ceil(projectedReTastes * 0.55))) /
        (selectedDish.reviewCount +
          Math.min(8, Math.ceil(projectedReTastes * 0.55)))
    )
  );
  const projectedRatingLift = roundToOneDecimal(
    Math.max(0.1, projectedNewRating - selectedDish.dishRating)
  );
  const projectedAnnualLtvAud = roundToCents(projectedReTastes * 185);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setLaunchedResult(null);

    try {
      const res = await fetch("/api/b2b/win-back", {
        method: "POST",
        headers: buildB2BJsonHeaders(ownerToken),
        body: JSON.stringify({
          restaurantId: venue.id,
          menuItemId: selectedDish.id,
          title: campaignTitle.trim() || undefined,
          recipeUpdateChangelog: changelog,
          voucherType,
          voucherValue: Number(voucherValue),
          promoCode,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Failed to launch win-back campaign.");
      }

      const result = payload.result as LaunchWinBackResult;
      setLaunchedResult(result);
      onLaunched(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to launch win-back campaign."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4"
    >
      <div>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
          Closed-Loop Reputation Recovery
        </span>
        <h4 className="text-base font-bold text-white">
          Launch &ldquo;Recipe Improved&rdquo; Win-Back Campaign
        </h4>
        <p className="text-xs text-slate-400 mt-0.5">
          Publishes a verified{" "}
          <span className="text-emerald-300 font-semibold">
            ✨ Chef Updated Recipe
          </span>{" "}
          badge + direct voucher code to past &lt; 4★ reviewers and live Dish
          Cards.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="winback-dish-select"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Target Menu Item
          </label>
          <select
            id="winback-dish-select"
            value={selectedDish.id}
            onChange={(e) => handleDishSelect(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:outline-2 focus:outline-amber-400"
          >
            {venueDishes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.dishRating.toFixed(1)}★ ·{" "}
                {formatAud(d.basePriceAud)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="winback-title-input"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Campaign Headline (Optional)
          </label>
          <input
            id="winback-title-input"
            type="text"
            value={campaignTitle}
            onChange={(e) => setCampaignTitle(e.target.value)}
            placeholder={`Chef Upgraded ${selectedDish.name} — Re-Taste Invite`}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="winback-changelog-textarea"
          className="block text-xs font-semibold text-slate-300 mb-1"
        >
          Chef Recipe Upgrade Changelog (Shown publicly to diners)
        </label>
        <textarea
          id="winback-changelog-textarea"
          rows={3}
          required
          value={changelog}
          onChange={(e) => setChangelog(e.target.value)}
          placeholder="Describe what changed in the kitchen (e.g. 18-hour overnight slow simmer + live coal ghee dhungar smoke)…"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
        />
      </div>

      <div className="grid gap-3.5 sm:grid-cols-3">
        <div>
          <span className="block text-xs font-semibold text-slate-300 mb-1">
            Voucher Type
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-700 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => handleSwitchVoucherType("percentage")}
              className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                voucherType === "percentage"
                  ? "bg-amber-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              % Off
            </button>
            <button
              type="button"
              onClick={() => handleSwitchVoucherType("fixed_aud")}
              className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                voucherType === "fixed_aud"
                  ? "bg-amber-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              $AUD Off
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="winback-voucher-value"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            {voucherType === "percentage"
              ? "Discount % (5–50%)"
              : "Fixed Discount ($2–$30 AUD)"}
          </label>
          <input
            id="winback-voucher-value"
            type="number"
            min={voucherType === "percentage" ? 5 : 2}
            max={voucherType === "percentage" ? 50 : 30}
            step={voucherType === "percentage" ? 1 : 0.5}
            value={voucherValue}
            onChange={(e) => handleVoucherValueChange(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white tabular-nums focus:outline-2 focus:outline-amber-400"
          />
        </div>

        <div>
          <label
            htmlFor="winback-promo-code"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Direct Promo Code
          </label>
          <input
            id="winback-promo-code"
            type="text"
            required
            value={promoCode}
            onChange={(e) => {
              setPromoCodeTouched(true);
              setPromoCode(e.target.value.toUpperCase());
            }}
            placeholder={
              voucherType === "fixed_aud" ? "DAALMA8OFF" : "COALDAAL25"
            }
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs font-bold uppercase text-amber-300 focus:outline-2 focus:outline-amber-400"
          />
        </div>
      </div>

      {/* Live Cohort & Projected Recovery Impact Box */}
      <div className="grid gap-2.5 sm:grid-cols-3 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-xs tabular-nums">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Targeted &lt; 4★ Cohort
          </div>
          <div className="mt-0.5 text-base font-extrabold text-white">
            {targetedCohort} local diners
          </div>
          <div className="text-[11px] text-slate-400">
            ({lowStarReviews} verified &lt; 4★ sample reviews)
          </div>
        </div>

        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Projected Star Recovery
          </div>
          <div className="mt-0.5 text-base font-extrabold text-emerald-400">
            {selectedDish.dishRating.toFixed(1)}★ →{" "}
            {projectedNewRating.toFixed(1)}★
          </div>
          <div className="text-[11px] text-emerald-300/80">
            +{projectedRatingLift.toFixed(1)}★ dish lift (~{projectedReTastes}{" "}
            re-tastes)
          </div>
        </div>

        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Projected Recovered LTV
          </div>
          <div className="mt-0.5 text-base font-extrabold text-amber-300">
            {formatAud(projectedAnnualLtvAud)}/yr
          </div>
          <div className="text-[11px] text-slate-400">
            Direct repeat regulars retained
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
          {errorMsg}
        </p>
      )}

      {launchedResult && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/50 bg-emerald-950/60 p-3.5 text-xs text-emerald-100 space-y-2"
        >
          <div className="flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Win-Back Campaign Live ({launchedResult.campaign.promoCode}) —{" "}
                {launchedResult.campaign.targetedReviewerCount} past &lt; 4★
                diners invited!
              </p>
              <p className="text-emerald-200/90 mt-0.5">
                {launchedResult.updatedMenuItem.name} now carries the verified{" "}
                <strong>✨ Chef Updated Recipe</strong> badge across Diner View,
                and any linked Diagnostic Alert has been marked{" "}
                <strong>Resolved</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onPreviewDishInDinerView(launchedResult.updatedMenuItem)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            <span>
              Inspect &ldquo;{launchedResult.updatedMenuItem.name}&rdquo; Badge
              in Diner View
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition-colors cursor-pointer"
      >
        <Rocket className="h-4 w-4" />
        <span>
          {submitting
            ? "Publishing Recipe Upgrade & Inviting Diners…"
            : `🚀 Publish Recipe Upgrade & Launch ${promoCode || "WINBACK"}`}
        </span>
      </button>
    </form>
  );
}

export function B2BOwnerPortal({
  db,
  selectedCity,
  onDatabaseUpdated,
  onPreviewInDinerView,
}: B2BOwnerPortalProps) {
  const ownerToken = useSyncExternalStore(
    subscribeB2BToken,
    getB2BTokenClientSnapshot,
    getB2BTokenServerSnapshot
  );
  const [isTokenPopoverOpen, setIsTokenPopoverOpen] = useState(false);
  const [tokenInputDraft, setTokenInputDraft] = useState("");
  const [alertErrorMsg, setAlertErrorMsg] = useState<string | null>(null);

  const handleSaveOwnerToken = (nextToken: string) => {
    try {
      const clean = nextToken.trim();
      if (clean) {
        window.sessionStorage.setItem(B2B_TOKEN_SESSION_KEY, clean);
      } else {
        window.sessionStorage.removeItem(B2B_TOKEN_SESSION_KEY);
      }
      window.dispatchEvent(new Event(B2B_TOKEN_EVENT));
    } catch {
      // Ignore sessionStorage errors
    }
    setIsTokenPopoverOpen(false);
  };

  const defaultVenueIdForCity =
    selectedCity === "Melbourne"
      ? "rest-flinders-pavilion"
      : "rest-crown-spice";

  const [manualVenueSelection, setManualVenueSelection] = useState<{
    cityScope: CityFilter;
    venueId: string;
  } | null>(null);

  const activeVenueId =
    manualVenueSelection && manualVenueSelection.cityScope === selectedCity
      ? manualVenueSelection.venueId
      : defaultVenueIdForCity;

  const activeVenue =
    db.restaurants.find((r) => r.id === activeVenueId) ?? db.restaurants[0];

  const handleSelectVenue = (venueId: string) => {
    setManualVenueSelection({ cityScope: selectedCity, venueId });
  };

  // Dish radar selection defaults to the venue's lowest-rated / Paradox dish
  const venueDishes = useMemo(
    () =>
      db.menuItems
        .filter((m) => m.restaurantId === activeVenue.id)
        .sort((a, b) => a.dishRating - b.dishRating),
    [db.menuItems, activeVenue.id]
  );

  const defaultParadoxDish = venueDishes[0];

  const [radarDishSelection, setRadarDishSelection] = useState<{
    venueId: string;
    dishId: string;
  } | null>(null);

  const selectedRadarDish =
    (radarDishSelection?.venueId === activeVenue.id
      ? venueDishes.find((d) => d.id === radarDishSelection.dishId)
      : undefined) ?? defaultParadoxDish;

  // Interactive ROI Calculator Sliders
  const [monthlyConvertedOrders, setMonthlyConvertedOrders] =
    useState<number>(150);
  const [avgDirectBasketAud, setAvgDirectBasketAud] = useState<number>(54);

  // Alert status mutation loading state
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [showAllNetworkCampaigns, setShowAllNetworkCampaigns] =
    useState<boolean>(true);

  // Win-back prefill state triggered from Alert Cards or Dish Matrix
  const [winBackPreset, setWinBackPreset] =
    useState<WinBackDraftPreset | null>(null);

  const diagnosticsRef = useRef<HTMLElement>(null);
  const radarRef = useRef<HTMLElement>(null);
  const directRef = useRef<HTMLElement>(null);
  const winBackRef = useRef<HTMLElement>(null);

  // Venue-specific alerts, campaigns, and direct orders
  const venueAlerts = useMemo(
    () => db.diagnosticAlerts.filter((a) => a.restaurantId === activeVenue.id),
    [db.diagnosticAlerts, activeVenue.id]
  );

  const venueCampaigns = useMemo(
    () => db.winBackCampaigns.filter((c) => c.restaurantId === activeVenue.id),
    [db.winBackCampaigns, activeVenue.id]
  );

  const displayedCampaigns: WinBackCampaign[] = showAllNetworkCampaigns
    ? [
        ...venueCampaigns,
        ...db.winBackCampaigns.filter((c) => c.restaurantId !== activeVenue.id),
      ]
    : venueCampaigns;

  const venueDirectOrders = useMemo(
    () => db.directOrders.filter((o) => o.restaurantId === activeVenue.id),
    [db.directOrders, activeVenue.id]
  );

  // KPI computations
  const dishWeightedAvg = useMemo(() => {
    const totalReviews = venueDishes.reduce((acc, d) => acc + d.reviewCount, 0);
    if (totalReviews === 0) return activeVenue.venueRating;
    const weightedSum = venueDishes.reduce(
      (acc, d) => acc + d.dishRating * d.reviewCount,
      0
    );
    return roundToOneDecimal(weightedSum / totalReviews);
  }, [venueDishes, activeVenue.venueRating]);

  const monthlyRevenueAtRiskAud = useMemo(
    () =>
      venueAlerts
        .filter((a) => a.status !== "resolved" && a.severity !== "opportunity")
        .reduce((acc, a) => acc + a.estimatedMonthlyRevenueAtRiskAud, 0),
    [venueAlerts]
  );

  const monthlyOpportunityUpsideAud = useMemo(
    () =>
      venueAlerts
        .filter((a) => a.status !== "resolved" && a.severity === "opportunity")
        .reduce((acc, a) => acc + a.estimatedMonthlyRevenueAtRiskAud, 0),
    [venueAlerts]
  );

  // 30% Aggregator Commission ROI Math
  const monthlyDirectGmvAud = roundToCents(
    monthlyConvertedOrders * avgDirectBasketAud
  );
  const grossAggregatorTaxSavedAud = roundToCents(monthlyDirectGmvAud * 0.3);
  const netMonthlyRetainedProfitAud = roundToCents(
    grossAggregatorTaxSavedAud - BOTTOMUP_PRO_MONTHLY_AUD
  );
  const annualisedRetainedProfitAud = roundToCents(
    netMonthlyRetainedProfitAud * 12
  );
  const breakEvenMonthlyOrders = Math.max(
    1,
    Math.ceil(
      BOTTOMUP_PRO_MONTHLY_AUD / Math.max(1, avgDirectBasketAud * 0.3)
    )
  );

  const realizedDirectSavedAud = useMemo(
    () =>
      roundToCents(
        venueDirectOrders.reduce((acc, o) => acc + o.savedVsAggregatorAud, 0)
      ),
    [venueDirectOrders]
  );

  // 5km Competitor Dish Radar Benchmark
  const radarBenchmark = useMemo(() => {
    if (!selectedRadarDish) return null;
    return get5kmDishBenchmarks(
      selectedRadarDish,
      activeVenue,
      db.menuItems,
      db.restaurants,
      5
    );
  }, [selectedRadarDish, activeVenue, db.menuItems, db.restaurants]);

  const top5kmLeader = radarBenchmark?.peers[0] ?? null;

  const restaurantMap = useMemo(
    () => new Map(db.restaurants.map((r) => [r.id, r])),
    [db.restaurants]
  );
  const menuItemMap = useMemo(
    () => new Map(db.menuItems.map((m) => [m.id, m])),
    [db.menuItems]
  );

  const handleUpdateAlertStatus = async (
    alertId: string,
    status: DiagnosticAlertStatus
  ) => {
    setUpdatingAlertId(alertId);
    setAlertErrorMsg(null);
    try {
      const res = await fetch("/api/b2b/alerts", {
        method: "PATCH",
        headers: buildB2BJsonHeaders(ownerToken),
        body: JSON.stringify({ alertId, status }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        setAlertErrorMsg(
          payload.error || "Failed to update diagnostic alert."
        );
        return;
      }
      if (payload.alert) {
        const updatedAlert = payload.alert as DiagnosticAlert;
        onDatabaseUpdated(
          (prev) => ({
            ...prev,
            diagnosticAlerts: prev.diagnosticAlerts.map((a) =>
              a.id === updatedAlert.id ? updatedAlert : a
            ),
            lastUpdatedAt: new Date().toISOString(),
          }),
          `Diagnostic alert marked as ${updatedAlert.status}.`
        );
      }
    } catch {
      setAlertErrorMsg("Unable to reach B2B alert endpoint.");
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const handlePrefillWinBack = (dish: MenuItem, alertForDish?: DiagnosticAlert) => {
    const suggestedChangelog =
      alertForDish?.recommendedFix ??
      dish.recipeUpdateChangelog ??
      `Upgraded ${dish.name}: extended slow-cooked aromatic base, freshly toasted spices, and increased portion weight by 15%.`;

    setWinBackPreset((prev) => ({
      nonce: (prev?.nonce ?? 0) + 1,
      venueId: activeVenue.id,
      menuItemId: dish.id,
      changelog: suggestedChangelog,
      promoCode: makeSuggestedPromoCode(dish),
    }));

    winBackRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activePresetForVenue =
    winBackPreset && winBackPreset.venueId === activeVenue.id
      ? winBackPreset
      : null;

  const defaultWinBackDish = defaultParadoxDish ?? venueDishes[0];
  const defaultAlertForWinBackDish = venueAlerts.find(
    (a) => a.menuItemId === defaultWinBackDish?.id
  );

  const featuredDemoVenues: { id: string; badge: string }[] = [
    {
      id: "rest-crown-spice",
      badge: "Crown St Spice Room (SYD · Critical Daal Paradox)",
    },
    {
      id: "rest-oxford-moderne",
      badge: "Oxford Moderne (SYD · Direct OFF — Enable Live!)",
    },
    {
      id: "rest-flinders-pavilion",
      badge: "Flinders Lane Pavilion (MEL · CBD Paradox + Direct OFF)",
    },
    {
      id: "rest-glebe-dhaba",
      badge: "Glebe Point Dhaba (SYD · #1 Hidden Gem Leader)",
    },
    {
      id: "rest-chapel-hawker",
      badge: "Chapel St Hawker (MEL · Active WOKHEI25 Win-Back)",
    },
  ];

  return (
    <div className="bg-slate-950 text-slate-100 flex-1">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-7">
        {/* ================= EXECUTIVE HEADER & VENUE SWITCHER ================= */}
        <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/60 p-6 shadow-xl space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="inline-flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>BottomUp for Restaurants · B2B Owner Suite</span>
                </span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 border border-slate-700 tabular-nums">
                  ABN {activeVenue.abn} · {activeVenue.suburb},{" "}
                  {activeVenue.state}
                </span>
              </div>

              <h1 className="font-editorial text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {activeVenue.name} — Dish Intelligence & Zero-Commission Console
              </h1>

              <p className="max-w-3xl text-xs sm:text-sm text-slate-300 leading-relaxed">
                Spot the single underperforming plate dragging down your{" "}
                <strong className="text-white">
                  {activeVenue.venueRating.toFixed(1)}★
                </strong>{" "}
                reputation before diners churn, benchmark against every kitchen
                within <strong className="text-amber-300">5.0 km</strong>,
                convert 30%-taxed delivery orders into{" "}
                <strong className="text-emerald-300">
                  0%-Commission Direct
                </strong>{" "}
                regulars, and invite disappointed diners back when Chef upgrades
                the recipe.
              </p>
            </div>

            {/* Live Sync Diner Preview CTA + Optional Production Token Pill */}
            <div className="relative flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTokenInputDraft(ownerToken);
                  setIsTokenPopoverOpen((v) => !v);
                }}
                title="Optional: set x-b2b-owner-token when B2B_OWNER_ACCESS_TOKEN is enabled in production"
                className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-3 text-xs font-bold transition-colors cursor-pointer ${
                  ownerToken
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white"
                }`}
              >
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {ownerToken ? "🔐 Token Active" : "🔐 Production Token"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onPreviewInDinerView(activeVenue)}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-xs font-extrabold text-slate-950 shadow-lg hover:bg-emerald-400 transition-all cursor-pointer"
              >
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-950 opacity-60" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-slate-950" />
                </span>
                <span>🟢 Live Sync Active — Preview in Diner View ↗</span>
              </button>

              {isTokenPopoverOpen && (
                <div className="w-full sm:w-80 sm:absolute sm:right-0 sm:top-14 z-30 rounded-2xl border border-slate-700 bg-slate-950 p-4 shadow-2xl space-y-2.5">
                  <div className="text-xs font-bold text-white">
                    🔐 B2B Owner Access Token (Session)
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Optional in local demo mode. When{" "}
                    <code className="text-amber-300">
                      B2B_OWNER_ACCESS_TOKEN
                    </code>{" "}
                    is set in production, enter it here to send{" "}
                    <code className="text-emerald-300">x-b2b-owner-token</code>.
                  </p>
                  <input
                    type="password"
                    value={tokenInputDraft}
                    onChange={(e) => setTokenInputDraft(e.target.value)}
                    placeholder="Paste owner token…"
                    aria-label="B2B owner access token"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:outline-2 focus:outline-amber-400"
                  />
                  <div className="flex items-center justify-end gap-2">
                    {ownerToken && (
                      <button
                        type="button"
                        onClick={() => handleSaveOwnerToken("")}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsTokenPopoverOpen(false)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveOwnerToken(tokenInputDraft)}
                      className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      Save in Session
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Managed Venue Switcher + Flagship Story Quick-Pills */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 text-amber-400 shrink-0" />
                <label
                  htmlFor="b2b-managed-venue-select"
                  className="text-xs font-extrabold uppercase tracking-wider text-slate-300"
                >
                  Switch Managed Venue ({db.restaurants.length} AU Venues):
                </label>
              </div>

              <select
                id="b2b-managed-venue-select"
                value={activeVenue.id}
                onChange={(e) => handleSelectVenue(e.target.value)}
                className="w-full md:w-auto md:min-w-[380px] rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white focus:outline-2 focus:outline-emerald-500 cursor-pointer"
              >
                {db.restaurants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.suburb}, {v.city} ({v.venueRating.toFixed(1)}★
                    · {v.directOrderAvailable ? "Direct ON" : "Direct OFF"})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-400 mr-1">
                Demo Spotlights:
              </span>
              {featuredDemoVenues.map((fv) => {
                const isSelected = activeVenue.id === fv.id;
                return (
                  <button
                    key={fv.id}
                    type="button"
                    onClick={() => handleSelectVenue(fv.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-amber-400 text-slate-950 border-amber-400 font-extrabold"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500 hover:text-white"
                    }`}
                  >
                    {fv.badge}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-KPI Executive Summary Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Venue ★ vs Dish-Weighted ★</span>
                <Star className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-white">
                  {activeVenue.venueRating.toFixed(1)}★
                </span>
                <span className="text-xs text-slate-400">sign vs</span>
                <span
                  className={`text-lg font-extrabold ${
                    dishWeightedAvg >= activeVenue.venueRating
                      ? "text-emerald-400"
                      : "text-amber-300"
                  }`}
                >
                  {dishWeightedAvg.toFixed(1)}★ plates
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Across {venueDishes.length} dishes &{" "}
                {activeVenue.venueReviewCount} venue reviews
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>
                  {monthlyRevenueAtRiskAud > 0
                    ? "Monthly Revenue at Risk"
                    : monthlyOpportunityUpsideAud > 0
                    ? "Monthly Hidden-Gem Upside"
                    : "Monthly Revenue at Risk"}
                </span>
                <ShieldAlert
                  className={`h-4 w-4 ${
                    monthlyRevenueAtRiskAud > 0
                      ? "text-rose-400"
                      : "text-emerald-400"
                  }`}
                />
              </div>
              <div
                className={`mt-1.5 text-2xl font-extrabold ${
                  monthlyRevenueAtRiskAud > 0
                    ? "text-rose-400"
                    : "text-emerald-400"
                }`}
              >
                {monthlyRevenueAtRiskAud > 0
                  ? `${formatAud(monthlyRevenueAtRiskAud)}/mo`
                  : monthlyOpportunityUpsideAud > 0
                  ? `+${formatAud(monthlyOpportunityUpsideAud)}/mo`
                  : "$0.00 — All Clear!"}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {monthlyRevenueAtRiskAud > 0
                  ? "Unresolved dish-paradox churn exposure"
                  : monthlyOpportunityUpsideAud > 0
                  ? "Direct bundle upside from #1 local plate"
                  : "Zero unresolved dish-drag alerts"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Direct Commission Saved</span>
                <DollarSign className="h-4 w-4 text-emerald-400" />
              </div>
              <div
                className={`mt-1.5 text-2xl font-extrabold ${
                  netMonthlyRetainedProfitAud >= 0
                    ? "text-emerald-400"
                    : "text-amber-300"
                }`}
              >
                {formatSignedAud(netMonthlyRetainedProfitAud)}/mo
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Proj. net at {monthlyConvertedOrders} orders ·{" "}
                {venueDirectOrders.length} live direct orders (
                {formatAud(realizedDirectSavedAud)} diner fees saved)
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Active Win-Back Campaigns</span>
                <Megaphone className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-white">
                {venueCampaigns.filter((c) => c.status === "active").length}{" "}
                venue ·{" "}
                <span className="text-base font-bold text-amber-300">
                  {
                    db.winBackCampaigns.filter((c) => c.status === "active")
                      .length
                  }{" "}
                  network
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {db.winBackCampaigns.reduce(
                  (acc, c) => acc + c.targetedReviewerCount,
                  0
                )}{" "}
                diners invited ·{" "}
                {db.winBackCampaigns.reduce(
                  (acc, c) => acc + c.redemptionsCount,
                  0
                )}{" "}
                verified re-tastes
              </p>
            </div>
          </div>

          {/* Pillar Quick-Jump Navigation */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                diagnosticsRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              <span>1. Dish Diagnostics & Alerts</span>
            </button>
            <button
              type="button"
              onClick={() =>
                radarRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-sky-400" />
              <span>2. 5 km Competitor Dish Radar</span>
            </button>
            <button
              type="button"
              onClick={() =>
                directRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              <Sliders className="h-3.5 w-3.5 text-emerald-400" />
              <span>3. 0%-Direct Config & 30% Tax ROI</span>
            </button>
            <button
              type="button"
              onClick={() =>
                winBackRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              <Rocket className="h-3.5 w-3.5 text-amber-400" />
              <span>4. Recipe Win-Back Launcher</span>
            </button>
          </div>
        </section>

        {/* ================= PILLAR 1: DISH DIAGNOSTICS & ALERTS ================= */}
        <section
          ref={diagnosticsRef}
          aria-label="Pillar 1: Dish-Level Diagnostics and Early-Warning Alerts"
          className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400">
                Pillar 1 · Early-Warning Culinary Telemetry
              </span>
              <h2 className="font-editorial text-xl font-bold text-white sm:text-2xl">
                Dish-Level Diagnostics & Paradox Alerts
              </h2>
            </div>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 border border-slate-700 tabular-nums">
              {venueAlerts.length}{" "}
              {venueAlerts.length === 1 ? "alert" : "alerts"} for{" "}
              {activeVenue.name}
            </span>
          </div>

          {alertErrorMsg && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
              {alertErrorMsg}
            </p>
          )}

          {/* Venue Alert Cards */}
          {venueAlerts.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {venueAlerts.map((alert) => {
                const targetDish = menuItemMap.get(alert.menuItemId);
                const isUpdating = updatingAlertId === alert.id;

                const severityStyles =
                  alert.severity === "critical"
                    ? "border-rose-500/40 bg-rose-950/30"
                    : alert.severity === "warning"
                    ? "border-amber-500/40 bg-amber-950/25"
                    : "border-emerald-500/40 bg-emerald-950/25";

                return (
                  <article
                    key={alert.id}
                    className={`rounded-2xl border p-5 space-y-3.5 ${severityStyles}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                            alert.severity === "critical"
                              ? "bg-rose-500 text-white"
                              : alert.severity === "warning"
                              ? "bg-amber-400 text-slate-950"
                              : "bg-emerald-400 text-slate-950"
                          }`}
                        >
                          {alert.severity}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                            alert.status === "resolved"
                              ? "bg-emerald-950 text-emerald-300 border-emerald-500/40"
                              : alert.status === "acknowledged"
                              ? "bg-amber-950 text-amber-300 border-amber-500/40"
                              : "bg-slate-900 text-slate-200 border-slate-700"
                          }`}
                        >
                          Status: {alert.status}
                        </span>
                      </div>

                      <span className="text-xs font-extrabold text-slate-200 tabular-nums">
                        {alert.severity === "opportunity" ? "Upside " : "Risk "}
                        {formatAud(alert.estimatedMonthlyRevenueAtRiskAud)}/mo
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-white leading-snug">
                      {alert.title}
                    </h3>

                    {alert.topComplaintTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">
                          Recurring diner tags:
                        </span>
                        {alert.topComplaintTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-rose-950/90 px-2 py-0.5 text-[11px] font-semibold text-rose-200 border border-rose-500/30"
                          >
                            ! &ldquo;{tag}&rdquo;
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-950/80 p-3 border border-slate-800 space-y-2 text-xs">
                      <p className="text-slate-300 leading-relaxed">
                        <strong className="text-white">Root Cause: </strong>
                        {alert.rootCauseHypothesis}
                      </p>
                      <p className="text-emerald-300 leading-relaxed">
                        <strong className="text-emerald-200">
                          Recommended Kitchen Action:{" "}
                        </strong>
                        {alert.recommendedFix}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {alert.status === "open" && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleUpdateAlertStatus(alert.id, "acknowledged")
                            }
                            className="rounded-xl border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                          >
                            Acknowledge
                          </button>
                        )}

                        {alert.status !== "resolved" ? (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleUpdateAlertStatus(alert.id, "resolved")
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-900/60 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Resolve</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleUpdateAlertStatus(alert.id, "open")
                            }
                            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                          >
                            Reopen Alert
                          </button>
                        )}
                      </div>

                      {targetDish && alert.severity !== "opportunity" && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePrefillWinBack(targetDish, alert)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
                        >
                          <Rocket className="h-3.5 w-3.5" />
                          <span>🚀 Fix Recipe & Launch Win-Back</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-5 flex items-center gap-3 text-xs text-emerald-200">
              <ShieldCheck className="h-6 w-6 text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-sm text-white">
                  Zero Dish-Paradox Warnings on {activeVenue.name}
                </p>
                <p className="text-emerald-200/80 mt-0.5">
                  Every dish on your menu tracks within healthy tolerance of
                  your {activeVenue.venueRating.toFixed(1)}★ venue score.
                </p>
              </div>
            </div>
          )}

          {/* Full-Menu Dish Health Matrix */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Full-Menu Dish Health Matrix ({venueDishes.length} Plates · Sorted
              Lowest → Highest ★)
            </h3>

            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/80">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-bold">Menu Dish</th>
                    <th className="px-3 py-3 font-bold">Dish ★ vs Venue</th>
                    <th className="px-3 py-3 font-bold">
                      Sub-Scores (T / P / V / S)
                    </th>
                    <th className="px-3 py-3 font-bold">Base $AUD</th>
                    <th className="px-3 py-3 font-bold">Key Diner Signals</th>
                    <th className="px-4 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {venueDishes.map((dish) => {
                    const paradox = computeParadoxMetrics(
                      dish.dishRating,
                      activeVenue.venueRating
                    );
                    const activeWb = db.winBackCampaigns.find(
                      (c) => c.menuItemId === dish.id && c.status === "active"
                    );
                    const linkedAlert = venueAlerts.find(
                      (a) => a.menuItemId === dish.id
                    );

                    return (
                      <tr
                        key={dish.id}
                        className="hover:bg-slate-900/60 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-white">{dish.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span>{dish.category}</span>
                            <span>·</span>
                            <span>{dish.reviewCount} reviews</span>
                            {(dish.recipeUpdatedAt || activeWb) && (
                              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                                ✨ Recipe Updated
                                {activeWb ? ` (${activeWb.promoCode})` : ""}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-white">
                              {dish.dishRating.toFixed(1)}★
                            </span>
                            <ParadoxBadge paradox={paradox} size="sm" />
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-slate-300">
                          {dish.tasteAvg.toFixed(1)} /{" "}
                          {dish.portionAvg.toFixed(1)} /{" "}
                          {dish.valueAvg.toFixed(1)} /{" "}
                          {dish.spiceAccuracyAvg.toFixed(1)}
                        </td>

                        <td className="px-3 py-3.5 font-bold text-slate-200">
                          {formatAud(dish.basePriceAud)}
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {dish.constructiveTags.length > 0
                              ? dish.constructiveTags.slice(0, 2).map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-rose-950/80 px-2 py-0.5 text-[10px] font-semibold text-rose-200 border border-rose-500/30"
                                  >
                                    ! {t}
                                  </span>
                                ))
                              : dish.topSentimentTags.slice(0, 2).map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-emerald-950/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/30"
                                  >
                                    + {t}
                                  </span>
                                ))}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setRadarDishSelection({
                                  venueId: activeVenue.id,
                                  dishId: dish.id,
                                });
                                radarRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                });
                              }}
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-800 cursor-pointer"
                            >
                              5km Radar
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handlePrefillWinBack(dish, linkedAlert)
                              }
                              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                            >
                              Win-Back 🚀
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onPreviewInDinerView(activeVenue, dish)
                              }
                              title="Inspect this dish in Diner View"
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ================= PILLAR 2: 5 KM COMPETITOR DISH RADAR ================= */}
        <section
          ref={radarRef}
          aria-label="Pillar 2: 5 km Competitor Dish Radar"
          className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-5"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                Pillar 2 · Hyper-Local Haversine Benchmarking (&le; 5.0 km)
              </span>
              <h2 className="font-editorial text-xl font-bold text-white sm:text-2xl">
                5 km {activeVenue.city} Competitor Dish Radar
              </h2>
            </div>

            {selectedRadarDish && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="radar-dish-picker"
                  className="text-xs font-bold text-slate-300 shrink-0"
                >
                  Benchmark Dish:
                </label>
                <select
                  id="radar-dish-picker"
                  value={selectedRadarDish.id}
                  onChange={(e) =>
                    setRadarDishSelection({
                      venueId: activeVenue.id,
                      dishId: e.target.value,
                    })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white focus:outline-2 focus:outline-sky-400 cursor-pointer"
                >
                  {venueDishes.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.canonicalDishName} · {d.dishRating.toFixed(1)}
                      ★)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {selectedRadarDish && radarBenchmark && (
            <>
              {/* 4 Side-by-Side Radar Metric Cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Local Rank in 5 km
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    #{radarBenchmark.targetRank}{" "}
                    <span className="text-sm font-semibold text-slate-400">
                      of {radarBenchmark.peerCount}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-sky-300">
                    {radarBenchmark.canonicalDishName} kitchens &le; 5.0 km
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Dish ★ vs 5 km Avg
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span
                      className={`text-2xl font-extrabold ${
                        selectedRadarDish.dishRating >=
                        radarBenchmark.peerAvgDishRating
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {selectedRadarDish.dishRating.toFixed(1)}★
                    </span>
                    <span className="text-xs text-slate-400">
                      vs {radarBenchmark.peerAvgDishRating.toFixed(1)}★ peer avg
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {roundToOneDecimal(
                      selectedRadarDish.dishRating -
                        radarBenchmark.peerAvgDishRating
                    ) >= 0
                      ? "+"
                      : ""}
                    {roundToOneDecimal(
                      selectedRadarDish.dishRating -
                        radarBenchmark.peerAvgDishRating
                    ).toFixed(1)}
                    ★ vs neighbourhood mean
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Base Price $AUD vs 5 km Avg
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-white">
                      {formatAud(selectedRadarDish.basePriceAud)}
                    </span>
                    <span className="text-xs text-slate-400">
                      vs {formatAud(radarBenchmark.peerAvgPriceAud)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {selectedRadarDish.basePriceAud >
                    radarBenchmark.peerAvgPriceAud
                      ? `+${formatAud(
                          roundToCents(
                            selectedRadarDish.basePriceAud -
                              radarBenchmark.peerAvgPriceAud
                          )
                        )} premium above peers`
                      : `${formatAud(
                          roundToCents(
                            radarBenchmark.peerAvgPriceAud -
                              selectedRadarDish.basePriceAud
                          )
                        )} sharper value than peers`}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Verified Dish Review Volume
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-white">
                    {selectedRadarDish.reviewCount} reviews
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {radarBenchmark.peers.reduce(
                      (acc, p) => acc + p.menuItem.reviewCount,
                      0
                    )}{" "}
                    total {radarBenchmark.canonicalDishName} reviews in 5 km
                  </div>
                </div>
              </div>

              {/* Rival Winning Tags vs Your Complaint Tags Contrast */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                      🏆 #1 5 km Rival Winning Tags
                    </span>
                    {top5kmLeader && (
                      <span className="text-xs font-bold text-white tabular-nums">
                        {top5kmLeader.restaurant.name} (
                        {top5kmLeader.menuItem.dishRating.toFixed(1)}★ ·{" "}
                        {formatAud(top5kmLeader.menuItem.basePriceAud)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(top5kmLeader?.menuItem.topSentimentTags ?? []).map(
                      (tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200 border border-emerald-400/40"
                        >
                          ✓ &ldquo;{tag}&rdquo;
                        </span>
                      )
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                      ⚠️ Your Constructive / Complaint Tags
                    </span>
                    <span className="text-xs font-bold text-white tabular-nums">
                      {selectedRadarDish.name} (
                      {selectedRadarDish.dishRating.toFixed(1)}★)
                    </span>
                  </div>
                  {selectedRadarDish.constructiveTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedRadarDish.constructiveTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-200 border border-rose-400/40"
                        >
                          ! &ldquo;{tag}&rdquo;
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-300 pt-1">
                      Zero recurring complaint tags — your kitchen leads or
                      matches top local sentiment!
                    </p>
                  )}
                </div>
              </div>

              {/* Side-by-Side 5 km Peer Leaderboard */}
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/80">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-bold">5km Rank</th>
                      <th className="px-3 py-3 font-bold">Venue & Suburb</th>
                      <th className="px-3 py-3 font-bold">Distance</th>
                      <th className="px-3 py-3 font-bold">Dish ★</th>
                      <th className="px-3 py-3 font-bold">Venue Sign ★</th>
                      <th className="px-3 py-3 font-bold">Base Price</th>
                      <th className="px-4 py-3 font-bold">Top Diner Tags</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {radarBenchmark.peers.map((peer) => {
                      const isYours = peer.restaurant.id === activeVenue.id;
                      return (
                        <tr
                          key={peer.menuItem.id}
                          className={
                            isYours
                              ? "bg-amber-400/10"
                              : "hover:bg-slate-900/50"
                          }
                        >
                          <td className="px-4 py-3 font-extrabold text-white">
                            #{peer.rankInRadius}
                            {isYours && (
                              <span className="ml-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                                YOU
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-bold text-white">
                              {peer.restaurant.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {peer.menuItem.name} · {peer.restaurant.suburb}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-slate-300">
                            {peer.distanceKm === 0
                              ? "0.0 km (Your Kitchen)"
                              : `${peer.distanceKm.toFixed(1)} km`}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-lg px-2 py-1 font-extrabold ${
                                peer.menuItem.dishRating >= 4.5
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : peer.menuItem.dishRating < 3.8
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-slate-800 text-white"
                              }`}
                            >
                              {peer.menuItem.dishRating.toFixed(1)}★
                            </span>
                          </td>
                          <td className="px-3 py-3 text-slate-300">
                            {peer.restaurant.venueRating.toFixed(1)}★ (
                            {peer.paradox.shortDeltaText})
                          </td>
                          <td className="px-3 py-3 font-bold text-white">
                            {formatAud(peer.menuItem.basePriceAud)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {peer.menuItem.topSentimentTags
                                .slice(0, 2)
                                .map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200"
                                  >
                                    &ldquo;{t}&rdquo;
                                  </span>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* ====== PILLAR 3: 0% DIRECT CONFIGURATOR + 30% APP TAX ROI ====== */}
        <section
          ref={directRef}
          aria-label="Pillar 3: Zero-Commission Direct Ordering and ROI Calculator"
          className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-6"
        >
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
              Pillar 3 · Escape the 30% Delivery App Tax
            </span>
            <h2 className="font-editorial text-xl font-bold text-white sm:text-2xl">
              0%-Commission Direct Ordering & Margin Recovery Calculator
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 6 cols: Keyed Live Direct Ordering Configurator */}
            <div className="lg:col-span-6">
              <DirectConfigForm
                key={`${activeVenue.id}-${activeVenue.directOrderAvailable}-${activeVenue.directDeliveryFlatFeeAud}-${activeVenue.minimumDirectOrderAud}`}
                venue={activeVenue}
                ownerToken={ownerToken}
                onSaved={(result) =>
                  onDatabaseUpdated(
                    (prev) => ({
                      ...prev,
                      restaurants: prev.restaurants.map((r) =>
                        r.id === result.updatedRestaurant.id
                          ? result.updatedRestaurant
                          : r
                      ),
                      partnerListings: result.partnerListings,
                      lastUpdatedAt: new Date().toISOString(),
                    }),
                    `Updated Direct Ordering for ${result.updatedRestaurant.name} — live in Diner View!`
                  )
                }
                onPreviewVenueInDinerView={() =>
                  onPreviewInDinerView(activeVenue)
                }
              />
            </div>

            {/* Right 6 cols: Interactive 30% App Tax ROI Calculator */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 tabular-nums">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    Interactive Margin Simulator · AUD $
                  </span>
                  <h4 className="text-base font-bold text-white">
                    30% Aggregator Commission vs BottomUp Pro ($199/mo Flat)
                  </h4>
                </div>
                <TrendingUp className="h-5 w-5 text-emerald-400 shrink-0" />
              </div>

              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <label
                      htmlFor="roi-orders-slider"
                      className="text-slate-300"
                    >
                      Monthly Orders Converted to BottomUp Direct
                    </label>
                    <span className="rounded-lg bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300 border border-emerald-500/30">
                      {monthlyConvertedOrders} orders / mo
                    </span>
                  </div>
                  <input
                    id="roi-orders-slider"
                    type="range"
                    min={5}
                    max={600}
                    step={5}
                    value={monthlyConvertedOrders}
                    onChange={(e) =>
                      setMonthlyConvertedOrders(Number(e.target.value))
                    }
                    className="mt-2 w-full accent-emerald-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>5 orders/mo</span>
                    <span>
                      Break-even: {breakEvenMonthlyOrders} orders/mo
                    </span>
                    <span>600 orders/mo</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <label
                      htmlFor="roi-basket-slider"
                      className="text-slate-300"
                    >
                      Average Direct Basket Size ($AUD)
                    </label>
                    <span className="text-white">
                      {formatAud(avgDirectBasketAud)}
                    </span>
                  </div>
                  <input
                    id="roi-basket-slider"
                    type="range"
                    min={28}
                    max={120}
                    step={2}
                    value={avgDirectBasketAud}
                    onChange={(e) =>
                      setAvgDirectBasketAud(Number(e.target.value))
                    }
                    className="mt-2 w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-[11px] text-slate-300">
                💡{" "}
                <strong className="text-white">
                  Break-Even Threshold: {breakEvenMonthlyOrders} direct
                  orders/month
                </strong>{" "}
                at {formatAud(avgDirectBasketAud)} avg basket covers your entire
                $199/mo BottomUp Pro plan — every order from #
                {breakEvenMonthlyOrders + 1} onward is 100% retained margin!
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-rose-500/30 bg-rose-950/25 p-3.5">
                  <div className="text-[10px] font-bold uppercase text-rose-300">
                    30% Aggregator Cut Avoided
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-rose-300">
                    {formatAud(grossAggregatorTaxSavedAud)}/mo
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    On {formatAud(monthlyDirectGmvAud)} monthly direct GMV
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 p-3.5">
                  <div className="text-[10px] font-bold uppercase text-emerald-300">
                    Net Kitchen Margin Kept
                  </div>
                  <div
                    className={`mt-1 text-xl font-extrabold ${
                      netMonthlyRetainedProfitAud >= 0
                        ? "text-emerald-300"
                        : "text-amber-300"
                    }`}
                  >
                    {formatSignedAud(netMonthlyRetainedProfitAud)}/mo
                  </div>
                  <div className="mt-0.5 text-[11px] text-emerald-200/80">
                    After $199/mo flat BottomUp Pro SaaS
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-200">
                  Annualised Kitchen Profit Retained (0% Commission):
                </span>
                <span
                  className={`text-lg font-extrabold ${
                    annualisedRetainedProfitAud >= 0
                      ? "text-amber-300"
                      : "text-rose-300"
                  }`}
                >
                  {formatSignedAud(annualisedRetainedProfitAud, true)} / year
                </span>
              </div>
            </div>
          </div>

          {/* Live Direct Orders Feed */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Live Verified BottomUp Direct Orders — {activeVenue.name} (
                {venueDirectOrders.length})
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                Place a Direct Order from Diner View&apos;s Smart Cart to watch
                it land here live!
              </span>
            </div>

            {venueDirectOrders.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {venueDirectOrders.map((ord) => {
                  const kitchenKeptAud = roundToCents(ord.subtotalAud * 0.3);
                  return (
                    <div
                      key={ord.id}
                      className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 flex items-start justify-between gap-3 text-xs tabular-nums"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-emerald-400">
                            #{ord.id}
                          </span>
                          <span className="font-bold text-white">
                            {ord.customerName}
                          </span>
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            {ord.fulfillmentType}
                          </span>
                        </div>
                        <p className="text-slate-400">
                          {ord.items
                            .map((i) => `${i.quantity}x ${i.name}`)
                            .join(" · ")}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <div className="text-sm font-extrabold text-white">
                          {formatAud(ord.totalAud)}
                        </div>
                        <div className="text-[10px] font-semibold text-emerald-400">
                          Diner saved {formatAud(ord.savedVsAggregatorAud)} ·
                          Kitchen kept +{formatAud(kitchenKeptAud)} (30% app fee
                          avoided)
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-5 text-center text-xs text-slate-400">
                {activeVenue.directOrderAvailable
                  ? `No direct orders recorded yet for ${activeVenue.name}. Add a dish to Smart Cart in Diner View and complete 1-Click Direct Checkout!`
                  : `${activeVenue.name} currently has Direct Ordering disabled. Toggle "Direct Channel: LIVE" above and save to start receiving 0%-commission orders!`}
              </div>
            )}
          </div>
        </section>

        {/* ====== PILLAR 4: RECIPE IMPROVED WIN-BACK LAUNCHER & TRACKER ====== */}
        <section
          ref={winBackRef}
          id="pillar-win-back"
          aria-label="Pillar 4: Recipe Improved Win-Back Campaign Launcher"
          className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                Pillar 4 · Turn 3★ Critics Into 5★ Regulars
              </span>
              <h2 className="font-editorial text-xl font-bold text-white sm:text-2xl">
                &ldquo;Recipe Improved&rdquo; Win-Back Campaign Launcher &
                Attribution
              </h2>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 7 cols: Win-Back Launcher Form */}
            <div className="lg:col-span-7">
              {defaultWinBackDish && (
                <WinBackLauncherForm
                  key={`${activeVenue.id}-${activePresetForVenue?.nonce ?? 0}`}
                  venue={activeVenue}
                  ownerToken={ownerToken}
                  venueDishes={venueDishes}
                  allDishReviewsCountForDish={(dishId) => {
                    const lowStarReviews = db.dishReviews.filter(
                      (r) => r.menuItemId === dishId && r.rating < 4
                    ).length;
                    return {
                      lowStarReviews,
                      targetedCohort: Math.max(14, lowStarReviews * 9 + 6),
                    };
                  }}
                  initialDishId={
                    activePresetForVenue?.menuItemId ?? defaultWinBackDish.id
                  }
                  initialChangelog={
                    activePresetForVenue?.changelog ??
                    defaultAlertForWinBackDish?.recommendedFix ??
                    defaultWinBackDish.recipeUpdateChangelog ??
                    `Extended ${defaultWinBackDish.name} slow-simmer to 18 hours + live charcoal ghee smoke finish before service.`
                  }
                  initialPromoCode={
                    activePresetForVenue?.promoCode ??
                    makeSuggestedPromoCode(defaultWinBackDish)
                  }
                  onLaunched={(result) =>
                    onDatabaseUpdated(
                      (prev) => {
                        const prior = prev.winBackCampaigns.map((c) =>
                          c.menuItemId === result.updatedMenuItem.id &&
                          c.status === "active"
                            ? { ...c, status: "completed" as const }
                            : c
                        );
                        return {
                          ...prev,
                          menuItems: prev.menuItems.map((m) =>
                            m.id === result.updatedMenuItem.id
                              ? result.updatedMenuItem
                              : m
                          ),
                          diagnosticAlerts: result.diagnosticAlerts,
                          winBackCampaigns: [result.campaign, ...prior],
                          lastUpdatedAt: new Date().toISOString(),
                        };
                      },
                      `Launched Win-Back ${result.campaign.promoCode} on ${result.updatedMenuItem.name}!`
                    )
                  }
                  onPreviewDishInDinerView={(dish) =>
                    onPreviewInDinerView(activeVenue, dish)
                  }
                />
              )}
            </div>

            {/* Right 5 cols: Active Win-Back Attribution Tracker */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                    Attribution & Redemption Feed
                  </span>
                  <h4 className="text-base font-bold text-white">
                    Active Win-Back Campaigns ({displayedCampaigns.length})
                  </h4>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAllNetworkCampaigns((v) => !v)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  {showAllNetworkCampaigns
                    ? "Showing: All Managed Venues"
                    : "Showing: Current Venue Only"}
                </button>
              </div>

              <div className="space-y-3">
                {displayedCampaigns.map((camp) => {
                  const campVenue = restaurantMap.get(camp.restaurantId);
                  const campDish = menuItemMap.get(camp.menuItemId);
                  const conversionPct =
                    camp.targetedReviewerCount > 0
                      ? Math.round(
                          (camp.redemptionsCount / camp.targetedReviewerCount) *
                            100
                        )
                      : 0;

                  return (
                    <div
                      key={camp.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 space-y-2 text-xs tabular-nums"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-amber-300 border border-amber-400/40">
                          <Tag className="h-3 w-3" />
                          {camp.promoCode} ·{" "}
                          {camp.voucherType === "fixed_aud"
                            ? `${formatAud(camp.voucherValue)} OFF`
                            : `${camp.voucherValue}% OFF`}
                        </span>

                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            camp.status === "active"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {camp.status}
                        </span>
                      </div>

                      <div className="font-bold text-white leading-snug">
                        {camp.title}
                      </div>

                      <div className="text-[11px] text-slate-400">
                        {campVenue?.name} ({campVenue?.suburb}) ·{" "}
                        <strong className="text-slate-200">
                          {campDish?.name}
                        </strong>
                      </div>

                      <p className="text-[11px] text-slate-300 line-clamp-2">
                        &ldquo;{camp.chefNote}&rdquo;
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 pt-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Users className="h-3.5 w-3.5 text-sky-400" />
                          {camp.targetedReviewerCount} invited ·{" "}
                          <strong className="text-emerald-400">
                            {camp.redemptionsCount} redeemed ({conversionPct}%)
                          </strong>
                        </span>

                        {campVenue && campDish && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewInDinerView(campVenue, campDish)
                            }
                            className="inline-flex items-center gap-1 font-bold text-amber-300 hover:underline cursor-pointer"
                          >
                            <span>View Diner Badge</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
