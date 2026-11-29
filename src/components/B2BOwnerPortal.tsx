"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  HeartHandshake,
  Megaphone,
  Rocket,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingUp,
} from "lucide-react";
import { OwnerNavTab } from "@/components/Navbar";
import { ParadoxBadge } from "@/components/ParadoxBadge";
import {
  computeParadoxMetrics,
  formatAud,
  get5kmDishBenchmarks,
  roundToCents,
  roundToOneDecimal,
} from "@/lib/domain-math";
import {
  BottomUpDatabase,
  DiagnosticAlert,
  DiagnosticAlertStatus,
  LaunchWinBackResult,
  MenuItem,
  PublicSessionUser,
  Restaurant,
  UpdateDirectConfigResult,
  VoucherType,
} from "@/types/domain";

const BOTTOMUP_PRO_MONTHLY_AUD = 199;

export interface B2BOwnerPortalProps {
  db: BottomUpDatabase;
  sessionUser: PublicSessionUser;
  activeTab: OwnerNavTab;
  onSelectTab: (tab: OwnerNavTab) => void;
  onDatabaseUpdated: (
    updater: (prev: BottomUpDatabase) => BottomUpDatabase,
    toastMessage?: string
  ) => void;
}

function buildDefaultPromoCode(
  dish: MenuItem,
  vType: VoucherType,
  vVal: number
): string {
  const stem = dish.canonicalDishSlug
    .replace(/[^a-z0-9]/gi, "")
    .toUpperCase()
    .slice(0, 6);
  const rounded = Math.max(1, Math.round(vVal));
  return vType === "fixed_aud"
    ? `${stem}${rounded}OFF`
    : `${stem}${rounded}PCT`;
}

function buildDefaultChangelogForDish(dish: MenuItem): string {
  switch (dish.canonicalDishSlug) {
    case "daal-makhni":
      return `Upgraded ${dish.name} to an 18-hour overnight slow simmer with cultured white butter and a 60-second live coal ghee dhungar finish.`;
    case "butter-chicken":
      return `Refined ${dish.name} with double-strained heirloom tomato makhani, higher-heat tandoor char, and toasted kasuri methi.`;
    case "garlic-cheese-naan":
      return `Upgraded ${dish.name} with aged Maffra cheddar, roasted garlic confit, and crispier clay-wall bake to order.`;
    case "curry-laksa":
      return `Upgraded ${dish.name} with 6-hour toasted prawn-shell & roasted belacan stock and fresh 25-second blanched noodles.`;
    case "birria-tacos":
      return `Upgraded ${dish.name} by crisping heirloom corn tortillas strictly in skimmed red chilli beef-tallow cap for crunchier shells.`;
    case "chicken-parmigiana":
      return `Upgraded ${dish.name} with sourdough Japanese panko crumb and a double-smoked leg ham moisture shield under thick Roma sugo.`;
    case "paneer-tikka":
      return `Upgraded ${dish.name} with warm-milk soaked house paneer marinated in smoked mustard oil and roasted chickpea besan.`;
    default:
      return `Upgraded ${dish.name} prep to small-batch made-to-order kitchen standards based on recent BottomUp diner feedback.`;
  }
}

// ============================================================================
// Direct Ordering Config Form (Tab 3: Direct)
// ============================================================================

