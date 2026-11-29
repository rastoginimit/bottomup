"use client";

import React from "react";
import {
  BarChart3,
  ChevronDown,
  LogOut,
  MapPin,
  ShoppingBag,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { getShortVenueBadgeName } from "@/components/AuthBottomSheet";
import {
  DinerLocationState,
  PublicSessionUser,
  Restaurant,
} from "@/types/domain";

export type DinerNavTab = "dishes" | "restaurants" | "cook";
export type OwnerNavTab = "overview" | "rivals" | "direct" | "winback";

interface NavbarProps {
  sessionUser: PublicSessionUser | null;
  managedRestaurant?: Restaurant | null;
  locationState: DinerLocationState;
  onOpenLocationSheet: () => void;
  dinerTab: DinerNavTab;
  onSelectDinerTab: (tab: DinerNavTab) => void;
  ownerTab: OwnerNavTab;
  onSelectOwnerTab: (tab: OwnerNavTab) => void;
  cartCount: number;
  openAlertsCount: number;
  onOpenCart: () => void;
  onOpenAuthSheet: () => void;
  onLogout: () => void;
}

function formatLocationPillLabel(locationState: DinerLocationState): string {
  if (locationState.mode === "nearby" && locationState.coords) {
    const shortPin = locationState.coords.label
      .replace(/\s*—.*$/, "")
      .replace(/\s*\(.*\)$/, "");
    const radText =
      locationState.radiusKm > 0 ? `${locationState.radiusKm}km` : "Any";
    return `${shortPin} · ${radText}`;
  }
  if (locationState.mode === "city" && locationState.city !== "All") {
    return locationState.city;
  }
  return "All AU";
}

export function Navbar({
  sessionUser,
  managedRestaurant,
  locationState,
  onOpenLocationSheet,
  dinerTab,
  onSelectDinerTab,
  ownerTab,
  onSelectOwnerTab,
  cartCount,
  openAlertsCount,
  onOpenCart,
  onOpenAuthSheet,
  onLogout,
}: NavbarProps) {
  const isOwner = sessionUser?.role === "restaurant_owner";
  const pillLabel = formatLocationPillLabel(locationState);
  const isNearbyActive =
    locationState.mode === "nearby" && Boolean(locationState.coords);

  return (
    <header
      className={`sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] backdrop-blur-md transition-colors ${
        isOwner
          ? "border-slate-800 bg-slate-950/95 text-slate-100"
          : "border-slate-200/80 bg-white/95 text-slate-900"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Crisp Logo Mark + Location & Radius Pill (Diner) or Owner Badge */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() =>
              isOwner ? onSelectOwnerTab("overview") : onSelectDinerTab("dishes")
            }
            className="flex items-center gap-2 rounded-xl py-1 text-left cursor-pointer shrink-0"
          >
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl shadow-2xs ${
                isOwner
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-slate-900 text-amber-400"
              }`}
            >
              {isOwner ? (
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <span
              className={`font-editorial text-lg font-bold tracking-tight ${
                isOwner ? "text-white" : "text-slate-900"
              }`}
            >
              BottomUp
            </span>
          </button>

          {!isOwner ? (
            <button
              type="button"
              onClick={onOpenLocationSheet}
              aria-label="Choose location and nearby radius"
              className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold shadow-2xs transition-colors cursor-pointer tabular-nums ${
                isNearbyActive
                  ? "border-orange-300 bg-orange-50/80 text-slate-900 hover:bg-orange-100/70"
                  : "border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
              <span className="truncate max-w-[118px] sm:max-w-[180px]">
                {pillLabel}
              </span>
              <ChevronDown className="h-3 w-3 text-slate-400 shrink-0" />
            </button>
          ) : (
            <span className="hidden sm:inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              Owner Portal
            </span>
          )}
        </div>

        {/* Desktop Center Navigation (`hidden md:flex`) */}
        <nav
          aria-label={isOwner ? "Owner workspace sections" : "Diner sections"}
          className="hidden md:flex items-center gap-1"
        >
          {isOwner ? (
            <>
              {(
                [
                  { id: "overview", label: "Overview", badge: openAlertsCount },
                  { id: "rivals", label: "5km Rivals", badge: 0 },
                  { id: "direct", label: "Direct & Orders", badge: 0 },
                  { id: "winback", label: "Win-Back", badge: 0 },
                ] as const
              ).map((tab) => {
                const active = ownerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectOwnerTab(tab.id)}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-300 hover:bg-slate-900 hover:text-white"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold tabular-nums ${
                          active
                            ? "bg-slate-950 text-emerald-300"
                            : "bg-rose-600 text-white"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </>
          ) : (
            <>
              {(
                [
                  { id: "dishes", label: "Dishes" },
                  { id: "restaurants", label: "Venues" },
                  { id: "cook", label: "Recipes" },
                ] as const
              ).map((tab) => {
                const active = dinerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectDinerTab(tab.id)}
                    aria-current={active ? "page" : undefined}
                    className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onOpenCart}
                className={`ml-1 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  cartCount > 0
                    ? "bg-emerald-700 text-white hover:bg-emerald-800"
                    : "border border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Cart ({cartCount})</span>
              </button>
            </>
          )}
        </nav>

        {/* Right: Sign In / User Avatar Pill / Owner Sign Out */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!sessionUser ? (
            <button
              type="button"
              onClick={onOpenAuthSheet}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-orange-700 transition-colors cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-amber-300" />
              <span>Sign In</span>
            </button>
          ) : isOwner ? (
            <>
              <button
                type="button"
                onClick={onOpenAuthSheet}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-100 hover:border-slate-500 transition-colors cursor-pointer"
              >
                <span className="truncate max-w-[132px] sm:max-w-none">
                  🏪 {getShortVenueBadgeName(managedRestaurant)} · Owner
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out of owner portal"
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-rose-600 hover:border-rose-500 hover:text-white transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthSheet}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white pl-1.5 pr-3 py-1 text-xs font-bold text-slate-900 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[10px] font-extrabold text-amber-300">
                {sessionUser.avatarInitials}
              </span>
              <span className="truncate max-w-[105px] sm:max-w-none">
                {sessionUser.handle}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
