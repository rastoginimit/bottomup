"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  CheckCircle2,
  Film,
  FilterX,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Store,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import { optimizeSmartCart } from "@/lib/cart-optimizer";
import { computeParadoxMetrics, formatAud } from "@/lib/domain-math";
import {
  BottomUpDatabase,
  CartItem,
  CityFilter,
  CreateReviewResult,
  DietaryTag,
  DirectOrderRecord,
  FulfillmentMode,
  MenuItem,
  PartnerPlatform,
  RecipeFormatBadge,
  RecipeVideo,
  Restaurant,
  VenuePlatformLeg,
  WinBackCampaign,
} from "@/types/domain";
import { Navbar, WorkspaceMode } from "@/components/Navbar";
import { B2BOwnerPortal } from "@/components/B2BOwnerPortal";
import { DishCard } from "@/components/DishCard";
import { RestaurantCard } from "@/components/RestaurantCard";
import { VenueMenuDrawer } from "@/components/VenueMenuDrawer";
import {
  DishDetailReviewDrawer,
  DishDrawerTab,
} from "@/components/DishDetailReviewDrawer";
import { SmartCartDrawer } from "@/components/SmartCartDrawer";
import { OrderHandoffModal } from "@/components/OrderHandoffModal";
import { RecipeVideoCard } from "@/components/RecipeVideoCard";
import { SubmitRecipeModal } from "@/components/SubmitRecipeModal";

interface BottomUpExplorerProps {
  initialData: BottomUpDatabase;
}

type ViewMode = "dishes" | "restaurants" | "cook";
type SortOption =
  | "highest-dish"
  | "biggest-gem"
  | "lowest-price"
  | "most-reviewed";

const CITY_STORAGE_KEY = "bottomup_selected_city_v1";
const CART_STORAGE_KEY = "bottomup_smart_cart_v1";
const STORAGE_EVENT_NAME = "bottomup-local-storage";

interface PersistedCartState {
  items: CartItem[];
  fulfillmentMode: FulfillmentMode;
  hasDeliveryPass: boolean;
  selectedStrategy: "split" | "single";
  selectedSinglePlatform: PartnerPlatform | null;
}

const DEFAULT_CART_STATE: PersistedCartState = {
  items: [],
  fulfillmentMode: "Delivery",
  hasDeliveryPass: false,
  selectedStrategy: "split",
  selectedSinglePlatform: null,
};

const DEFAULT_CART_JSON = JSON.stringify(DEFAULT_CART_STATE);

function subscribeLocalStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(STORAGE_EVENT_NAME, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(STORAGE_EVENT_NAME, handler);
  };
}

function getCityClientSnapshot(): CityFilter {
  try {
    const raw = window.localStorage.getItem(CITY_STORAGE_KEY);
    if (raw === "Sydney" || raw === "Melbourne" || raw === "All Australia") {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return "All Australia";
}

function getCityServerSnapshot(): CityFilter {
  return "All Australia";
}

function getCartClientSnapshot(): string {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY) ?? DEFAULT_CART_JSON;
  } catch {
    return DEFAULT_CART_JSON;
  }
}

