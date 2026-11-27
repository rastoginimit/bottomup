"use client";

import React from "react";
import {
  MapPin,
  Plus,
  RotateCcw,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { formatAud } from "@/lib/domain-math";
import { CityFilter } from "@/types/domain";

interface NavbarProps {
  selectedCity: CityFilter;
  onSelectCity: (city: CityFilter) => void;
  onOpenQuickRate: () => void;
  onOpenCart: () => void;
  cartCount: number;
  cartBestTotalAud: number;
  onResetDemo: () => void;
  isResetting: boolean;
  totalDishesCount: number;
}

const CITY_OPTIONS: CityFilter[] = ["All Australia", "Sydney", "Melbourne"];

export function Navbar({
  selectedCity,
  onSelectCity,
  onOpenQuickRate,
  onOpenCart,
  cartCount,
  cartBestTotalAud,
  onResetDemo,
  isResetting,
  totalDishesCount,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-[#FAF8F5]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-amber-400 shadow-xs">
            <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-editorial text-xl font-bold tracking-tight text-stone-900">
                BottomUp
              </span>
              <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-900 border border-orange-200">
                AU · AUD $
              </span>
            </div>
            <p className="text-xs text-stone-600">
              Rate the Dish, Not Just the Sign
            </p>
          </div>
        </div>

        {/* City Selector */}
        <nav
          aria-label="Australian city filter"
          className="order-3 flex w-full items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-100/90 p-1 sm:order-2 sm:w-auto"
        >
          {CITY_OPTIONS.map((city) => {
            const active = selectedCity === city;
            return (
              <button
                key={city}
                type="button"
                onClick={() => onSelectCity(city)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-white text-stone-900 shadow-xs ring-1 ring-stone-200"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {city !== "All Australia" && (
                  <MapPin
                    className={`h-3.5 w-3.5 ${
                      active ? "text-orange-700" : "text-stone-400"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{city}</span>
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          <span className="hidden xl:inline-block text-xs text-stone-500 tabular-nums mr-1">
            {totalDishesCount} dishes
          </span>

          <button
            type="button"
            onClick={onResetDemo}
            disabled={isResetting}
            title="Reset local demo database to fresh seed ratings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 ${isResetting ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span className="hidden md:inline">
              {isResetting ? "Resetting…" : "Reset Demo"}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenQuickRate}
            className="inline-flex items-center gap-1 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-950 hover:bg-orange-100 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-orange-700" aria-hidden="true" />
            <span className="hidden sm:inline">Rate a Dish</span>
            <span className="sm:hidden">Rate</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer tabular-nums ${
              cartCount > 0
                ? "bg-emerald-800 text-white hover:bg-emerald-900"
                : "bg-stone-900 text-white hover:bg-orange-800"
            }`}
          >
            <ShoppingBag
              className="h-3.5 w-3.5 text-amber-300"
              aria-hidden="true"
            />
            {cartCount > 0 ? (
              <span>
                Cart ({cartCount}) · Best {formatAud(cartBestTotalAud)}
              </span>
            ) : (
              <span>Smart Cart (0)</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