function DirectConfigForm({
  venue,
  onSaved,
}: {
  venue: Restaurant;
  onSaved: (result: UpdateDirectConfigResult) => void;
}) {
  const [directOrderAvailable, setDirectOrderAvailable] = useState<boolean>(
    venue.directOrderAvailable
  );
  const [directDeliveryFlatFeeAud, setDirectDeliveryFlatFeeAud] =
    useState<string>(venue.directDeliveryFlatFeeAud.toFixed(2));
  const [minimumDirectOrderAud, setMinimumDirectOrderAud] = useState<string>(
    venue.minimumDirectOrderAud.toFixed(0)
  );
  const [directDeliveryRadiusKm, setDirectDeliveryRadiusKm] = useState<string>(
    String(venue.directDeliveryRadiusKm ?? 10)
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: venue.id,
          directOrderAvailable,
          directDeliveryFlatFeeAud: Number(directDeliveryFlatFeeAud),
          minimumDirectOrderAud: Number(minimumDirectOrderAud),
          directDeliveryRadiusKm: Number(directDeliveryRadiusKm),
          directOrderUrl,
          directPromoNote,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Failed to update direct config.");
      }

      const result = payload.result as UpdateDirectConfigResult;
      setSavedBanner(
        result.updatedRestaurant.directOrderAvailable
          ? "Direct Ordering LIVE! Diners now see 0% commission Direct checkout for your venue."
          : "Direct Ordering paused for this venue."
      );
      onSaved(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to save direct config."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
            0% Commission Storefront
          </span>
          <h3 className="text-base font-bold text-white">
            BottomUp Direct Channel
          </h3>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={directOrderAvailable}
          onClick={() => setDirectOrderAvailable((v) => !v)}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
            directOrderAvailable
              ? "bg-emerald-500 text-slate-950"
              : "bg-slate-800 text-slate-300 border border-slate-700"
          }`}
        >
          <span>{directOrderAvailable ? "LIVE · Enabled" : "OFF · Disabled"}</span>
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="direct-flat-fee"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Flat Delivery Fee ($AUD)
          </label>
          <input
            id="direct-flat-fee"
            type="number"
            min={0}
            max={19.9}
            step={0.1}
            value={directDeliveryFlatFeeAud}
            onChange={(e) => {
              const nextRaw = e.target.value;
              setDirectDeliveryFlatFeeAud(nextRaw);
              const parsed = Number(nextRaw);
              if (
                nextRaw.trim() !== "" &&
                Number.isFinite(parsed) &&
                parsed >= 0 &&
                parsed <= 19.9
              ) {
                setDirectPromoNote((prev) =>
                  /^0% Menu Markup · \$0 Pickup or \$[0-9]+(?:\.[0-9]{1,2})? Flat Kitchen Courier$/.test(
                    prev
                  )
                    ? `0% Menu Markup · $0 Pickup or $${parsed.toFixed(
                        2
                      )} Flat Kitchen Courier`
                    : prev
                );
              }
            }}
            className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-sm font-bold text-white tabular-nums focus:outline-2 focus:outline-emerald-400"
          />
        </div>

        <div>
          <label
            htmlFor="direct-min-basket"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Minimum Direct Basket ($AUD)
          </label>
          <input
            id="direct-min-basket"
            type="number"
            min={0}
            max={120}
            step={1}
            value={minimumDirectOrderAud}
            onChange={(e) => setMinimumDirectOrderAud(e.target.value)}
            className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-sm font-bold text-white tabular-nums focus:outline-2 focus:outline-emerald-400"
          />
        </div>

        <div>
          <label
            htmlFor="direct-delivery-radius-km"
            className="block text-xs font-semibold text-slate-300 mb-1"
          >
            Max Direct Delivery Radius (km)
          </label>
          <input
            id="direct-delivery-radius-km"
            type="number"
            min={1}
            max={30}
            step={0.5}
            value={directDeliveryRadiusKm}
            onChange={(e) => setDirectDeliveryRadiusKm(e.target.value)}
            className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-sm font-bold text-white tabular-nums focus:outline-2 focus:outline-emerald-400"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="direct-storefront-url"
          className="block text-xs font-semibold text-slate-300 mb-1"
        >
          Direct Storefront HTTPS URL
        </label>
        <input
          id="direct-storefront-url"
          type="url"
          value={directOrderUrl}
          onChange={(e) => setDirectOrderUrl(e.target.value)}
          className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-sm text-slate-200 focus:outline-2 focus:outline-emerald-400"
        />
      </div>

      <div>
        <label
          htmlFor="direct-promo-note"
          className="block text-xs font-semibold text-slate-300 mb-1"
        >
          Diner Direct Perk Banner
        </label>
        <input
          id="direct-promo-note"
          type="text"
          maxLength={180}
          value={directPromoNote}
          onChange={(e) => setDirectPromoNote(e.target.value)}
          className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-sm text-slate-200 focus:outline-2 focus:outline-emerald-400"
        />
      </div>

      {errorMsg && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200">
          {errorMsg}
        </p>
      )}

      {savedBanner && (
        <p className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-200">
          {savedBanner}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer disabled:opacity-50"
      >
        <ShieldCheck className="h-4 w-4" />
        <span>
          {saving ? "Saving Direct Config…" : "Save Direct Channel Settings"}
        </span>
      </button>
    </form>
  );
}

// ============================================================================
// 3-Step Win-Back Campaign Launcher (Tab 4: Win-Back)
// ============================================================================

function WinBackLauncherForm({
  venue,
  venueDishes,
  db,
  initialDishId,
  onLaunched,
}: {
  venue: Restaurant;
  venueDishes: MenuItem[];
  db: BottomUpDatabase;
  initialDishId?: string | null;
  onLaunched: (result: LaunchWinBackResult) => void;
}) {
  const defaultDish =
    venueDishes.find((d) => d.id === initialDishId) ??
    [...venueDishes].sort((a, b) => a.dishRating - b.dishRating)[0];

  const [selectedDishId, setSelectedDishId] = useState<string>(
    defaultDish?.id ?? ""
  );
  const selectedDish =
    venueDishes.find((d) => d.id === selectedDishId) ?? defaultDish;

  const [voucherType, setVoucherType] = useState<VoucherType>("percentage");
  const [voucherValue, setVoucherValue] = useState<string>("25");
  const [promoCode, setPromoCode] = useState<string>(() =>
    selectedDish ? buildDefaultPromoCode(selectedDish, "percentage", 25) : "CHEF25"
  );
  const [promoTouched, setPromoTouched] = useState(false);
  const [changelogTouched, setChangelogTouched] = useState(false);
  const [changelog, setChangelog] = useState<string>(() =>
    selectedDish
      ? buildDefaultChangelogForDish(selectedDish)
      : "Upgraded recipe prep based on verified BottomUp diner feedback."
  );
  const [campaignTitle, setCampaignTitle] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [launchedResult, setLaunchedResult] =
    useState<LaunchWinBackResult | null>(null);

  if (!selectedDish) return null;

  const lowStarReviews = db.dishReviews.filter(
    (r) => r.menuItemId === selectedDish.id && r.rating < 4
  ).length;
  const targetedCohort = Math.max(14, lowStarReviews * 9 + 6);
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

  const handleDishChange = (nextId: string) => {
    setSelectedDishId(nextId);
    setLaunchedResult(null);
    const nextDish = venueDishes.find((d) => d.id === nextId);
    if (nextDish) {
      if (!promoTouched) {
        setPromoCode(
          buildDefaultPromoCode(
            nextDish,
            voucherType,
            Number(voucherValue) || 25
          )
        );
      }
      if (!changelogTouched) {
        setChangelog(buildDefaultChangelogForDish(nextDish));
      }
    }
  };

  const handleVoucherTypeSwitch = (nextType: VoucherType) => {
    setVoucherType(nextType);
    const nextVal = nextType === "fixed_aud" ? "6" : "25";
    setVoucherValue(nextVal);
    if (!promoTouched) {
      setPromoCode(
        buildDefaultPromoCode(selectedDish, nextType, Number(nextVal))
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setLaunchedResult(null);

    try {
      const res = await fetch("/api/b2b/win-back", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 space-y-4"
    >
      <div>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
          3-Step Closed-Loop Recovery
        </span>
        <h3 className="text-base font-bold text-white">
          Publish Recipe Upgrade &amp; Win-Back Voucher
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Attaches a verified{" "}
          <span className="text-emerald-300 font-semibold">● Chef Updated</span>{" "}
          pill to your dish and invites past &lt; 4★ reviewers back.
        </p>
      </div>

      {/* Step 1: Select Dish Pills */}
      <div>
        <span className="block text-xs font-bold text-slate-300 mb-1.5">
          1. Select Dish on Your Menu
        </span>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {venueDishes.map((dish) => {
            const active = dish.id === selectedDish.id;
            return (
              <button
                key={dish.id}
                type="button"
                onClick={() => handleDishChange(dish.id)}
                className={`shrink-0 min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  active
                    ? "border-amber-400 bg-amber-400 text-slate-950"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
                }`}
              >
                {dish.name} · {dish.dishRating.toFixed(1)}★
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Kitchen Changelog */}
      <div className="space-y-2">
        <label
          htmlFor="winback-changelog"
          className="block text-xs font-bold text-slate-300"
        >
          2. Kitchen Recipe Upgrade Note (Shown to Diners)
        </label>
        <textarea
          id="winback-changelog"
          rows={3}
          required
          value={changelog}
          onChange={(e) => {
            setChangelogTouched(true);
            setChangelog(e.target.value);
          }}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
        />
        <input
          type="text"
          value={campaignTitle}
          onChange={(e) => setCampaignTitle(e.target.value)}
          placeholder={`Optional headline: Chef Upgraded ${selectedDish.name} — Re-Taste Invite`}
          aria-label="Campaign headline"
          className="w-full min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-xs text-slate-200 placeholder:text-slate-500 focus:outline-2 focus:outline-amber-400"
        />
      </div>

      {/* Step 3: Voucher Offer */}
      <div className="space-y-2">
        <span className="block text-xs font-bold text-slate-300">
          3. Re-Taste Voucher &amp; Promo Code
        </span>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-700 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => handleVoucherTypeSwitch("percentage")}
              className={`min-h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                voucherType === "percentage"
                  ? "bg-amber-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              % Off
            </button>
            <button
              type="button"
              onClick={() => handleVoucherTypeSwitch("fixed_aud")}
              className={`min-h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                voucherType === "fixed_aud"
                  ? "bg-amber-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              $AUD Off
            </button>
          </div>

          <input
            type="number"
            min={voucherType === "percentage" ? 5 : 2}
            max={voucherType === "percentage" ? 50 : 30}
            step={voucherType === "percentage" ? 1 : 0.5}
            value={voucherValue}
            onChange={(e) => {
              setVoucherValue(e.target.value);
              if (!promoTouched) {
                setPromoCode(
                  buildDefaultPromoCode(
                    selectedDish,
                    voucherType,
                    Number(e.target.value) || 10
                  )
                );
              }
            }}
            aria-label="Voucher discount value"
            className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base sm:text-sm font-bold text-white tabular-nums focus:outline-2 focus:outline-amber-400"
          />

          <input
            type="text"
            required
            value={promoCode}
            onChange={(e) => {
              setPromoTouched(true);
              setPromoCode(e.target.value.toUpperCase());
            }}
            aria-label="Direct promo code"
            className="w-full min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-base sm:text-sm font-bold uppercase text-amber-300 focus:outline-2 focus:outline-amber-400"
          />
        </div>
      </div>

      {/* Compact Projected Recovery Strip */}
      <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs tabular-nums">
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-400">
            Targeted &lt; 4★ Diners
          </div>
          <div className="mt-0.5 text-sm font-extrabold text-white">
            {targetedCohort} local diners
          </div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-400">
            Projected Dish Recovery
          </div>
          <div className="mt-0.5 text-sm font-extrabold text-emerald-400">
            {selectedDish.dishRating.toFixed(1)}★ →{" "}
            {projectedNewRating.toFixed(1)}★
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
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-3 text-xs text-emerald-100"
        >
          <strong>Live ({launchedResult.campaign.promoCode}):</strong> Invited{" "}
          {launchedResult.campaign.targetedReviewerCount} past &lt; 4★ diners
          and marked linked alerts Resolved!
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-50"
      >
        <Rocket className="h-4 w-4" />
        <span>
          {submitting
            ? "Launching Win-Back…"
            : `Launch Win-Back (${promoCode})`}
        </span>
      </button>
    </form>
  );
}

// ============================================================================
// Main Scoped Mobile-First Restaurant Owner App
// ============================================================================

export function B2BOwnerPortal({
  db,
  sessionUser,
  activeTab,
  onSelectTab,
  onDatabaseUpdated,
}: B2BOwnerPortalProps) {
  const venue = useMemo(
    () =>
      db.restaurants.find((r) => r.id === sessionUser.managedRestaurantId) ??
      null,
    [db.restaurants, sessionUser.managedRestaurantId]
  );

  const venueDishes = useMemo(
    () =>
      venue
        ? db.menuItems
            .filter((m) => m.restaurantId === venue.id)
            .sort((a, b) => a.dishRating - b.dishRating)
        : [],
    [db.menuItems, venue]
  );

  const [rivalDishId, setRivalDishId] = useState<string>("");
  const [winBackPreselectedDishId, setWinBackPreselectedDishId] = useState<
    string | null
  >(null);
  const [winBackFormNonce, setWinBackFormNonce] = useState(0);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [expandedMenuDishId, setExpandedMenuDishId] = useState<string | null>(
    null
  );
  const [monthlyAppOrdersSlider, setMonthlyAppOrdersSlider] =
    useState<number>(320);

  if (!venue) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 text-center text-slate-300">
        <p className="text-sm font-semibold">
          Assigned restaurant could not be found for this owner session.
        </p>
      </main>
    );
  }

  // Strictly scoped collections for this owner's restaurant
  const venueAlerts = db.diagnosticAlerts.filter(
    (a) => a.restaurantId === venue.id
  );
  const openAlerts = venueAlerts.filter((a) => a.status !== "resolved");
  const venueOrders = db.directOrders.filter(
    (o) => o.restaurantId === venue.id
  );
  const venueCampaigns = db.winBackCampaigns.filter(
    (c) => c.restaurantId === venue.id
  );
  const activeCampaigns = venueCampaigns.filter((c) => c.status === "active");

  const menuAvgRating =
    venueDishes.length > 0
      ? roundToOneDecimal(
          venueDishes.reduce((s, d) => s + d.dishRating, 0) / venueDishes.length
        )
      : venue.venueRating;

  const directSavedTotalAud = roundToCents(
    venueOrders.reduce((s, o) => s + o.savedVsAggregatorAud, 0)
  );
  const monthlyRiskAud = roundToCents(
    openAlerts
      .filter((a) => a.severity !== "opportunity")
      .reduce((s, a) => s + a.estimatedMonthlyRevenueAtRiskAud, 0)
  );

  // Selected dish for 5km Rivals leaderboard
  const activeRivalDish =
    venueDishes.find((d) => d.id === rivalDishId) ?? venueDishes[0] ?? null;

  const rivalBenchmark = activeRivalDish
    ? get5kmDishBenchmarks(
        activeRivalDish,
        venue,
        db.menuItems,
        db.restaurants,
        5
      )
    : null;

  // 30% App Tax ROI Calculator Math
  const avgDirectBasketAud = 48;
  const shiftedDirectOrders = Math.round(monthlyAppOrdersSlider * 0.35);
  const monthlyCommissionSavedAud = roundToCents(
    shiftedDirectOrders * avgDirectBasketAud * 0.3
  );
  const netMonthlyGainAfterProAud = roundToCents(
    monthlyCommissionSavedAud - BOTTOMUP_PRO_MONTHLY_AUD
  );

  const handleUpdateAlertStatus = async (
    alert: DiagnosticAlert,
    nextStatus: DiagnosticAlertStatus
  ) => {
    setUpdatingAlertId(alert.id);
    try {
      const res = await fetch("/api/b2b/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertId: alert.id,
          status: nextStatus,
        }),
      });
      const payload = await res.json();
      if (res.ok && payload.ok && payload.alert) {
        const updated = payload.alert as DiagnosticAlert;
        onDatabaseUpdated(
          (prev) => ({
            ...prev,
            diagnosticAlerts: prev.diagnosticAlerts.map((a) =>
              a.id === updated.id ? updated : a
            ),
            lastUpdatedAt: new Date().toISOString(),
          }),
          `Alert marked ${updated.status}.`
        );
      }
    } finally {
      setUpdatingAlertId(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 pt-4 pb-24 md:pb-10 sm:px-6 lg:px-8 space-y-5 text-slate-100">
      {/* Compact Single-Venue Identity Banner (Locked to sessionUser.managedRestaurantId) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
              <Store className="h-3 w-3" />
              Verified Venue Lock
            </span>
            <span className="text-xs text-slate-400">
              {venue.suburb}, {venue.city} · ABN {venue.abn}
            </span>
          </div>
          <h1 className="mt-1 truncate font-editorial text-xl sm:text-2xl font-bold text-white">
            {venue.name}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold border tabular-nums ${
              venue.directOrderAvailable
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-amber-500/15 text-amber-300 border-amber-500/30"
            }`}
          >
            {venue.directOrderAvailable
              ? `0% Direct ON ($${venue.directDeliveryFlatFeeAud.toFixed(2)} · ≤${venue.directDeliveryRadiusKm ?? 10}km)`
              : "0% Direct OFF"}
          </span>
        </div>
      </section>

      {/* =====================================================================
          TAB 1: OVERVIEW (2x2 KPIs, Scannable Alerts & Read-Only Menu Health)
         ===================================================================== */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* 2x2 Mobile / 4-Col Desktop KPI Tiles */}
          <section
            aria-label="Venue key metrics"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums"
          >
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Venue ★ vs Menu ★
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-extrabold text-white">
                  {venue.venueRating.toFixed(1)}★
                </span>
                <span className="text-xs text-slate-400">
                  vs {menuAvgRating.toFixed(1)}★
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {venueDishes.length} dishes tracked
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Open Alerts
              </div>
              <div className="mt-1 text-xl font-extrabold text-rose-400">
                {openAlerts.length}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 truncate">
                {monthlyRiskAud > 0
                  ? `${formatAud(monthlyRiskAud)}/mo at risk`
                  : "All dishes healthy"}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Direct Fee Savings
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-400">
                {formatAud(directSavedTotalAud)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {venueOrders.length} direct{" "}
                {venueOrders.length === 1 ? "order" : "orders"}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onSelectTab(venue.directOrderAvailable ? "winback" : "direct")
              }
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-left hover:border-slate-600 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold text-slate-400">
                Active Win-Backs
              </div>
              <div className="mt-1 text-xl font-extrabold text-amber-300">
                {activeCampaigns.length}
              </div>
              <div
                className={`mt-1 text-[11px] font-semibold ${
                  venue.directOrderAvailable
                    ? "text-slate-400"
                    : "text-emerald-400 underline"
                }`}
              >
                {venue.directOrderAvailable ? "Direct ready" : "Enable Direct →"}
              </div>
            </button>
          </section>

          {/* Diagnostic Alerts */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                Kitchen Diagnostic Alerts ({venueAlerts.length})
              </h2>
              {!venue.directOrderAvailable && (
                <button
                  type="button"
                  onClick={() => onSelectTab("direct")}
                  className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  Turn On 0% Direct →
                </button>
              )}
            </div>

            {venueAlerts.length > 0 ? (
              <div className="grid gap-3">
                {venueAlerts.map((alert) => {
                  const isOpportunity = alert.severity === "opportunity";
                  return (
                    <article
                      key={alert.id}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        alert.status === "resolved"
                          ? "border-slate-800 bg-slate-900/50 opacity-80"
                          : isOpportunity
                          ? "border-emerald-500/35 bg-emerald-950/25"
                          : "border-rose-500/35 bg-rose-950/25"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                alert.status === "resolved"
                                  ? "bg-slate-800 text-slate-300"
                                  : isOpportunity
                                  ? "bg-emerald-500 text-slate-950"
                                  : "bg-rose-500 text-white"
                              }`}
                            >
                              {alert.status === "resolved"
                                ? "Resolved"
                                : alert.severity}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              5km Peer Avg:{" "}
                              {alert.peerBenchmarkRating5km.toFixed(1)}★
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-white">
                            {alert.title}
                          </h3>
                        </div>

                        {alert.estimatedMonthlyRevenueAtRiskAud > 0 && (
                          <span className="rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-bold text-amber-300 border border-slate-800 tabular-nums">
                            {formatAud(alert.estimatedMonthlyRevenueAtRiskAud)}
                            /mo
                          </span>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-slate-300">
                        <strong className="text-white">Fix: </strong>
                        {alert.recommendedFix}
                      </p>

                      {alert.topComplaintTags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {alert.topComplaintTags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-200 border border-rose-500/30"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {alert.status === "open" && (
                          <button
                            type="button"
                            disabled={updatingAlertId === alert.id}
                            onClick={() =>
                              handleUpdateAlertStatus(alert, "acknowledged")
                            }
                            className="min-h-9 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                          >
                            Acknowledge
                          </button>
                        )}

                        {alert.status !== "resolved" && (
                          <button
                            type="button"
                            disabled={updatingAlertId === alert.id}
                            onClick={() =>
                              handleUpdateAlertStatus(alert, "resolved")
                            }
                            className="min-h-9 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
                          >
                            Mark Resolved
                          </button>
                        )}

                        {!isOpportunity && (
                          <button
                            type="button"
                            onClick={() => {
                              setWinBackPreselectedDishId(alert.menuItemId);
                              setWinBackFormNonce((n) => n + 1);
                              onSelectTab("winback");
                            }}
                            className="min-h-9 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
                          >
                            Fix &amp; Win-Back →
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-400">
                Zero diagnostic alerts flagged for {venue.name}.
              </div>
            )}
          </section>

          {/* Compact Read-Only Menu Health & Diner Reviews */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                My Menu Health — Read-Only ({venueDishes.length} Dishes)
              </h2>
              <span className="text-[11px] text-slate-400">
                Tap any dish to read diner feedback
              </span>
            </div>

            <div className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
              {venueDishes.map((dish) => {
                const paradox = computeParadoxMetrics(
                  dish.dishRating,
                  venue.venueRating
                );
                const dishReviews = db.dishReviews.filter(
                  (r) => r.menuItemId === dish.id
                );
                const expanded = expandedMenuDishId === dish.id;

                return (
                  <div key={dish.id} className="p-3.5 sm:p-4">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMenuDishId((curr) =>
                          curr === dish.id ? null : dish.id
                        )
                      }
                      className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-white">
                            {dish.name}
                          </span>
                          <ParadoxBadge paradox={paradox} size="sm" />
                          {dish.recipeUpdatedAt && (
                            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                              ● Chef Updated
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                          <span>{formatAud(dish.basePriceAud)}</span>
                          <span>·</span>
                          <span>Taste {dish.tasteAvg.toFixed(1)}</span>
                          <span>·</span>
                          <span>Portion {dish.portionAvg.toFixed(1)}</span>
                          <span>·</span>
                          <span>Value {dish.valueAvg.toFixed(1)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <div className="text-right">
                          <div className="inline-flex items-center gap-1 text-sm font-extrabold text-white">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {dish.dishRating.toFixed(1)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {dish.reviewCount} rev
                          </div>
                        </div>
                        {expanded ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {expanded && (
                      <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase text-slate-400">
                            Recent Diner Feedback ({dishReviews.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setRivalDishId(dish.id);
                              onSelectTab("rivals");
                            }}
                            className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                          >
                            Compare 5km Rivals →
                          </button>
                        </div>

                        {dishReviews.slice(0, 4).map((rev) => (
                          <div
                            key={rev.id}
                            className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-200">
                                {rev.reviewerName}{" "}
                                <span className="font-normal text-slate-500">
                                  ({rev.orderedVia})
                                </span>
                              </span>
                              <span className="font-extrabold text-amber-300 tabular-nums">
                                {rev.rating}.0★
                              </span>
                            </div>
                            <p className="text-slate-300">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 2: 5KM RIVALS (Read-Only Haversine Dish Benchmark)
         ===================================================================== */}
      {activeTab === "rivals" && activeRivalDish && rivalBenchmark && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              <Compass className="h-4 w-4" />
              <span>5.0 km Haversine Competitor Benchmark (Read-Only)</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {venueDishes.map((dish) => {
                const active = dish.id === activeRivalDish.id;
                return (
                  <button
                    key={dish.id}
                    type="button"
                    onClick={() => setRivalDishId(dish.id)}
                    className={`shrink-0 min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                      active
                        ? "border-emerald-400 bg-emerald-500 text-slate-950"
                        : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    {dish.canonicalDishName} ({dish.dishRating.toFixed(1)}★)
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-slate-950 p-3 border border-slate-800 text-xs tabular-nums">
              <div>
                <div className="text-[10px] uppercase text-slate-400">
                  Your Local Rank
                </div>
                <div className="mt-0.5 text-base font-extrabold text-white">
                  #{rivalBenchmark.targetRank} of {rivalBenchmark.peerCount}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">
                  5km Peer Avg ★
                </div>
                <div className="mt-0.5 text-base font-extrabold text-amber-300">
                  {rivalBenchmark.peerAvgDishRating.toFixed(1)}★
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">
                  5km Avg Price
                </div>
                <div className="mt-0.5 text-base font-extrabold text-slate-200">
                  {formatAud(rivalBenchmark.peerAvgPriceAud)}
                </div>
              </div>
            </div>
          </div>

          {/* Leaderboard Cards */}
          <div className="space-y-2.5">
            {rivalBenchmark.peers.map((peer) => {
              const isOwn = peer.restaurant.id === venue.id;
              return (
                <article
                  key={peer.menuItem.id}
                  className={`rounded-2xl border p-4 space-y-2 tabular-nums ${
                    isOwn
                      ? "border-emerald-500/60 bg-emerald-950/30"
                      : "border-slate-800 bg-slate-900/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                            peer.rankInRadius === 1
                              ? "bg-amber-400 text-slate-950"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          #{peer.rankInRadius}
                        </span>
                        <span className="truncate text-sm font-bold text-white">
                          {peer.menuItem.name}
                        </span>
                        {isOwn && (
                          <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                            YOUR VENUE
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {peer.restaurant.name} · {peer.restaurant.suburb} ·{" "}
                        {isOwn
                          ? "0.0 km"
                          : `${peer.distanceKm.toFixed(1)} km away`}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 text-base font-extrabold text-white">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        {peer.menuItem.dishRating.toFixed(1)}★
                      </div>
                      <div className="text-xs font-semibold text-slate-300">
                        {formatAud(peer.menuItem.basePriceAud)} ·{" "}
                        {peer.menuItem.reviewCount} rev
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {peer.menuItem.constructiveTags.length > 0
                      ? peer.menuItem.constructiveTags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-200 border border-rose-500/30"
                          >
                            ⚠️ {t}
                          </span>
                        ))
                      : peer.menuItem.topSentimentTags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-200 border border-emerald-500/30"
                          >
                            ✓ {t}
                          </span>
                        ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: DIRECT (0% Commission Config, 30% Tax ROI Slider & Live Orders)
         ===================================================================== */}
      {activeTab === "direct" && (
        <div className="space-y-5">
          <DirectConfigForm
            key={venue.id}
            venue={venue}
            onSaved={(result) => {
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
                result.updatedRestaurant.directOrderAvailable
                  ? `Enabled 0% Direct Ordering for ${venue.name}!`
                  : `Paused Direct Ordering for ${venue.name}.`
              );
            }}
          />

          {/* Interactive 30% Aggregator Commission Tax ROI Slider */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 space-y-3 tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-400">
                <Sliders className="h-3.5 w-3.5" />
                <span>30% Delivery App Tax Recovery Estimator</span>
              </div>
              <span className="text-xs font-bold text-slate-300">
                {monthlyAppOrdersSlider} app orders/mo
              </span>
            </div>

            <input
              type="range"
              min={80}
              max={900}
              step={20}
              value={monthlyAppOrdersSlider}
              onChange={(e) =>
                setMonthlyAppOrdersSlider(Number(e.target.value))
              }
              aria-label="Monthly delivery app orders"
              className="w-full accent-emerald-400 cursor-pointer"
            />

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-950 p-3.5 border border-slate-800 text-xs">
              <div>
                <div className="text-[10px] uppercase text-slate-400">
                  35% Shifted to 0% Direct
                </div>
                <div className="mt-0.5 text-base font-extrabold text-emerald-400">
                  +{formatAud(monthlyCommissionSavedAud)}/mo
                </div>
                <div className="text-[11px] text-slate-400">
                  ({shiftedDirectOrders} orders × $48 × 30% saved)
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">
                  Net Margin After $199 Pro
                </div>
                <div className="mt-0.5 text-base font-extrabold text-white">
                  +{formatAud(Math.max(0, netMonthlyGainAfterProAud * 12))}/yr
                </div>
                <div className="text-[11px] text-emerald-300">
                  <TrendingUp className="inline h-3 w-3 mr-0.5" />
                  100% kitchen margin kept
                </div>
              </div>
            </div>
          </section>

          {/* Live Scoped Direct Orders Feed */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Incoming Direct Orders for {venue.name} ({venueOrders.length})
            </h2>

            {venueOrders.length > 0 ? (
              <div className="space-y-2.5">
                {venueOrders.map((ord) => (
                  <article
                    key={ord.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-3 tabular-nums"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-emerald-300">
                          #{ord.id}
                        </span>
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                          {ord.fulfillmentType}
                        </span>
                        <span className="text-xs font-bold text-white">
                          {ord.customerName}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 truncate">
                        {ord.items
                          .map((i) => `${i.quantity}× ${i.name}`)
                          .join(", ")}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold text-white">
                        {formatAud(ord.totalAud)}
                      </div>
                      <div className="text-[11px] text-emerald-400">
                        <HeartHandshake className="inline h-3 w-3 mr-0.5" />
                        Saved diner {formatAud(ord.savedVsAggregatorAud)}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-400">
                No direct orders recorded yet for {venue.name}. Enable Direct
                Ordering above so diners can place 0% commission orders!
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 4: WIN-BACK (3-Step Launcher & Active Venue Campaigns)
         ===================================================================== */}
      {activeTab === "winback" && (
        <div className="space-y-5">
          <WinBackLauncherForm
            key={`${venue.id}-${winBackFormNonce}`}
            venue={venue}
            venueDishes={venueDishes}
            db={db}
            initialDishId={winBackPreselectedDishId}
            onLaunched={(result) => {
              onDatabaseUpdated((prev) => {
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
              }, `Launched Win-Back ${result.campaign.promoCode} on ${result.updatedMenuItem.name}!`);
            }}
          />

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Your Win-Back Campaigns ({venueCampaigns.length})
            </h2>

            {venueCampaigns.length > 0 ? (
              <div className="space-y-2.5">
                {venueCampaigns.map((camp) => (
                  <article
                    key={camp.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2 tabular-nums"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            camp.status === "active"
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {camp.status}
                        </span>
                        <span className="font-mono text-xs font-extrabold text-amber-300">
                          <Tag className="inline h-3 w-3 mr-1" />
                          {camp.promoCode}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-slate-300">
                        {camp.voucherType === "fixed_aud"
                          ? `${formatAud(camp.voucherValue)} OFF`
                          : `${camp.voucherValue}% OFF`}{" "}
                        · {camp.targetedReviewerCount} invited
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      {camp.title}
                    </h3>
                    <p className="text-xs text-slate-400">{camp.chefNote}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-400 flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-300 shrink-0" />
                <span>
                  No win-back campaigns launched yet for {venue.name}.
                </span>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export { AlertTriangle, CheckCircle2, Sparkles };
