"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  HeartHandshake,
  Rocket,
  ShieldCheck,
  Square,
  CheckSquare,
  X,
} from "lucide-react";
import { formatAud, roundToCents } from "@/lib/domain-math";
import { toSafeExternalHttpsUrl } from "@/lib/url-safety";
import {
  DirectOrderRecord,
  PublicSessionUser,
  VenuePlatformLeg,
} from "@/types/domain";

interface OrderHandoffModalProps {
  legs: VenuePlatformLeg[] | null;
  strategyTitle: string;
  sessionUser: PublicSessionUser | null;
  dinerCoords?: { lat: number; lng: number } | null;
  onRequireDinerAuth: (onAuthenticatedDiner: () => void) => void;
  onClose: () => void;
  onDirectOrderPlaced: (order: DirectOrderRecord) => void;
  onClearOrderedItemsAndClose: (menuItemIds: string[]) => void;
}

export function OrderHandoffModal({
  legs,
  strategyTitle,
  sessionUser,
  dinerCoords,
  onRequireDinerAuth,
  onClose,
  onDirectOrderPlaced,
  onClearOrderedItemsAndClose,
}: OrderHandoffModalProps) {
  const [customerName, setCustomerName] = useState(
    sessionUser?.displayName ?? ""
  );
  const [checkedLineKeys, setCheckedLineKeys] = useState<
    Record<string, boolean>
  >({});
  const [copiedLegId, setCopiedLegId] = useState<string | null>(null);
  const [openedTabsByLeg, setOpenedTabsByLeg] = useState<
    Record<string, boolean>
  >({});
  const [popupWarning, setPopupWarning] = useState<string | null>(null);
  const [submittingLegId, setSubmittingLegId] = useState<string | null>(null);
  const [directReceipts, setDirectReceipts] = useState<
    Record<string, DirectOrderRecord>
  >({});
  const [legErrors, setLegErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!legs || legs.length === 0) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [legs, onClose]);

  if (!legs || legs.length === 0) return null;

  const grandTotalAud = roundToCents(
    legs.reduce((s, l) => s + l.legTotalAud, 0)
  );
  const totalSavedAud = roundToCents(
    legs.reduce((s, l) => s + l.savedVsHighestAppAud, 0)
  );

  const aggregatorLegs = legs.filter((l) => !l.isZeroCommission);

  const toggleLineChecked = (key: string) => {
    setCheckedLineKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopyChecklist = async (leg: VenuePlatformLeg) => {
    const legKey = `${leg.restaurant.id}-${leg.platform}`;
    const linesText = leg.lines
      .map(
        (l) =>
          `[ ] ${l.quantity}x ${l.menuItem.name} (${formatAud(
            l.listedUnitPriceAud
          )} ea)`
      )
      .join("\n");
    const checklist = `${leg.restaurant.name} (${leg.platform} · ${
      leg.fulfillmentMode
    })\n${linesText}\nEst. Landed Total: ${formatAud(leg.legTotalAud)} AUD`;

    try {
      await navigator.clipboard.writeText(checklist);
      setCopiedLegId(legKey);
      setTimeout(() => {
        setCopiedLegId((curr) => (curr === legKey ? null : curr));
      }, 2500);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  const openPartnerTab = (leg: VenuePlatformLeg) => {
    const safeUrl = toSafeExternalHttpsUrl(leg.deepLinkUrl);
    if (!safeUrl) {
      setPopupWarning("Invalid or unsafe partner storefront URL blocked.");
      return;
    }
    const legKey = `${leg.restaurant.id}-${leg.platform}`;
    const win = window.open(safeUrl, "_blank", "noopener,noreferrer");
    setOpenedTabsByLeg((prev) => ({ ...prev, [legKey]: true }));
    if (!win) {
      setPopupWarning(
        "Your browser blocked an automatic tab — click the individual storefront button below to open directly."
      );
    }
  };

  const handleLaunchAllPartnerTabs = () => {
    setPopupWarning(null);
    let blocked = false;
    for (const leg of aggregatorLegs) {
      const safeUrl = toSafeExternalHttpsUrl(leg.deepLinkUrl);
      if (!safeUrl) continue;
      const legKey = `${leg.restaurant.id}-${leg.platform}`;
      const win = window.open(safeUrl, "_blank", "noopener,noreferrer");
      setOpenedTabsByLeg((prev) => ({ ...prev, [legKey]: true }));
      if (!win) blocked = true;
    }
    if (blocked) {
      setPopupWarning(
        "Browser popup guard paused multi-tab launch — use each leg's 'Open Storefront ↗' button below."
      );
    }
  };

  const submitDirectOrder = async (leg: VenuePlatformLeg) => {
    const legKey = `${leg.restaurant.id}-${leg.platform}`;
    setSubmittingLegId(legKey);
    setLegErrors((prev) => {
      const next = { ...prev };
      delete next[legKey];
      return next;
    });

    try {
      const res = await fetch("/api/orders/direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: leg.restaurant.id,
          customerName: customerName.trim() || undefined,
          fulfillmentMode: leg.fulfillmentMode,
          items: leg.lines.map((l) => ({
            menuItemId: l.menuItem.id,
            quantity: l.quantity,
          })),
          ...(dinerCoords
            ? { dinerLat: dinerCoords.lat, dinerLng: dinerCoords.lng }
            : {}),
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Unable to place direct order.");
      }

      const record = payload.order as DirectOrderRecord;
      setDirectReceipts((prev) => ({ ...prev, [legKey]: record }));
      onDirectOrderPlaced(record);
    } catch (err) {
      setLegErrors((prev) => ({
        ...prev,
        [legKey]:
          err instanceof Error ? err.message : "Failed to submit direct order.",
      }));
    } finally {
      setSubmittingLegId(null);
    }
  };

  const handlePlaceDirectOrder = (leg: VenuePlatformLeg) => {
    if (!sessionUser || sessionUser.role !== "diner") {
      onRequireDinerAuth(() => {
        void submitDirectOrder(leg);
      });
      return;
    }
    void submitDirectOrder(leg);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-handoff-modal-title"
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Smart Order Transfer & Direct Checkout
              </span>
              <h2
                id="order-handoff-modal-title"
                className="mt-1 font-editorial text-2xl font-bold"
              >
                Complete Your {legs.length}-Leg Order ({formatAud(grandTotalAud)}{" "}
                AUD)
              </h2>
              <p className="mt-1 text-xs text-stone-300">
                {strategyTitle}
                {totalSavedAud > 0 && (
                  <span className="ml-2 rounded-full bg-emerald-500/25 px-2 py-0.5 font-bold text-emerald-200 border border-emerald-400/40 tabular-nums">
                    Saving {formatAud(totalSavedAud)} vs Highest App
                  </span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close order handoff modal"
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {aggregatorLegs.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 p-3 border border-white/15">
              <span className="text-xs text-stone-200">
                {aggregatorLegs.length} partner app storefronts in this plan
              </span>
              <button
                type="button"
                onClick={handleLaunchAllPartnerTabs}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300 cursor-pointer"
              >
                <Rocket className="h-3.5 w-3.5" />
                <span>Launch All Partner Tabs</span>
              </button>
            </div>
          )}

          {popupWarning && (
            <p className="mt-2 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs text-amber-200 border border-amber-400/30">
              {popupWarning}
            </p>
          )}
        </div>

        {/* Scrollable Sub-Order Legs */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-5">
          {legs.map((leg, idx) => {
            const legKey = `${leg.restaurant.id}-${leg.platform}`;
            const receipt = directReceipts[legKey];
            const isCopied = copiedLegId === legKey;
            const isTabOpened = Boolean(openedTabsByLeg[legKey]);

            return (
              <section
                key={legKey}
                className="rounded-2xl border border-stone-300 bg-white p-5 shadow-xs space-y-4"
              >
                {/* Leg Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-stone-900 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 uppercase">
                        Leg {idx + 1} of {legs.length}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          leg.isZeroCommission
                            ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                            : "bg-orange-100 text-orange-900 border border-orange-300"
                        }`}
                      >
                        {leg.platform} · {leg.fulfillmentMode}
                      </span>
                      {leg.isZeroCommission && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                          <HeartHandshake className="h-3.5 w-3.5" />
                          0% Commission — Supports Venue
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 font-editorial text-xl font-bold text-stone-900">
                      {leg.restaurant.name}{" "}
                      <span className="font-sans text-xs font-normal text-stone-500">
                        ({leg.restaurant.suburb}, {leg.restaurant.city})
                      </span>
                    </h3>
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="text-xl font-extrabold text-stone-900">
                      {formatAud(leg.legTotalAud)}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Est. ~{leg.estimatedEtaMinutes} mins
                    </div>
                  </div>
                </div>

                {/* Interactive Checkable Dish Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700">
                      {leg.isZeroCommission
                        ? "Direct Kitchen Ticket Items"
                        : "Checkable Partner Order List"}
                    </span>
                    {!leg.isZeroCommission && (
                      <button
                        type="button"
                        onClick={() => handleCopyChecklist(leg)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <ClipboardCheck className="h-3.5 w-3.5 text-emerald-700" />
                            <span className="text-emerald-800">
                              Copied Checklist!
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-slate-500" />
                            <span>📋 Copy Order Checklist</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white">
                    {leg.lines.map((line) => {
                      const checkKey = `${legKey}-${line.menuItem.id}`;
                      const checked = Boolean(checkedLineKeys[checkKey]);
                      return (
                        <button
                          key={line.menuItem.id}
                          type="button"
                          onClick={() => toggleLineChecked(checkKey)}
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-slate-50 transition-colors cursor-pointer tabular-nums"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-emerald-700 shrink-0" />
                            ) : (
                              <Square className="h-4 w-4 text-stone-400 shrink-0" />
                            )}
                            <span
                              className={`font-semibold truncate ${
                                checked
                                  ? "line-through text-stone-400"
                                  : "text-stone-900"
                              }`}
                            >
                              {line.quantity}× {line.menuItem.name}
                            </span>
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="font-bold text-stone-900">
                              {formatAud(line.lineSubtotalAud)}
                            </span>
                            {line.lineMarkupAud > 0 && (
                              <span className="ml-1.5 text-[10px] text-rose-700">
                                (+{formatAud(line.lineMarkupAud)} app markup)
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Transparent AUD Cost Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-slate-50/70 p-3 text-[11px] border border-slate-200/80 tabular-nums">
                  <div>
                    <div className="text-stone-500">Base Menu Value</div>
                    <div className="font-bold text-stone-900">
                      {formatAud(leg.baseMenuSubtotalAud)}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">Partner Markup</div>
                    <div
                      className={`font-bold ${
                        leg.markupPenaltyAud > 0
                          ? "text-rose-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {leg.markupPenaltyAud > 0
                        ? `+${formatAud(leg.markupPenaltyAud)}`
                        : "$0.00 (0%)"}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">Service Fee</div>
                    <div className="font-bold text-stone-900">
                      {formatAud(leg.serviceFeeAud)} ({leg.serviceFeePct}%)
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">
                      Delivery
                      {leg.smallOrderFeeAud > 0 ? " + Small Basket" : ""}
                    </div>
                    <div className="font-bold text-stone-900">
                      {formatAud(
                        roundToCents(leg.deliveryFeeAud + leg.smallOrderFeeAud)
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Footer: Direct Order Placement vs Partner Storefront Handoff */}
                {leg.isZeroCommission ? (
                  receipt ? (
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                          Direct Kitchen Order Confirmed · #{receipt.id}
                        </span>
                        <span className="text-xs font-bold tabular-nums">
                          {formatAud(receipt.totalAud)} Paid Direct
                        </span>
                      </div>
                      <p className="text-xs text-emerald-900 tabular-nums">
                        Sent straight to{" "}
                        <strong>{leg.restaurant.name}</strong> (
                        {receipt.fulfillmentType}, ~{leg.estimatedEtaMinutes}{" "}
                        mins). You saved{" "}
                        <strong>
                          {formatAud(receipt.savedVsAggregatorAud)}
                        </strong>{" "}
                        in aggregator markups & fees, and 100% of revenue stays
                        with the restaurant!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder={
                            sessionUser?.displayName ||
                            "Your Name for Kitchen Ticket"
                          }
                          aria-label="Customer name for direct order"
                          className="min-h-11 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base sm:text-xs font-medium text-stone-900 sm:w-56 focus:outline-2 focus:outline-emerald-700"
                        />
                        <button
                          type="button"
                          disabled={submittingLegId === legKey}
                          onClick={() => handlePlaceDirectOrder(leg)}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          <span>
                            {submittingLegId === legKey
                              ? "Sending Direct to Kitchen…"
                              : `Place 1-Click Commission-Free Order (${formatAud(
                                  leg.legTotalAud
                                )})`}
                          </span>
                        </button>
                      </div>
                      {legErrors[legKey] && (
                        <p className="text-xs font-semibold text-rose-700">
                          {legErrors[legKey]}
                        </p>
                      )}
                    </div>
                  )
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[11px] text-stone-500">
                      Tick off items above after launching {leg.platform}.
                    </span>

                    <button
                      type="button"
                      onClick={() => openPartnerTab(leg)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                        isTabOpened
                          ? "bg-emerald-50 text-emerald-900 border border-emerald-300"
                          : "bg-stone-900 text-white hover:bg-orange-800"
                      }`}
                    >
                      {isTabOpened ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-700" />
                          <span>Re-open {leg.platform} Storefront ↗</span>
                        </>
                      ) : (
                        <>
                          <span>Open {leg.platform} Storefront</span>
                          <ExternalLink className="h-3.5 w-3.5 text-amber-300" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Sticky Modal Footer: Post-Order Cart Cleanup */}
        <div className="border-t border-stone-200 bg-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-stone-600">
            {Object.keys(directReceipts).length > 0 ||
            Object.keys(openedTabsByLeg).length > 0
              ? "Ready to clear these ordered dishes from your Smart Cart?"
              : "You can keep items in Smart Cart or clear once ordered."}
          </span>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Keep Cart & Close
            </button>

            <button
              type="button"
              onClick={() => {
                const allModalItemIds = legs.flatMap((leg) =>
                  leg.lines.map((l) => l.menuItem.id)
                );
                onClearOrderedItemsAndClose(allModalItemIds);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-900 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-200" />
              <span>Done — Clear Ordered Items from Cart</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