function getCartServerSnapshot(): string {
  return DEFAULT_CART_JSON;
}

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

  const selectedCity = useSyncExternalStore(
    subscribeLocalStorage,
    getCityClientSnapshot,
    getCityServerSnapshot
  );

  const setSelectedCity = useCallback((nextCity: CityFilter) => {
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, nextCity);
      window.dispatchEvent(new Event(STORAGE_EVENT_NAME));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const rawCartJson = useSyncExternalStore(
    subscribeLocalStorage,
    getCartClientSnapshot,
    getCartServerSnapshot
  );

  const persistedCart: PersistedCartState = useMemo(() => {
    try {
      const parsed = JSON.parse(rawCartJson) as Partial<PersistedCartState>;
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        fulfillmentMode:
          parsed.fulfillmentMode === "Pickup" ? "Pickup" : "Delivery",
        hasDeliveryPass: Boolean(parsed.hasDeliveryPass),
        selectedStrategy:
          parsed.selectedStrategy === "single" ? "single" : "split",
        selectedSinglePlatform: parsed.selectedSinglePlatform ?? null,
      };
    } catch {
      return DEFAULT_CART_STATE;
    }
  }, [rawCartJson]);

  const writePersistedCart = useCallback(
    (updater: (prev: PersistedCartState) => PersistedCartState) => {
      try {
        const currentRaw =
          window.localStorage.getItem(CART_STORAGE_KEY) ?? DEFAULT_CART_JSON;
        let current: PersistedCartState = DEFAULT_CART_STATE;
        try {
          const p = JSON.parse(currentRaw) as Partial<PersistedCartState>;
          current = {
            items: Array.isArray(p.items) ? p.items : [],
            fulfillmentMode:
              p.fulfillmentMode === "Pickup" ? "Pickup" : "Delivery",
            hasDeliveryPass: Boolean(p.hasDeliveryPass),
            selectedStrategy:
              p.selectedStrategy === "single" ? "single" : "split",
            selectedSinglePlatform: p.selectedSinglePlatform ?? null,
          };
        } catch {
          current = DEFAULT_CART_STATE;
        }
        const next = updater(current);
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(STORAGE_EVENT_NAME));
      } catch {
        // Ignore storage write errors
      }
    },
    []
  );

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("diner");
  const [viewMode, setViewMode] = useState<ViewMode>("dishes");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCravingSlug, setActiveCravingSlug] = useState<string | null>(
    null
  );
  const [sortBy, setSortBy] = useState<SortOption>("highest-dish");
  const [topPlatesOnly, setTopPlatesOnly] = useState(false);
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [hideOverhypedTraps, setHideOverhypedTraps] = useState(false);
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [recipeFormatFilter, setRecipeFormatFilter] = useState<
    "All" | RecipeFormatBadge | "Weeknight"
  >("All");

  // Active modals/drawers + breadcrumb + tab jump state
  const [inspectedVenueId, setInspectedVenueId] = useState<string | null>(null);
  const [returnVenueId, setReturnVenueId] = useState<string | null>(null);
  const [inspectedDishState, setInspectedDishState] = useState<{
    dishId: string;
    initialTab: DishDrawerTab;
    openNonce: number;
  } | null>(null);
  const [allowDishPickerInDrawer, setAllowDishPickerInDrawer] = useState(false);
  const [isSmartCartOpen, setIsSmartCartOpen] = useState(false);
  const [handoffState, setHandoffState] = useState<{
    sessionId: number;
    legs: VenuePlatformLeg[];
    strategyTitle: string;
  } | null>(null);
  const [submitRecipeState, setSubmitRecipeState] = useState<{
    nonce: number;
    defaultSlug: string;
  } | null>(null);

  // Reset Demo feedback
  const [isResetting, setIsResetting] = useState(false);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // `/` keyboard shortcut to focus search bar in Diner View
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || workspaceMode !== "diner") return;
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
  }, [workspaceMode]);

  const restaurantMap = useMemo(
    () => new Map(db.restaurants.map((r) => [r.id, r])),
    [db.restaurants]
  );

  const activeWinBackByDishId = useMemo(() => {
    const map = new Map<string, WinBackCampaign>();
    for (const camp of db.winBackCampaigns) {
      if (camp.status === "active" && !map.has(camp.menuItemId)) {
        map.set(camp.menuItemId, camp);
      }
    }
    return map;
  }, [db.winBackCampaigns]);

  const openAlertsCount = useMemo(
    () =>
      db.diagnosticAlerts.filter(
        (a) => a.status !== "resolved" && a.severity !== "opportunity"
      ).length,
    [db.diagnosticAlerts]
  );

  const topDishByVenueMap = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of db.menuItems) {
      const existing = map.get(item.restaurantId);
      if (!existing || item.dishRating > existing.dishRating) {
        map.set(item.restaurantId, item);
      }
    }
    return map;
  }, [db.menuItems]);

  // Recipe count & min home cost per canonical dish slug
  const recipeSummaryBySlug = useMemo(() => {
    const map = new Map<string, { count: number; minHomeCostAud: number }>();
    for (const rv of db.recipeVideos) {
      const curr = map.get(rv.canonicalDishSlug);
      if (!curr) {
        map.set(rv.canonicalDishSlug, {
          count: 1,
          minHomeCostAud: rv.estimatedHomeCostPerServeAud,
        });
      } else {
        map.set(rv.canonicalDishSlug, {
          count: curr.count + 1,
          minHomeCostAud: Math.min(
            curr.minHomeCostAud,
            rv.estimatedHomeCostPerServeAud
          ),
        });
      }
    }
    return map;
  }, [db.recipeVideos]);

  // #1 Local Dish in selectedCity per canonical dish slug (for Cook vs Order loop-closer CTA)
  const bestLocalPlateBySlug = useMemo(() => {
    const map = new Map<string, { item: MenuItem; restaurant: Restaurant }>();
    for (const item of db.menuItems) {
      const venue = restaurantMap.get(item.restaurantId);
      if (!venue) continue;
      if (selectedCity !== "All Australia" && venue.city !== selectedCity) {
        continue;
      }
      const curr = map.get(item.canonicalDishSlug);
      if (
        !curr ||
        item.dishRating > curr.item.dishRating ||
        (item.dishRating === curr.item.dishRating &&
          item.basePriceAud < curr.item.basePriceAud)
      ) {
        map.set(item.canonicalDishSlug, { item, restaurant: venue });
      }
    }
    return map;
  }, [db.menuItems, restaurantMap, selectedCity]);

  const validCartItems = useMemo(() => {
    const validIds = new Set(db.menuItems.map((m) => m.id));
    return persistedCart.items.filter(
      (ci) => validIds.has(ci.menuItemId) && ci.quantity > 0
    );
  }, [persistedCart.items, db.menuItems]);

  const cartQtyMap = useMemo(
    () => new Map(validCartItems.map((c) => [c.menuItemId, c.quantity])),
    [validCartItems]
  );

  const cartOptimization = useMemo(
    () =>
      optimizeSmartCart(
        validCartItems,
        db.restaurants,
        db.menuItems,
        db.partnerListings,
        persistedCart.fulfillmentMode,
        persistedCart.hasDeliveryPass
      ),
    [
      validCartItems,
      db.restaurants,
      db.menuItems,
      db.partnerListings,
      persistedCart.fulfillmentMode,
      persistedCart.hasDeliveryPass,
    ]
  );

  const handleUpdateCartQty = useCallback(
    (menuItemId: string, nextQty: number) => {
      writePersistedCart((prev) => {
        const clamped = Math.max(0, Math.min(20, Math.floor(nextQty)));
        const existingIdx = prev.items.findIndex(
          (i) => i.menuItemId === menuItemId
        );
        const nextItems = [...prev.items];
        if (clamped === 0) {
          if (existingIdx !== -1) nextItems.splice(existingIdx, 1);
        } else if (existingIdx !== -1) {
          nextItems[existingIdx] = { menuItemId, quantity: clamped };
        } else {
          nextItems.push({ menuItemId, quantity: clamped });
        }
        return { ...prev, items: nextItems };
      });
    },
    [writePersistedCart]
  );

  const handleAddQtyToCart = useCallback(
    (menuItemId: string, deltaQty: number, openCartAfter = false) => {
      writePersistedCart((prev) => {
        const current =
          prev.items.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;
        const nextQty = Math.max(1, Math.min(20, current + deltaQty));
        const filtered = prev.items.filter((i) => i.menuItemId !== menuItemId);
        return {
          ...prev,
          items: [...filtered, { menuItemId, quantity: nextQty }],
        };
      });
      if (openCartAfter) {
        setInspectedDishState(null);
        setInspectedVenueId(null);
        setIsSmartCartOpen(true);
      } else {
        const addedItem = db.menuItems.find((m) => m.id === menuItemId);
        if (addedItem) {
          setToastBanner(`Added ${addedItem.name} to Smart Cart!`);
          setTimeout(() => setToastBanner(null), 3000);
        }
      }
    },
    [writePersistedCart, db.menuItems]
  );

  const handleLoadDaalParadoxPreset = useCallback(() => {
    const isMelb = selectedCity === "Melbourne";
    const presetItems: CartItem[] = isMelb
      ? [
          { menuItemId: "item-swan-parmi", quantity: 1 },
          { menuItemId: "item-brunswick-daal", quantity: 1 },
          { menuItemId: "item-brunswick-naan", quantity: 2 },
        ]
      : [
          { menuItemId: "item-crown-butter-chicken", quantity: 1 },
          { menuItemId: "item-glebe-daal", quantity: 1 },
          { menuItemId: "item-glebe-naan", quantity: 2 },
        ];

    writePersistedCart((prev) => ({
      ...prev,
      items: presetItems,
      fulfillmentMode: "Delivery",
      selectedStrategy: "split",
    }));
    setIsSmartCartOpen(true);
  }, [selectedCity, writePersistedCart]);

  const handleLoadMixedSplitPreset = useCallback(() => {
    const isMelb = selectedCity === "Melbourne";
    const mixedItems: CartItem[] = isMelb
      ? [
          { menuItemId: "item-brunswick-daal", quantity: 1 },
          { menuItemId: "item-brunswick-naan", quantity: 2 },
          { menuItemId: "item-flinders-butter-chicken", quantity: 1 },
        ]
      : [
          { menuItemId: "item-glebe-daal", quantity: 1 },
          { menuItemId: "item-glebe-naan", quantity: 2 },
          { menuItemId: "item-oxford-lamb", quantity: 1 },
        ];

    writePersistedCart((prev) => ({
      ...prev,
      items: mixedItems,
      fulfillmentMode: "Delivery",
      selectedStrategy: "split",
    }));
    setIsSmartCartOpen(true);
  }, [selectedCity, writePersistedCart]);

  const toggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const clearAllFilters = () => {
    setSearchQuery("");
    setActiveCravingSlug(null);
    setTopPlatesOnly(false);
    setHiddenGemsOnly(false);
    setHideOverhypedTraps(false);
    setSelectedDietary([]);
    setRecipeFormatFilter("All");
    setSortBy("highest-dish");
  };

  const activateDaalParadoxSpotlight = () => {
    setViewMode("dishes");
    setActiveCravingSlug("daal-makhni");
    setSearchQuery("");
    setTopPlatesOnly(false);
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

      if (topPlatesOnly && item.dishRating < 4.5) {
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
    topPlatesOnly,
    hiddenGemsOnly,
    hideOverhypedTraps,
    selectedDietary,
    searchQuery,
    sortBy,
  ]);

  const restaurantEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const entries: { venue: Restaurant; matchedDish?: MenuItem }[] = [];

    for (const venue of db.restaurants) {
      if (selectedCity !== "All Australia" && venue.city !== selectedCity) {
        continue;
      }

      const venueDishes = db.menuItems.filter(
        (i) => i.restaurantId === venue.id
      );

      let matchedDish: MenuItem | undefined;

      if (activeCravingSlug) {
        const cravingMatches = venueDishes
          .filter((i) => i.canonicalDishSlug === activeCravingSlug)
          .sort((a, b) => b.dishRating - a.dishRating);
        if (cravingMatches.length === 0) continue;
        matchedDish = cravingMatches[0];
      }

      if (q.length > 0) {
        const matchingDishesForQuery = venueDishes
          .filter((d) =>
            `${d.name} ${d.canonicalDishName} ${d.topSentimentTags.join(" ")}`
              .toLowerCase()
              .includes(q)
          )
          .sort((a, b) => b.dishRating - a.dishRating);

        const venueHaystack = [
          venue.name,
          venue.suburb,
          venue.city,
          venue.signatureStory,
          ...venue.cuisineTypes,
          ...venueDishes.map((d) => d.name),
        ]
          .join(" ")
          .toLowerCase();

        if (!venueHaystack.includes(q)) continue;
        if (!matchedDish && matchingDishesForQuery.length > 0) {
          matchedDish = matchingDishesForQuery[0];
        }
      }

      entries.push({ venue, matchedDish });
    }

    entries.sort((a, b) => {
      if (a.matchedDish && b.matchedDish) {
        if (b.matchedDish.dishRating !== a.matchedDish.dishRating) {
          return b.matchedDish.dishRating - a.matchedDish.dishRating;
        }
      }
      return b.venue.venueRating - a.venue.venueRating;
    });

    return entries;
  }, [
    db.restaurants,
    db.menuItems,
    selectedCity,
    activeCravingSlug,
    searchQuery,
  ]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return db.recipeVideos
      .filter((rv) => {
        if (activeCravingSlug && rv.canonicalDishSlug !== activeCravingSlug) {
          return false;
        }

        if (recipeFormatFilter === "Weeknight") {
          if (rv.difficulty !== "Easy Weeknight") return false;
        } else if (recipeFormatFilter !== "All") {
          if (rv.formatBadge !== recipeFormatFilter) return false;
        }

        if (q.length > 0) {
          const hay = [
            rv.title,
            rv.canonicalDishName,
            rv.creatorName,
            rv.creatorHandle,
            rv.videoPlatform,
            rv.chefSecretTip,
            rv.australianGrocerTip,
            ...rv.ingredients.map((i) => i.item),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => b.likesCount - a.likesCount);
  }, [db.recipeVideos, activeCravingSlug, recipeFormatFilter, searchQuery]);

  const inspectedVenue: Restaurant | null = inspectedVenueId
    ? restaurantMap.get(inspectedVenueId) ?? null
    : null;

  const returnVenue: Restaurant | null = returnVenueId
    ? restaurantMap.get(returnVenueId) ?? null
    : null;

  const inspectedDish: MenuItem | null = inspectedDishState
    ? db.menuItems.find((i) => i.id === inspectedDishState.dishId) ?? null
    : null;

  const handleOpenQuickRate = () => {
    const cityScopedFirst = db.menuItems.find((m) => {
      const v = restaurantMap.get(m.restaurantId);
      return (
        v && (selectedCity === "All Australia" || v.city === selectedCity)
      );
    });
    const defaultDish = filteredDishes[0] ?? cityScopedFirst ?? db.menuItems[0];
    if (defaultDish) {
      setReturnVenueId(null);
      setAllowDishPickerInDrawer(true);
      setInspectedDishState((prev) => ({
        dishId: defaultDish.id,
        initialTab: "reviews",
        openNonce: (prev?.openNonce ?? 0) + 1,
      }));
    }
  };

  const handleInspectDishFromGrid = (
    item: MenuItem,
    initialTab: DishDrawerTab = "order"
  ) => {
    setReturnVenueId(null);
    setAllowDishPickerInDrawer(false);
    setInspectedDishState((prev) => ({
      dishId: item.id,
      initialTab,
      openNonce: (prev?.openNonce ?? 0) + 1,
    }));
  };

  const handleInspectDishFromVenueMenu = (item: MenuItem) => {
    setReturnVenueId(inspectedVenueId);
    setInspectedVenueId(null);
    setAllowDishPickerInDrawer(false);
    setInspectedDishState((prev) => ({
      dishId: item.id,
      initialTab: "order",
      openNonce: (prev?.openNonce ?? 0) + 1,
    }));
  };

  const handleBackToVenueMenu = () => {
    if (!returnVenueId) return;
    const targetVenueId = returnVenueId;
    setInspectedDishState(null);
    setReturnVenueId(null);
    setInspectedVenueId(targetVenueId);
  };

  const handleInspectVenue = (venue: Restaurant) => {
    setInspectedDishState(null);
    setReturnVenueId(null);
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

  const handleRecipeUpvoted = (updatedRecipe: RecipeVideo) => {
    setDb((prev) => ({
      ...prev,
      recipeVideos: prev.recipeVideos.map((rv) =>
        rv.id === updatedRecipe.id ? updatedRecipe : rv
      ),
    }));
  };

  const handleRecipeCreated = (newRecipe: RecipeVideo) => {
    setDb((prev) => ({
      ...prev,
      recipeVideos: [newRecipe, ...prev.recipeVideos],
      lastUpdatedAt: new Date().toISOString(),
    }));
    setToastBanner(
      `Published "${newRecipe.title}" (${newRecipe.videoPlatform})!`
    );
    setTimeout(() => setToastBanner(null), 4500);
  };

  const handleDirectOrderPlaced = (order: DirectOrderRecord) => {
    setDb((prev) => ({
      ...prev,
      directOrders: [order, ...(prev.directOrders ?? [])],
      lastUpdatedAt: new Date().toISOString(),
    }));
    setToastBanner(
      `Direct Order #${order.id} confirmed! Saved ${formatAud(
        order.savedVsAggregatorAud
      )} in app fees.`
    );
    setTimeout(() => setToastBanner(null), 5000);
  };

  const handleDatabaseUpdated = useCallback(
    (
      updater: (prev: BottomUpDatabase) => BottomUpDatabase,
      toastMessage?: string
    ) => {
      setDb((prev) => updater(prev));
      if (toastMessage) {
        setToastBanner(toastMessage);
        setTimeout(() => setToastBanner(null), 4500);
      }
    },
    []
  );

  const handlePreviewInDinerView = useCallback(
    (restaurant: Restaurant, dish?: MenuItem) => {
      setWorkspaceMode("diner");
      if (dish) {
        setInspectedVenueId(null);
        setReturnVenueId(restaurant.id);
        setAllowDishPickerInDrawer(false);
        setInspectedDishState((prev) => ({
          dishId: dish.id,
          initialTab: "order",
          openNonce: (prev?.openNonce ?? 0) + 1,
        }));
      } else {
        setInspectedDishState(null);
        setReturnVenueId(null);
        setInspectedVenueId(restaurant.id);
      }
    },
    []
  );

  const handleClearOrderedItemsAndClose = (orderedIds: string[]) => {
    const idSet = new Set(orderedIds);
    writePersistedCart((prev) => ({
      ...prev,
      items: prev.items.filter((i) => !idSet.has(i.menuItemId)),
    }));
    setHandoffState(null);
    setToastBanner("Cleared completed order items from your Smart Cart.");
    setTimeout(() => setToastBanner(null), 4000);
  };

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const payload = await res.json();
      if (res.ok && payload.ok && payload.data) {
        const nextDb = payload.data as BottomUpDatabase;
        setDb(nextDb);
        const validIds = new Set(nextDb.menuItems.map((m) => m.id));
        writePersistedCart((prev) => ({
          ...prev,
          items: prev.items.filter((i) => validIds.has(i.menuItemId)),
        }));
        setToastBanner(
          "Demo database reset to fresh Sydney & Melbourne seed state."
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
    (topPlatesOnly ? 1 : 0) +
    (hiddenGemsOnly ? 1 : 0) +
    (hideOverhypedTraps ? 1 : 0) +
    (recipeFormatFilter !== "All" ? 1 : 0) +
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

  const isMelbourneHero = selectedCity === "Melbourne";

  return (
    <div
      className={`min-h-screen flex flex-col pb-16 sm:pb-0 ${
        workspaceMode === "b2b" ? "bg-slate-950" : ""
      }`}
    >
      <Navbar
        workspaceMode={workspaceMode}
        onChangeWorkspaceMode={setWorkspaceMode}
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        onOpenQuickRate={handleOpenQuickRate}
        onOpenCart={() => setIsSmartCartOpen(true)}
        cartCount={cartOptimization.totalItemsCount}
        cartBestTotalAud={cartOptimization.splitPartnerPlan.grandTotalAud}
        onResetDemo={handleResetDemo}
        isResetting={isResetting}
        totalDishesCount={db.menuItems.length}
        openAlertsCount={openAlertsCount}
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

      {workspaceMode === "b2b" ? (
        <B2BOwnerPortal
          db={db}
          selectedCity={selectedCity}
          onDatabaseUpdated={handleDatabaseUpdated}
          onPreviewInDinerView={handlePreviewInDinerView}
        />
      ) : (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Editorial Hero & City-Aware "Daal Makhni Paradox" Callout */}
        <section className="relative overflow-hidden rounded-3xl border border-stone-200 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950 p-6 text-white shadow-sm sm:p-8">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 border border-amber-400/30">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Dish Discovery · Smart Direct Cart · Cook vs Order ·{" "}
                  {selectedCity}
                </span>
              </div>

              <h1 className="font-editorial text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
                Stop ordering a {isMelbourneHero ? "3.4★" : "3.3★"} dish just
                because the restaurant sign has 4.6★.
              </h1>

              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-stone-300">
                Google & delivery apps average ambient lighting, cocktails, and
                40 menu items into one blunt venue score — then quietly pad menu
                prices by 14–18%. <strong className="text-white">BottomUp</strong>{" "}
                ranks every individual plate, optimizes{" "}
                <span className="text-emerald-300 font-semibold">
                  0% Commission Direct
                </span>{" "}
                baskets, and pairs every craving with{" "}
                <span className="text-amber-300 font-semibold">
                  Cook-at-Home Chef Videos
                </span>
                .
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleLoadDaalParadoxPreset}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-500 transition-colors cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 text-amber-200" />
                  <span>⚡ Load &ldquo;Daal Paradox&rdquo; 2-Venue Feast</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode("cook");
                    setActiveCravingSlug("daal-makhni");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs font-bold text-amber-200 border border-amber-400/30 hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>🎬 Cook Daal (~$3.20/serve) vs Order →</span>
                </button>
              </div>
            </div>

            {/* City-Aware Live Daal Makhni Paradox Explainer Card */}
            <div className="lg:col-span-5 rounded-2xl bg-white/10 backdrop-blur-sm p-4 border border-white/15 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  The Daal Makhni Paradox ·{" "}
                  {isMelbourneHero ? "Melbourne" : "Sydney"} Proof
                </span>
                <span className="text-[11px] text-stone-300 tabular-nums">
                  {isMelbourneHero
                    ? "2.1 km apart in Melbourne"
                    : "2.6 km apart in Sydney"}
                </span>
              </div>

              {isMelbourneHero ? (
                <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                  <div className="rounded-xl bg-rose-950/65 p-3 border border-rose-400/30">
                    <div className="text-[11px] text-rose-200 font-semibold">
                      Flinders Lane Pavilion
                    </div>
                    <div className="mt-0.5 text-[11px] text-stone-300">
                      Venue: <strong className="text-white">4.6★</strong>{" "}
                      (Butter Chicken 4.9★)
                    </div>
                    <div className="mt-2 text-sm font-extrabold text-rose-300">
                      Daal: 3.4★ (-1.2★)
                    </div>
                    <div className="mt-0.5 text-[10px] text-rose-200/90">
                      $27.50 · “Rushed Simmer”
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-950/65 p-3 border border-emerald-400/35">
                    <div className="text-[11px] text-emerald-200 font-semibold">
                      Brunswick St Charcoal
                    </div>
                    <div className="mt-0.5 text-[11px] text-stone-300">
                      Venue: <strong className="text-white">4.0★</strong>{" "}
                      (Fitzroy storefront)
                    </div>
                    <div className="mt-2 text-sm font-extrabold text-emerald-300">
                      Daal: 4.9★ (+0.9★)
                    </div>
                    <div className="mt-0.5 text-[10px] text-emerald-200/90">
                      $20.00 · “24hr Ironbark Smoke”
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                  <div className="rounded-xl bg-rose-950/65 p-3 border border-rose-400/30">
                    <div className="text-[11px] text-rose-200 font-semibold">
                      Crown St Spice Room
                    </div>
                    <div className="mt-0.5 text-[11px] text-stone-300">
                      Venue: <strong className="text-white">4.6★</strong>{" "}
                      (Butter Chicken 4.9★)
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
                      Venue: <strong className="text-white">3.9★</strong>{" "}
                      (Modest canteen)
                    </div>
                    <div className="mt-2 text-sm font-extrabold text-emerald-300">
                      Daal: 4.9★ (+1.0★)
                    </div>
                    <div className="mt-0.5 text-[10px] text-emerald-200/90">
                      $19.50 · “24hr Coal Smoke”
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={activateDaalParadoxSpotlight}
                className="w-full rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300 transition-colors cursor-pointer"
              >
                Inspect Every Daal Makhni Side-by-Side →
              </button>
            </div>
          </div>
        </section>

        {/* Search + Craving Chips + 3-Mode Explorer Toggle */}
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
                placeholder="Search dish ('Daal Makhni', 'Laksa', 'Parmi'), suburb ('Fitzroy', 'Surry Hills'), or recipe…"
                aria-label="Search dishes, cuisines, tags, recipes, or restaurants"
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

            {/* 3-Way View Mode Toggle: Rank by Dish vs Browse Restaurants vs Cook vs Order */}
            <div
              role="group"
              aria-label="Explorer view mode"
              className="flex flex-wrap shrink-0 rounded-xl border border-stone-200 bg-stone-100 p-1 gap-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("dishes")}
                aria-pressed={viewMode === "dishes"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "restaurants"
                    ? "bg-stone-900 text-white shadow-2xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Store className="h-3.5 w-3.5" />
                <span>🏪 Browse Restaurants</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("cook")}
                aria-pressed={viewMode === "cook"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "cook"
                    ? "bg-stone-900 text-white shadow-2xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Film className="h-3.5 w-3.5 text-orange-700" />
                <span>🎬 Cook vs Order ({db.recipeVideos.length})</span>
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

          {/* Mode-Specific Filter Bars */}
          {viewMode === "dishes" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTopPlatesOnly((v) => !v)}
                  aria-pressed={topPlatesOnly}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    topPlatesOnly
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-amber-50/80 text-amber-950 border-amber-300 hover:bg-amber-100"
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>⭐ 4.5★+ Top Plates</span>
                </button>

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

          {viewMode === "cook" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "All", label: "All Recipe Formats" },
                    { key: "Full Masterclass", label: "🔥 Full Masterclasses" },
                    { key: "60s Short", label: "⚡ 60s Shorts & Reels" },
                    { key: "Chef Secret", label: "🔬 Chef Secrets" },
                    { key: "Weeknight", label: "🕒 Easy Weeknight" },
                  ] as const
                ).map((tab) => {
                  const active = recipeFormatFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setRecipeFormatFilter(tab.key)}
                      aria-pressed={active}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? "bg-stone-900 text-white border-stone-900"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  setSubmitRecipeState({
                    nonce: Date.now(),
                    defaultSlug: activeCravingSlug ?? "daal-makhni",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-orange-800 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>+ Submit Recipe Video</span>
              </button>
            </div>
          )}
        </section>

        {/* Results Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-600 tabular-nums">
          {viewMode === "dishes" && (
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
          )}

          {viewMode === "restaurants" && (
            <div>
              Showing{" "}
              <strong className="text-stone-900">
                {restaurantEntries.length}
              </strong>{" "}
              {restaurantEntries.length === 1 ? "restaurant" : "restaurants"}{" "}
              in <strong className="text-stone-900">{selectedCity}</strong>
              {activeCravingSlug || searchQuery.trim()
                ? " — ranked by matching dish rating!"
                : " — click any venue to inspect What to Order vs What to Avoid"}
            </div>
          )}

          {viewMode === "cook" && (
            <div>
              Showing{" "}
              <strong className="text-stone-900">
                {filteredRecipes.length}
              </strong>{" "}
              YouTube, Shorts, Reel & TikTok culinary videos — comparing{" "}
              <strong className="text-emerald-800">
                Aussie Home Batch Cost ($AUD)
              </strong>{" "}
              against{" "}
              <strong className="text-stone-900">
                {selectedCity}&apos;s #1 Local Takeaway Plate
              </strong>
            </div>
          )}
        </div>

        {/* Main Discovery Grid */}
        {viewMode === "dishes" &&
          (filteredDishes.length > 0 ? (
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
                    venueTopDish={topDishByVenueMap.get(venue.id)}
                    partnerListings={db.partnerListings}
                    recipeSummary={recipeSummaryBySlug.get(
                      item.canonicalDishSlug
                    )}
                    activeWinBack={activeWinBackByDishId.get(item.id)}
                    cartQty={cartQtyMap.get(item.id) ?? 0}
                    onUpdateCartQty={handleUpdateCartQty}
                    onInspectDish={handleInspectDishFromGrid}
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
          ))}

        {viewMode === "restaurants" &&
          (restaurantEntries.length > 0 ? (
            <section
              aria-label="Restaurants directory"
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {restaurantEntries.map(({ venue, matchedDish }) => {
                const items = db.menuItems.filter(
                  (i) => i.restaurantId === venue.id
                );
                return (
                  <RestaurantCard
                    key={venue.id}
                    restaurant={venue}
                    menuItems={items}
                    highlightedDish={matchedDish}
                    onInspectVenue={handleInspectVenue}
                    onInspectDish={(d) => handleInspectDishFromGrid(d, "order")}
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
          ))}

        {viewMode === "cook" &&
          (filteredRecipes.length > 0 ? (
            <section
              aria-label="Cook vs Order recipe videos"
              className="grid gap-5 lg:grid-cols-2"
            >
              {filteredRecipes.map((rv) => (
                <RecipeVideoCard
                  key={rv.id}
                  recipe={rv}
                  bestLocalMatch={
                    bestLocalPlateBySlug.get(rv.canonicalDishSlug) ?? null
                  }
                  onUpvote={handleRecipeUpvoted}
                  onAddBestLocalToCart={(menuItemId) =>
                    handleAddQtyToCart(menuItemId, 1, false)
                  }
                  onInspectBestLocalDish={(item) =>
                    handleInspectDishFromGrid(item, "order")
                  }
                />
              ))}
            </section>
          ) : (
            <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center space-y-3">
              <p className="font-editorial text-xl font-bold text-stone-900">
                No recipe videos match your active filters
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 cursor-pointer"
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSubmitRecipeState({
                      nonce: Date.now(),
                      defaultSlug: activeCravingSlug ?? "daal-makhni",
                    })
                  }
                  className="rounded-xl bg-orange-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-800 cursor-pointer"
                >
                  + Submit Recipe Video
                </button>
              </div>
            </div>
          ))}
        </main>
      )}

      {/* Sticky Mobile Smart Cart Bar */}
      {workspaceMode === "diner" && cartOptimization.totalItemsCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 border-t border-stone-300 bg-stone-900 p-3 text-white shadow-xl sm:hidden">
          <button
            type="button"
            onClick={() => setIsSmartCartOpen(true)}
            className="flex w-full items-center justify-between rounded-xl bg-emerald-700 px-4 py-3 text-xs font-extrabold text-white tabular-nums cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              <span>
                Smart Cart ({cartOptimization.totalItemsCount}) · Best{" "}
                {formatAud(cartOptimization.splitPartnerPlan.grandTotalAud)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              Optimize
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>
      )}

      {/* Editorial / Executive Footer */}
      <footer
        className={`mt-12 border-t py-6 ${
          workspaceMode === "b2b"
            ? "border-slate-800 bg-slate-950 text-slate-400"
            : "border-stone-200 bg-white text-stone-500"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <p>
            <strong
              className={`font-editorial ${
                workspaceMode === "b2b" ? "text-white" : "text-stone-800"
              }`}
            >
              BottomUp
            </strong>{" "}
            — Dish Discovery, Smart Direct Ordering, Cook-at-Home & Restaurant
            Owner Suite · Sydney & Melbourne · AUD $
          </p>
          <p className="tabular-nums">
            {db.restaurants.length} Venues · {db.menuItems.length} Plates ·{" "}
            {db.recipeVideos.length} Recipe Videos ·{" "}
            {db.winBackCampaigns.filter((c) => c.status === "active").length}{" "}
            Win-Back Offers · {db.dishReviews.length} Reviews
          </p>
        </div>
      </footer>

      {/* Full Categorized Venue Menu Inspector Drawer */}
      <VenueMenuDrawer
        restaurant={inspectedVenue}
        menuItems={db.menuItems}
        partnerListings={db.partnerListings}
        winBackCampaigns={db.winBackCampaigns}
        cartQtyMap={cartQtyMap}
        onUpdateCartQty={handleUpdateCartQty}
        onClose={() => setInspectedVenueId(null)}
        onInspectDish={handleInspectDishFromVenueMenu}
      />

      {/* Dish Detail, 3-Tab Order / Cook vs Order / Reviews Drawer */}
      <DishDetailReviewDrawer
        item={inspectedDish}
        initialTab={inspectedDishState?.initialTab ?? "order"}
        openNonce={inspectedDishState?.openNonce ?? 0}
        selectedCity={selectedCity}
        allowDishPicker={allowDishPickerInDrawer}
        returnVenue={returnVenue}
        onBackToVenue={handleBackToVenueMenu}
        allMenuItems={db.menuItems}
        allRestaurants={db.restaurants}
        allReviews={db.dishReviews}
        allPartnerListings={db.partnerListings}
        allRecipeVideos={db.recipeVideos}
        allWinBackCampaigns={db.winBackCampaigns}
        fulfillmentMode={persistedCart.fulfillmentMode}
        onChangeFulfillmentMode={(mode) =>
          writePersistedCart((prev) => ({ ...prev, fulfillmentMode: mode }))
        }
        hasDeliveryPass={persistedCart.hasDeliveryPass}
        onToggleDeliveryPass={() =>
          writePersistedCart((prev) => ({
            ...prev,
            hasDeliveryPass: !prev.hasDeliveryPass,
          }))
        }
        cartQty={inspectedDish ? cartQtyMap.get(inspectedDish.id) ?? 0 : 0}
        onAddQtyToCart={handleAddQtyToCart}
        onSelectDish={(nextDish) =>
          setInspectedDishState((prev) => ({
            dishId: nextDish.id,
            initialTab: prev?.initialTab ?? "order",
            openNonce: prev?.openNonce ?? 1,
          }))
        }
        onInspectVenue={handleInspectVenue}
        onReviewSubmitted={handleReviewSubmitted}
        onRecipeUpvoted={handleRecipeUpvoted}
        onOpenSubmitRecipe={(slug) =>
          setSubmitRecipeState({ nonce: Date.now(), defaultSlug: slug })
        }
        onClose={() => {
          setInspectedDishState(null);
          setReturnVenueId(null);
        }}
      />

      {/* Smart Cart Dual-Strategy Optimizer Drawer */}
      <SmartCartDrawer
        isOpen={isSmartCartOpen}
        onClose={() => setIsSmartCartOpen(false)}
        selectedCity={selectedCity}
        cartItems={validCartItems}
        fulfillmentMode={persistedCart.fulfillmentMode}
        onChangeFulfillmentMode={(mode) =>
          writePersistedCart((prev) => ({ ...prev, fulfillmentMode: mode }))
        }
        hasDeliveryPass={persistedCart.hasDeliveryPass}
        onToggleDeliveryPass={() =>
          writePersistedCart((prev) => ({
            ...prev,
            hasDeliveryPass: !prev.hasDeliveryPass,
          }))
        }
        selectedStrategy={persistedCart.selectedStrategy}
        onSelectStrategy={(strategy) =>
          writePersistedCart((prev) => ({
            ...prev,
            selectedStrategy: strategy,
          }))
        }
        selectedSinglePlatform={persistedCart.selectedSinglePlatform}
        onSelectSinglePlatform={(platform) =>
          writePersistedCart((prev) => ({
            ...prev,
            selectedSinglePlatform: platform,
          }))
        }
        optimization={cartOptimization}
        allMenuItems={db.menuItems}
        allRestaurants={db.restaurants}
        onUpdateQty={handleUpdateCartQty}
        onClearCart={() =>
          writePersistedCart((prev) => ({ ...prev, items: [] }))
        }
        onLoadDaalParadoxPreset={handleLoadDaalParadoxPreset}
        onLoadMixedSplitPreset={handleLoadMixedSplitPreset}
        onProceedToHandoff={(legs, strategyTitle) => {
          setIsSmartCartOpen(false);
          setHandoffState({
            sessionId: Date.now(),
            legs,
            strategyTitle,
          });
        }}
      />

      {/* Keyed Multi-Partner Order Transfer & Direct Checkout Modal */}
      {handoffState && (
        <OrderHandoffModal
          key={handoffState.sessionId}
          legs={handoffState.legs}
          strategyTitle={handoffState.strategyTitle}
          onClose={() => setHandoffState(null)}
          onDirectOrderPlaced={handleDirectOrderPlaced}
          onClearOrderedItemsAndClose={handleClearOrderedItemsAndClose}
        />
      )}

      {/* Keyed Community Recipe Video Submission Modal */}
      {submitRecipeState && (
        <SubmitRecipeModal
          key={submitRecipeState.nonce}
          isOpen={true}
          defaultDishSlug={submitRecipeState.defaultSlug}
          onClose={() => setSubmitRecipeState(null)}
          onRecipeCreated={handleRecipeCreated}
        />
      )}
    </div>
  );
}
