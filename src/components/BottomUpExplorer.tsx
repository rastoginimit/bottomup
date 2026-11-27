"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  CheckCircle2,
  FilterX,
  Search,
  ShieldAlert,
  Sparkles,
  Store,
  Utensils,
  X,
} from "lucide-react";
import { computeParadoxMetrics } from "@/lib/domain-math";
import {
  BottomUpDatabase,
  CityFilter,
  CreateReviewResult,
  DietaryTag,
  MenuItem,
  Restaurant,
} from "@/types/domain";
import { Navbar } from "@/components/Navbar";
import { DishCard } from "@/components/DishCard";
import { RestaurantCard } from "@/components/RestaurantCard";
import { VenueMenuDrawer } from "@/components/VenueMenuDrawer";
import { DishDetailReviewDrawer } from "@/components/DishDetailReviewDrawer";

interface BottomUpExplorerProps {
  initialData: BottomUpDatabase;
}

type ViewMode = "dishes" | "restaurants";
type SortOption =
  | "highest-dish"
  | "biggest-gem"
  | "lowest-price"
  | "most-reviewed";

const QUICK_CRAVING_CHIPS = [
  { slug: "daal-makhni", label: "🔥 Daal Makhni" },
  { slug: "butter-chicken", label: "🥘 Butter Chicken" },
  { slug: "curry-laksa", label: "🍜 Curry Laksa" },
  { slug: "chicken-parmigiana", label: "🍗 Chicken Parmigiana" },
  { slug: "birria-tacos", label: "🌮 Birria Tacos" },
  { slug: "garlic-cheese-naan", label: "🫓 Garlic Cheese Naan" },
] as const;

const DIETARY_FILTER_PILLS: { tag: DietaryTag; label: string }[] = [
  { tag: "Vegetarian", label: "🌱 Vegetarian" },
  { tag: "Vegan", label: "🌿 Vegan" },
  { tag: "Gluten-Free", label: "🌾 Gluten-Free" },
  { tag: "Halal", label: "Halal" },
];

export function BottomUpExplorer({ initialData }: BottomUpExplorerProps) {
  const [db, setDb] = useState<BottomUpDatabase>(initialData);
  const [selectedCity, setSelectedCity] = useState<CityFilter>("All Australia");
  const [viewMode, setViewMode] = useState<ViewMode>("dishes");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCravingSlug, setActiveCravingSlug] = useState<string | null>(
    null
  );
  const [sortBy, setSortBy] = useState<SortOption>("highest-dish");
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [hideOverhypedTraps, setHideOverhypedTraps] = useState(false);
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);

  // Active modals/drawers
  const [inspectedVenueId, setInspectedVenueId] = useState<string | null>(null);
  const [inspectedDishId, setInspectedDishId] = useState<string | null>(null);
  const [allowDishPickerInDrawer, setAllowDishPickerInDrawer] = useState(false);

  // Reset Demo feedback
  const [isResetting, setIsResetting] = useState(false);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // `/` keyboard shortcut to focus search bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const restaurantMap = useMemo(
    () => new Map(db.restaurants.map((r) => [r.id, r])),
    [db.restaurants]
  );

  const toggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const clearAllFilters = () => {
    setSearchQuery("");
    setActiveCravingSlug(null);
    setHiddenGemsOnly(false);
    setHideOverhypedTraps(false);
    setSelectedDietary([]);
    setSortBy("highest-dish");
  };

  const activateDaalParadoxSpotlight = () => {
    setViewMode("dishes");
    setActiveCravingSlug("daal-makhni");
    setSearchQuery("");
    setHiddenGemsOnly(false);
    setHideOverhypedTraps(false);
    setSelectedDietary([]);
    setSortBy("highest-dish");
  };

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matches = db.menuItems.filter((item) => {
      const venue = restaurantMap.get(item.restaurantId);
      if (!venue) return false;

      if (selectedCity !== "All Australia" && venue.city !== selectedCity) {
        return false;
      }

      if (activeCravingSlug && item.canonicalDishSlug !== activeCravingSlug) {
        return false;
      }

      const paradox = computeParadoxMetrics(item.dishRating, venue.venueRating);

      if (hiddenGemsOnly && paradox.badgeType !== "hidden-gem") {
        return false;
      }

      if (hideOverhypedTraps && paradox.badgeType === "overhyped-trap") {
        return false;
      }

      if (selectedDietary.length > 0) {
        const hasAll = selectedDietary.every((req) =>
          item.dietaryTags.includes(req)
        );
        if (!hasAll) return false;
      }

      if (q.length > 0) {
        const haystack = [
          item.name,
          item.canonicalDishName,
          item.category,
          item.description,
          ...item.topSentimentTags,
          ...item.dietaryTags,
          venue.name,
          venue.suburb,
          venue.city,
          ...venue.cuisineTypes,
        ]
          .join(" ")
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    matches.sort((a, b) => {
      const venueA = restaurantMap.get(a.restaurantId)!;
      const venueB = restaurantMap.get(b.restaurantId)!;

      if (sortBy === "highest-dish") {
        if (b.dishRating !== a.dishRating) return b.dishRating - a.dishRating;
        const deltaA = a.dishRating - venueA.venueRating;
        const deltaB = b.dishRating - venueB.venueRating;
        return deltaB - deltaA;
      }

      if (sortBy === "biggest-gem") {
        const deltaA = a.dishRating - venueA.venueRating;
        const deltaB = b.dishRating - venueB.venueRating;
        if (deltaB !== deltaA) return deltaB - deltaA;
        return b.dishRating - a.dishRating;
      }

      if (sortBy === "lowest-price") {
        if (a.basePriceAud !== b.basePriceAud) {
          return a.basePriceAud - b.basePriceAud;
        }
        return b.dishRating - a.dishRating;
      }

      if (sortBy === "most-reviewed") {
        if (b.reviewCount !== a.reviewCount) {
          return b.reviewCount - a.reviewCount;
        }
        return b.dishRating - a.dishRating;
      }

      return 0;
    });

    return matches;
  }, [
    db.menuItems,
    restaurantMap,
    selectedCity,
    activeCravingSlug,
    hiddenGemsOnly,
    hideOverhypedTraps,
    selectedDietary,
    searchQuery,
    sortBy,
  ]);

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.restaurants
      .filter((venue) => {
        if (selectedCity !== "All Australia" && venue.city !== selectedCity) {
          return false;
        }

        const venueDishes = db.menuItems.filter(
          (i) => i.restaurantId === venue.id
        );

        if (
          activeCravingSlug &&
          !venueDishes.some((i) => i.canonicalDishSlug === activeCravingSlug)
        ) {
          return false;
        }

        if (q.length > 0) {
          const dishNames = venueDishes.map((d) => d.name).join(" ");
          const haystack = [
            venue.name,
            venue.suburb,
            venue.city,
            venue.signatureStory,
            ...venue.cuisineTypes,
            dishNames,
          ]
            .join(" ")
            .toLowerCase();

          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => b.venueRating - a.venueRating);
  }, [
    db.restaurants,
    db.menuItems,
    selectedCity,
    activeCravingSlug,
    searchQuery,
  ]);

  const inspectedVenue: Restaurant | null = inspectedVenueId
    ? restaurantMap.get(inspectedVenueId) ?? null
    : null;

  const inspectedDish: MenuItem | null = inspectedDishId
    ? db.menuItems.find((i) => i.id === inspectedDishId) ?? null
    : null;

  const handleOpenQuickRate = () => {
    const defaultDish = filteredDishes[0] ?? db.menuItems[0];
    if (defaultDish) {
      setAllowDishPickerInDrawer(true);
      setInspectedDishId(defaultDish.id);
    }
  };

  const handleInspectDish = (item: MenuItem) => {
    setAllowDishPickerInDrawer(false);
    setInspectedDishId(item.id);
  };

  const handleInspectVenue = (venue: Restaurant) => {
    setInspectedDishId(null);
    setInspectedVenueId(venue.id);
  };

  const handleReviewSubmitted = (result: CreateReviewResult) => {
    setDb((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((m) =>
        m.id === result.updatedMenuItem.id ? result.updatedMenuItem : m
      ),
      dishReviews: [result.review, ...prev.dishReviews],
      lastUpdatedAt: new Date().toISOString(),
    }));
  };

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const payload = await res.json();
      if (res.ok && payload.ok && payload.data) {
        setDb(payload.data as BottomUpDatabase);
        setToastBanner(
          "Demo database reset to fresh Sydney & Melbourne seed ratings."
        );
        setTimeout(() => setToastBanner(null), 4000);
      }
    } finally {
      setIsResetting(false);
    }
  };

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (activeCravingSlug ? 1 : 0) +
    (hiddenGemsOnly ? 1 : 0) +
    (hideOverhypedTraps ? 1 : 0) +
    selectedDietary.length;

  const hiddenGemsTotal = useMemo(
    () =>
      filteredDishes.filter((d) => {
        const v = restaurantMap.get(d.restaurantId);
        return (
          v &&
          computeParadoxMetrics(d.dishRating, v.venueRating).badgeType ===
            "hidden-gem"
        );
      }).length,
    [filteredDishes, restaurantMap]
  );

  const trapsTotal = useMemo(
    () =>
      filteredDishes.filter((d) => {
        const v = restaurantMap.get(d.restaurantId);
        return (
          v &&
          computeParadoxMetrics(d.dishRating, v.venueRating).badgeType ===
            "overhyped-trap"
        );
      }).length,
    [filteredDishes, restaurantMap]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        onOpenQuickRate={handleOpenQuickRate}
        onResetDemo={handleResetDemo}
        isResetting={isResetting}
        totalDishesCount={db.menuItems.length}
      />

      {toastBanner && (
        <div
          role="status"
          className="bg-emerald-900 text-emerald-50 px-4 py-2 text-center text-xs font-semibold flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          <span>{toastBanner}</span>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Editorial Hero & "Daal Makhni Paradox" Callout */}
        <section className="relative overflow-hidden rounded-3xl border border-stone-200 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950 p-6 text-white shadow-sm sm:p-8">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 border border-amber-400/30">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dish-Level Culinary Intelligence · Inner Sydney & Melbourne</span>
              </div>

              <h1 className="font-editorial text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
                Stop ordering a 3.3★ dish just because the restaurant sign has
                4.6★.
              </h1>

              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-stone-300">
                Google & delivery apps average ambient lighting, cocktails, and
                40 menu items into one blunt venue score.{" "}
                <strong className="text-white">BottomUp</strong> ranks every
                individual plate so you uncover{" "}
                <span className="text-emerald-300 font-semibold">
                  4.9★ Hidden Gems
                </span>{" "}
                in humble kitchens and dodge{" "}
                <span className="text-rose-300 font-semibold">
                  Overhyped Traps
                </span>
                .
              </p>
            </div>

            {/* Live Daal Makhni Paradox Explainer Card */}
            <div className="lg:col-span-5 rounded-2xl bg-white/10 backdrop-blur-sm p-4 border border-white/15 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  The Daal Makhni Paradox · Live Proof
                </span>
                <span className="text-[11px] text-stone-300 tabular-nums">
                  2.6 km apart in Sydney
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                <div className="rounded-xl bg-rose-950/65 p-3 border border-rose-400/30">
                  <div className="text-[11px] text-rose-200 font-semibold">
                    Crown St Spice Room
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-300">
                    Venue: <strong className="text-white">4.6★</strong> (Butter
                    Chicken 4.9★)
                  </div>
                  <div className="mt-2 text-sm font-extrabold text-rose-300">
                    Daal: 3.3★ (-1.3★)
                  </div>
                  <div className="mt-0.5 text-[10px] text-rose-200/90">
                    $26.00 · “Watery Gravy”
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-950/65 p-3 border border-emerald-400/35">
                  <div className="text-[11px] text-emerald-200 font-semibold">
                    Glebe Point Dhaba
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-300">
                    Venue: <strong className="text-white">3.9★</strong> (Modest
                    canteen)
                  </div>
                  <div className="mt-2 text-sm font-extrabold text-emerald-300">
                    Daal: 4.9★ (+1.0★)
                  </div>
                  <div className="mt-0.5 text-[10px] text-emerald-200/90">
                    $19.50 · “24hr Coal Smoke”
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={activateDaalParadoxSpotlight}
                className="w-full rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300 transition-colors cursor-pointer"
              >
                Compare All 7 Daal Makhnis Across Sydney & Melbourne →
              </button>
            </div>
          </div>
        </section>

        {/* Search + Craving Chips + View Mode Controls */}
        <section
          aria-label="Dish discovery controls"
          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Instant Search Bar */}
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dish ('Daal Makhni', 'Laksa', 'Parmi'), suburb ('Fitzroy', 'Surry Hills'), or tag ('Smoky')…"
                aria-label="Search dishes, cuisines, tags, or restaurants"
                className="w-full rounded-xl border border-stone-300 bg-[#FAF8F5] py-2.5 pl-10 pr-16 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-2 focus:outline-orange-700"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search query"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-900 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-stone-300 bg-white px-1.5 py-0.5 font-mono text-[11px] text-stone-500 sm:inline-block">
                  /
                </kbd>
              )}
            </div>

            {/* View Mode Toggle: Rank by Dish vs Browse Restaurants */}
            <div
              role="group"
              aria-label="View mode"
              className="flex shrink-0 rounded-xl border border-stone-200 bg-stone-100 p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("dishes")}
                aria-pressed={viewMode === "dishes"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "dishes"
                    ? "bg-stone-900 text-white shadow-2xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>🍲 Rank by Dish</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("restaurants")}
                aria-pressed={viewMode === "restaurants"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "restaurants"
                    ? "bg-stone-900 text-white shadow-2xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Store className="h-3.5 w-3.5" />
                <span>🏪 Browse Restaurants</span>
              </button>
            </div>
          </div>

          {/* 1-Click Quick-Craving Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mr-1">
              Craving:
            </span>
            {QUICK_CRAVING_CHIPS.map((chip) => {
              const active = activeCravingSlug === chip.slug;
              return (
                <button
                  key={chip.slug}
                  type="button"
                  onClick={() =>
                    setActiveCravingSlug((prev) =>
                      prev === chip.slug ? null : chip.slug
                    )
                  }
                  aria-pressed={active}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-orange-700 text-white shadow-2xs ring-2 ring-orange-300"
                      : "bg-[#FAF8F5] text-stone-800 border border-stone-200 hover:border-orange-300 hover:bg-orange-50/50"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Sort & Paradox / Dietary Filter Bar */}
          {viewMode === "dishes" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3.5">
              {/* Paradox & Dietary Toggles */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHiddenGemsOnly((v) => !v)}
                  aria-pressed={hiddenGemsOnly}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    hiddenGemsOnly
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-emerald-50/70 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                  }`}
                >
                  <span>✨ Hidden Gems Only</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHideOverhypedTraps((v) => !v)}
                  aria-pressed={hideOverhypedTraps}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    hideOverhypedTraps
                      ? "bg-stone-900 text-white border-stone-900"
                      : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                  <span>🛡️ Hide Overhyped Traps</span>
                </button>

                <span className="mx-1 hidden h-4 w-px bg-stone-200 sm:inline-block" />

                {DIETARY_FILTER_PILLS.map((pill) => {
                  const active = selectedDietary.includes(pill.tag);
                  return (
                    <button
                      key={pill.tag}
                      type="button"
                      onClick={() => toggleDietary(pill.tag)}
                      aria-pressed={active}
                      className={`rounded-full px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? "bg-stone-800 text-white border-stone-800"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-orange-800 hover:bg-orange-50 cursor-pointer"
                  >
                    <FilterX className="h-3.5 w-3.5" />
                    <span>Clear ({activeFilterCount})</span>
                  </button>
                )}
              </div>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-2">
                <ArrowUpDown
                  className="h-3.5 w-3.5 text-stone-500"
                  aria-hidden="true"
                />
                <label htmlFor="dish-sort-select" className="sr-only">
                  Sort dishes by
                </label>
                <select
                  id="dish-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-xl border border-stone-300 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-stone-900 focus:outline-2 focus:outline-orange-700 cursor-pointer"
                >
                  <option value="highest-dish">Sort: Highest Dish ★</option>
                  <option value="biggest-gem">
                    Sort: Biggest Hidden Gem (+Δ)
                  </option>
                  <option value="lowest-price">
                    Sort: Lowest Price ($AUD)
                  </option>
                  <option value="most-reviewed">Sort: Most Reviewed</option>
                </select>
              </div>
            </div>
          )}
        </section>

        {/* Results Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-600 tabular-nums">
          {viewMode === "dishes" ? (
            <div>
              Showing{" "}
              <strong className="text-stone-900">{filteredDishes.length}</strong>{" "}
              {filteredDishes.length === 1 ? "dish" : "dishes"} in{" "}
              <strong className="text-stone-900">{selectedCity}</strong> ·{" "}
              <span className="text-emerald-800 font-semibold">
                {hiddenGemsTotal} Hidden Gems
              </span>{" "}
              ·{" "}
              <span className="text-rose-800 font-semibold">
                {trapsTotal} Below-Venue Traps
              </span>
            </div>
          ) : (
            <div>
              Showing{" "}
              <strong className="text-stone-900">
                {filteredRestaurants.length}
              </strong>{" "}
              {filteredRestaurants.length === 1 ? "restaurant" : "restaurants"}{" "}
              in <strong className="text-stone-900">{selectedCity}</strong> —
              click any venue to inspect What to Order vs What to Avoid
            </div>
          )}
        </div>

        {/* Main Discovery Grid */}
        {viewMode === "dishes" ? (
          filteredDishes.length > 0 ? (
            <section
              aria-label="Ranked dishes"
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filteredDishes.map((item) => {
                const venue = restaurantMap.get(item.restaurantId);
                if (!venue) return null;
                return (
                  <DishCard
                    key={item.id}
                    item={item}
                    restaurant={venue}
                    onInspectDish={handleInspectDish}
                    onInspectVenue={handleInspectVenue}
                  />
                );
              })}
            </section>
          ) : (
            <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center space-y-3">
              <p className="font-editorial text-xl font-bold text-stone-900">
                No dishes match your active filters
              </p>
              <p className="text-xs text-stone-600 max-w-md mx-auto">
                Try relaxing a dietary tag, switching from {selectedCity} to All
                Australia, or clearing the search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  setSelectedCity("All Australia");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-800 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          )
        ) : filteredRestaurants.length > 0 ? (
          <section
            aria-label="Restaurants directory"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filteredRestaurants.map((venue) => {
              const items = db.menuItems.filter(
                (i) => i.restaurantId === venue.id
              );
              return (
                <RestaurantCard
                  key={venue.id}
                  restaurant={venue}
                  menuItems={items}
                  onInspectVenue={handleInspectVenue}
                  onInspectDish={handleInspectDish}
                />
              );
            })}
          </section>
        ) : (
          <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center space-y-3">
            <p className="font-editorial text-xl font-bold text-stone-900">
              No restaurants match your search
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-800 cursor-pointer"
            >
              Clear Search
            </button>
          </div>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="mt-12 border-t border-stone-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-stone-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            <strong className="font-editorial text-stone-800">BottomUp</strong>{" "}
            — Dish-Level Culinary Discovery · Inner Sydney (NSW) & Inner
            Melbourne (VIC) · Prices in AUD $
          </p>
          <p className="tabular-nums">
            {db.restaurants.length} Venues · {db.menuItems.length} Rated Plates
            · {db.dishReviews.length} Diner Dish Reviews
          </p>
        </div>
      </footer>

      {/* Full Categorized Venue Menu Inspector Drawer */}
      <VenueMenuDrawer
        restaurant={inspectedVenue}
        menuItems={db.menuItems}
        onClose={() => setInspectedVenueId(null)}
        onInspectDish={(dish) => {
          setInspectedVenueId(null);
          handleInspectDish(dish);
        }}
      />

      {/* Dish Detail & Structured Review Drawer */}
      <DishDetailReviewDrawer
        item={inspectedDish}
        allowDishPicker={allowDishPickerInDrawer}
        allMenuItems={db.menuItems}
        allRestaurants={db.restaurants}
        allReviews={db.dishReviews}
        onSelectDish={(nextDish) => setInspectedDishId(nextDish.id)}
        onInspectVenue={handleInspectVenue}
        onReviewSubmitted={handleReviewSubmitted}
        onClose={() => setInspectedDishId(null)}
      />
    </div>
  );
}
