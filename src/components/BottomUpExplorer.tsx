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
  CheckCircle2,
  Compass,
  Film,
  LayoutGrid,
  MapPin,
  Megaphone,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  User,
  Utensils,
  X,
} from "lucide-react";
import { AuthBottomSheet } from "@/components/AuthBottomSheet";
import { B2BOwnerPortal } from "@/components/B2BOwnerPortal";
import { DiscoveryCarousels } from "@/components/DiscoveryCarousels";
import { DishCard } from "@/components/DishCard";
import {
  DishDetailReviewDrawer,
  DishDrawerTab,
} from "@/components/DishDetailReviewDrawer";
import { LocationRadiusSheet } from "@/components/LocationRadiusSheet";
import { DinerNavTab, Navbar, OwnerNavTab } from "@/components/Navbar";
import { OrderHandoffModal } from "@/components/OrderHandoffModal";
import { QuickRateSheet } from "@/components/QuickRateSheet";
import { RecipeVideoCard } from "@/components/RecipeVideoCard";
import { RestaurantCard } from "@/components/RestaurantCard";
import { SmartCartDrawer } from "@/components/SmartCartDrawer";
import { SubmitRecipeModal } from "@/components/SubmitRecipeModal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { VenueMenuDrawer } from "@/components/VenueMenuDrawer";
import { optimizeSmartCart } from "@/lib/cart-optimizer";
import {
  computeParadoxMetrics,
  formatAud,
  haversineDistanceKm,
} from "@/lib/domain-math";
import {
  BottomUpDatabase,
  CartItem,
  CityFilter,
  CreateReviewResult,
  DietaryTag,
  DinerLocationState,
  DirectOrderRecord,
  FulfillmentMode,
  MenuItem,
  PartnerPlatform,
  PublicSessionUser,
  RecipeFormatBadge,
  RecipeVideo,
  Restaurant,
  VenuePlatformLeg,
  WinBackCampaign,
} from "@/types/domain";

interface BottomUpExplorerProps {
  initialData: BottomUpDatabase;
}

type SortOption =
  | "highest-dish"
  | "biggest-gem"
  | "lowest-price"
  | "most-reviewed"
  | "nearest";

type QuickFilterKey =
  | "all"
  | "gems"
  | "indian"
  | "malaysian"
  | "pub"
  | "mexican"
  | "vegetarian"
  | "direct";

const QUICK_FILTER_PILLS: { key: QuickFilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "gems", label: "✨ Local Gems" },
  { key: "indian", label: "🍛 Indian" },
  { key: "malaysian", label: "🍜 Malaysian & Hawker" },
  { key: "pub", label: "🍺 Aussie Pub" },
  { key: "mexican", label: "🌮 Mexican" },
  { key: "vegetarian", label: "🌱 Vegetarian" },
  { key: "direct", label: "💚 0% Direct" },
];

const LOCATION_STORAGE_KEY = "bottomup_diner_location_v2";
const LEGACY_CITY_STORAGE_KEY = "bottomup_selected_city_v1";
const CART_STORAGE_KEY = "bottomup_smart_cart_v1";
const STORAGE_EVENT_NAME = "bottomup-local-storage";

const DEFAULT_LOCATION_STATE: DinerLocationState = {
  mode: "all",
  city: "All",
  coords: null,
  radiusKm: 10,
};

const DEFAULT_LOCATION_JSON = JSON.stringify(DEFAULT_LOCATION_STATE);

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

function getLocationClientSnapshot(): string {
  try {
    const rawV2 = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (rawV2) return rawV2;

    const legacyCity = window.localStorage.getItem(LEGACY_CITY_STORAGE_KEY);
    if (legacyCity === "Sydney" || legacyCity === "Melbourne") {
      return JSON.stringify({
        mode: "city",
        city: legacyCity,
        coords: null,
        radiusKm: 10,
      } satisfies DinerLocationState);
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_LOCATION_JSON;
}

function getLocationServerSnapshot(): string {
  return DEFAULT_LOCATION_JSON;
}

function parseLocationState(rawJson: string): DinerLocationState {
  try {
    const parsed = JSON.parse(rawJson) as Partial<DinerLocationState>;
    const mode =
      parsed.mode === "nearby" || parsed.mode === "city" ? parsed.mode : "all";
    const city =
      parsed.city === "Sydney" || parsed.city === "Melbourne"
        ? parsed.city
        : "All";
    const radiusKm =
      typeof parsed.radiusKm === "number" &&
      Number.isFinite(parsed.radiusKm) &&
      parsed.radiusKm >= 0 &&
      parsed.radiusKm <= 100
        ? parsed.radiusKm
        : 10;

    if (
      mode === "nearby" &&
      parsed.coords &&
      typeof parsed.coords.lat === "number" &&
      Number.isFinite(parsed.coords.lat) &&
      typeof parsed.coords.lng === "number" &&
      Number.isFinite(parsed.coords.lng) &&
      typeof parsed.coords.label === "string"
    ) {
      return {
        mode: "nearby",
        city,
        coords: {
          lat: parsed.coords.lat,
          lng: parsed.coords.lng,
          label: parsed.coords.label,
          source: parsed.coords.source === "gps" ? "gps" : "preset",
        },
        radiusKm,
      };
    }

    if (mode === "city" && city !== "All") {
      return {
        mode: "city",
        city,
        coords: null,
        radiusKm,
      };
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_LOCATION_STATE;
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

const DIETARY_FILTER_PILLS: { tag: DietaryTag; label: string }[] = [
  { tag: "Vegetarian", label: "🌱 Vegetarian" },
  { tag: "Vegan", label: "🌿 Vegan" },
  { tag: "Gluten-Free", label: "🌾 Gluten-Free" },
  { tag: "Halal", label: "Halal" },
];

const INDIAN_CANONICAL_SLUGS = new Set([
  "daal-makhni",
  "butter-chicken",
  "garlic-cheese-naan",
  "paneer-tikka",
  "lamb-rogan-josh",
  "lamb-seekh",
  "samosa-chaat",
  "okra-fries",
  "lamb-biryani",
  "kingfish-puri",
  "mango-lassi",
]);

function matchesDishQuickFilter(
  filter: QuickFilterKey,
  item: MenuItem,
  venue: Restaurant,
  distanceKm: number | undefined,
  fulfillmentMode: FulfillmentMode
): boolean {
  const cuisineText = venue.cuisineTypes.join(" ");
  switch (filter) {
    case "all":
      return true;
    case "gems":
      return (
        computeParadoxMetrics(item.dishRating, venue.venueRating).badgeType ===
        "hidden-gem"
      );
    case "indian":
      return (
        /indian|punjabi|tandoori|dhaba|mughlai|subcontinental/i.test(
          cuisineText
        ) || INDIAN_CANONICAL_SLUGS.has(item.canonicalDishSlug)
      );
    case "malaysian":
      return (
        /malaysian|hawker|singaporean|nyonya|penang/i.test(cuisineText) ||
        item.canonicalDishSlug === "curry-laksa" ||
        item.canonicalDishSlug === "char-kway-teow"
      );
    case "pub":
      return (
        /pub|gastropub|bistro/i.test(cuisineText) ||
        item.canonicalDishSlug === "chicken-parmigiana" ||
        item.canonicalDishSlug === "shoestring-fries" ||
        item.canonicalDishSlug === "duck-fat-chips"
      );
    case "mexican":
      return (
        /mexican|taqueria|latin/i.test(cuisineText) ||
        item.canonicalDishSlug === "birria-tacos" ||
        item.canonicalDishSlug === "corn-esquites"
      );
    case "vegetarian":
      return (
        item.dietaryTags.includes("Vegetarian") ||
        item.dietaryTags.includes("Vegan")
      );
    case "direct": {
      if (!venue.directOrderAvailable) return false;
      if (fulfillmentMode === "Delivery" && distanceKm !== undefined) {
        return distanceKm <= (venue.directDeliveryRadiusKm ?? 10);
      }
      return true;
    }
  }
}

export function BottomUpExplorer({ initialData }: BottomUpExplorerProps) {
  const [db, setDb] = useState<BottomUpDatabase>(initialData);
  const [sessionUser, setSessionUser] = useState<PublicSessionUser | null>(
    initialData.sessionUser ?? null
  );
  const [locationManuallyOverridden, setLocationManuallyOverridden] =
    useState(false);
  const [isLocationSheetOpen, setIsLocationSheetOpen] = useState(false);

  const rawLocationJson = useSyncExternalStore(
    subscribeLocalStorage,
    getLocationClientSnapshot,
    getLocationServerSnapshot
  );

  const locationState = useMemo(
    () => parseLocationState(rawLocationJson),
    [rawLocationJson]
  );

  const writeLocationToStorage = useCallback((nextLoc: DinerLocationState) => {
    try {
      window.localStorage.setItem(
        LOCATION_STORAGE_KEY,
        JSON.stringify(nextLoc)
      );
      window.dispatchEvent(new Event(STORAGE_EVENT_NAME));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const handleManualLocationChange = useCallback(
    (nextLoc: DinerLocationState) => {
      setLocationManuallyOverridden(true);
      writeLocationToStorage(nextLoc);
    },
    [writeLocationToStorage]
  );

  const selectedCityForPresets: CityFilter =
    locationState.city === "Melbourne"
      ? "Melbourne"
      : locationState.city === "Sydney"
      ? "Sydney"
      : "All Australia";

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

  // Navigation & filter state
  const [dinerTab, setDinerTab] = useState<DinerNavTab>("dishes");
  const [ownerTab, setOwnerTab] = useState<OwnerNavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeQuickFilter, setActiveQuickFilter] =
    useState<QuickFilterKey>("all");
  const [sortBy, setSortBy] = useState<SortOption>("highest-dish");
  const [topPlatesOnly, setTopPlatesOnly] = useState(false);
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [hideOverhypedTraps, setHideOverhypedTraps] = useState(false);
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [recipeFormatFilter, setRecipeFormatFilter] = useState<
    "All" | RecipeFormatBadge | "Weeknight"
  >("All");

  // Sheets, modals & drawers
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [isAuthSheetOpen, setIsAuthSheetOpen] = useState(false);
  const [pendingDinerAuthState, setPendingDinerAuthState] = useState<{
    message: string;
    onResume: () => void;
  } | null>(null);
  const [quickRateTarget, setQuickRateTarget] = useState<{
    nonce: number;
    item: MenuItem;
    restaurant: Restaurant;
  } | null>(null);

  const [inspectedVenueId, setInspectedVenueId] = useState<string | null>(null);
  const [returnVenueId, setReturnVenueId] = useState<string | null>(null);
  const [inspectedDishState, setInspectedDishState] = useState<{
    dishId: string;
    initialTab: DishDrawerTab;
    openNonce: number;
  } | null>(null);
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

  const [isResetting, setIsResetting] = useState(false);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const isOwner = sessionUser?.role === "restaurant_owner";

  const showToast = useCallback((msg: string, durationMs = 4000) => {
    setToastBanner(msg);
    setTimeout(() => {
      setToastBanner((curr) => (curr === msg ? null : curr));
    }, durationMs);
  }, []);

  // `/` keyboard shortcut to focus search bar in Diner View
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || isOwner) return;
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
  }, [isOwner]);

  const refreshServerSnapshot = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const nextSnapshot = (await res.json()) as BottomUpDatabase;
      setDb(nextSnapshot);
      if (nextSnapshot.sessionUser !== undefined) {
        setSessionUser(nextSnapshot.sessionUser ?? null);
      }
    } catch {
      // Keep local client snapshot if offline
    }
  }, []);

  const closeAllDinerOverlays = useCallback(() => {
    setIsFilterSheetOpen(false);
    setIsLocationSheetOpen(false);
    setQuickRateTarget(null);
    setInspectedVenueId(null);
    setReturnVenueId(null);
    setInspectedDishState(null);
    setIsSmartCartOpen(false);
    setHandoffState(null);
    setSubmitRecipeState(null);
  }, []);

  const handleAuthSuccess = useCallback(
    async (user: PublicSessionUser) => {
      setSessionUser(user);
      setIsAuthSheetOpen(false);

      if (user.role === "restaurant_owner") {
        setPendingDinerAuthState(null);
        closeAllDinerOverlays();
        writePersistedCart((prev) => ({ ...prev, items: [] }));
        setOwnerTab("overview");
        await refreshServerSnapshot();
        showToast(`Signed in to ${user.displayName} Owner Portal.`);
        return;
      }

      if (
        !locationManuallyOverridden &&
        !quickRateTarget &&
        searchQuery.trim().length === 0 &&
        locationState.mode === "all"
      ) {
        writeLocationToStorage({
          mode: "city",
          city: user.homeCity,
          coords: null,
          radiusKm: locationState.radiusKm || 10,
        });
      }

      await refreshServerSnapshot();

      if (pendingDinerAuthState) {
        const resumeFn = pendingDinerAuthState.onResume;
        setPendingDinerAuthState(null);
        resumeFn();
      } else {
        showToast(`Signed in as ${user.displayName} (${user.handle}).`);
      }
    },
    [
      closeAllDinerOverlays,
      locationManuallyOverridden,
      locationState.mode,
      locationState.radiusKm,
      pendingDinerAuthState,
      quickRateTarget,
      refreshServerSnapshot,
      searchQuery,
      showToast,
      writeLocationToStorage,
      writePersistedCart,
    ]
  );

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors
    }
    setSessionUser(null);
    setPendingDinerAuthState(null);
    setIsAuthSheetOpen(false);
    await refreshServerSnapshot();
    showToast("Signed out. Returned to public Diner Explorer.");
  }, [refreshServerSnapshot, showToast]);

  const restaurantMap = useMemo(
    () => new Map(db.restaurants.map((r) => [r.id, r])),
    [db.restaurants]
  );

  const managedRestaurant = useMemo(
    () =>
      sessionUser?.managedRestaurantId
        ? restaurantMap.get(sessionUser.managedRestaurantId) ?? null
        : null,
    [restaurantMap, sessionUser]
  );

  // Haversine distance per venue whenever a GPS or suburb pin is active
  const distanceByVenueId = useMemo(() => {
    const map = new Map<string, number>();
    if (!locationState.coords) return map;
    const { lat, lng } = locationState.coords;
    for (const r of db.restaurants) {
      map.set(r.id, haversineDistanceKm(lat, lng, r.lat, r.lng));
    }
    return map;
  }, [db.restaurants, locationState.coords]);

  const isVenueInLocationScope = useCallback(
    (venue: Restaurant): boolean => {
      if (locationState.mode === "nearby" && locationState.coords) {
        const dist = distanceByVenueId.get(venue.id);
        if (locationState.radiusKm > 0) {
          return dist !== undefined && dist <= locationState.radiusKm;
        }
        return (
          locationState.city === "All" || venue.city === locationState.city
        );
      }
      if (locationState.mode === "city" && locationState.city !== "All") {
        return venue.city === locationState.city;
      }
      return true;
    },
    [locationState, distanceByVenueId]
  );

  const scopedDishesForCarousels = useMemo(
    () =>
      db.menuItems.filter((item) => {
        const venue = restaurantMap.get(item.restaurantId);
        return venue ? isVenueInLocationScope(venue) : false;
      }),
    [db.menuItems, restaurantMap, isVenueInLocationScope]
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
        (a) =>
          a.status !== "resolved" &&
          (!sessionUser?.managedRestaurantId ||
            a.restaurantId === sessionUser.managedRestaurantId)
      ).length,
    [db.diagnosticAlerts, sessionUser]
  );

  const bestLocalPlateBySlug = useMemo(() => {
    const map = new Map<string, { item: MenuItem; restaurant: Restaurant }>();
    for (const item of db.menuItems) {
      const venue = restaurantMap.get(item.restaurantId);
      if (!venue || !isVenueInLocationScope(venue)) continue;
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
  }, [db.menuItems, restaurantMap, isVenueInLocationScope]);

  const validCartItems = useMemo(() => {
    if (isOwner) return [];
    const validIds = new Set(db.menuItems.map((m) => m.id));
    return persistedCart.items.filter(
      (ci) => validIds.has(ci.menuItemId) && ci.quantity > 0
    );
  }, [isOwner, persistedCart.items, db.menuItems]);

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
        persistedCart.hasDeliveryPass,
        locationState.coords
      ),
    [
      validCartItems,
      db.restaurants,
      db.menuItems,
      db.partnerListings,
      persistedCart.fulfillmentMode,
      persistedCart.hasDeliveryPass,
      locationState.coords,
    ]
  );

  const handleUpdateCartQty = useCallback(
    (menuItemId: string, nextQty: number) => {
      if (isOwner) return;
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
    [isOwner, writePersistedCart]
  );

  const handleAddQtyToCart = useCallback(
    (menuItemId: string, deltaQty: number, openCartAfter = false) => {
      if (isOwner) return;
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
          showToast(`Added ${addedItem.name} to Smart Cart!`, 2800);
        }
      }
    },
    [isOwner, writePersistedCart, db.menuItems, showToast]
  );

  const handleLoadDaalParadoxPreset = useCallback(() => {
    const isMelb = selectedCityForPresets === "Melbourne";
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
  }, [selectedCityForPresets, writePersistedCart]);

  const handleLoadMixedSplitPreset = useCallback(() => {
    const isMelb = selectedCityForPresets === "Melbourne";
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
  }, [selectedCityForPresets, writePersistedCart]);

  const toggleDietary = (tag: DietaryTag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const clearAllFilters = () => {
    setSearchQuery("");
    setActiveQuickFilter("all");
    setTopPlatesOnly(false);
    setHiddenGemsOnly(false);
    setHideOverhypedTraps(false);
    setSelectedDietary([]);
    setRecipeFormatFilter("All");
    setSortBy("highest-dish");
  };

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matches = db.menuItems.filter((item) => {
      const venue = restaurantMap.get(item.restaurantId);
      if (!venue || !isVenueInLocationScope(venue)) return false;

      if (
        !matchesDishQuickFilter(
          activeQuickFilter,
          item,
          venue,
          distanceByVenueId.get(venue.id),
          persistedCart.fulfillmentMode
        )
      ) {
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

      if (sortBy === "nearest" && distanceByVenueId.size > 0) {
        const dA = distanceByVenueId.get(venueA.id) ?? 9999;
        const dB = distanceByVenueId.get(venueB.id) ?? 9999;
        if (dA !== dB) return dA - dB;
        return b.dishRating - a.dishRating;
      }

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
    isVenueInLocationScope,
    activeQuickFilter,
    distanceByVenueId,
    persistedCart.fulfillmentMode,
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
      if (!isVenueInLocationScope(venue)) continue;

      const venueDishes = db.menuItems.filter(
        (i) => i.restaurantId === venue.id
      );

      let matchedDish: MenuItem | undefined;

      if (activeQuickFilter !== "all") {
        const filterMatches = venueDishes
          .filter((item) =>
            matchesDishQuickFilter(
              activeQuickFilter,
              item,
              venue,
              distanceByVenueId.get(venue.id),
              persistedCart.fulfillmentMode
            )
          )
          .sort((a, b) => b.dishRating - a.dishRating);

        if (filterMatches.length === 0) continue;
        matchedDish = filterMatches[0];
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
        if (matchingDishesForQuery.length > 0) {
          matchedDish = matchingDishesForQuery[0];
        }
      }

      entries.push({ venue, matchedDish });
    }

    entries.sort((a, b) => {
      if (sortBy === "nearest" && distanceByVenueId.size > 0) {
        const dA = distanceByVenueId.get(a.venue.id) ?? 9999;
        const dB = distanceByVenueId.get(b.venue.id) ?? 9999;
        if (dA !== dB) return dA - dB;
      }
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
    isVenueInLocationScope,
    activeQuickFilter,
    distanceByVenueId,
    persistedCart.fulfillmentMode,
    searchQuery,
    sortBy,
  ]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return db.recipeVideos
      .filter((rv) => {
        if (
          activeQuickFilter !== "all" &&
          activeQuickFilter !== "gems" &&
          activeQuickFilter !== "direct"
        ) {
          const hasMatchingDish = db.menuItems.some((item) => {
            if (item.canonicalDishSlug !== rv.canonicalDishSlug) return false;
            const venue = restaurantMap.get(item.restaurantId);
            if (!venue) return false;
            return matchesDishQuickFilter(
              activeQuickFilter,
              item,
              venue,
              distanceByVenueId.get(venue.id),
              persistedCart.fulfillmentMode
            );
          });
          if (!hasMatchingDish) return false;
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
  }, [
    db.recipeVideos,
    db.menuItems,
    restaurantMap,
    activeQuickFilter,
    distanceByVenueId,
    persistedCart.fulfillmentMode,
    recipeFormatFilter,
    searchQuery,
  ]);

  const inspectedVenue: Restaurant | null = inspectedVenueId
    ? restaurantMap.get(inspectedVenueId) ?? null
    : null;

  const returnVenue: Restaurant | null = returnVenueId
    ? restaurantMap.get(returnVenueId) ?? null
    : null;

  const inspectedDish: MenuItem | null = inspectedDishState
    ? db.menuItems.find((i) => i.id === inspectedDishState.dishId) ?? null
    : null;

  const handleOpenQuickRate = useCallback(
    (item: MenuItem, restaurant: Restaurant) => {
      setQuickRateTarget((prev) => ({
        nonce: (prev?.nonce ?? 0) + 1,
        item,
        restaurant,
      }));
    },
    []
  );

  const handleInspectDishFromGrid = (
    item: MenuItem,
    initialTab: DishDrawerTab = "order"
  ) => {
    setReturnVenueId(null);
    setInspectedDishState((prev) => ({
      dishId: item.id,
      initialTab,
      openNonce: (prev?.openNonce ?? 0) + 1,
    }));
  };

  const handleInspectDishFromVenueMenu = (item: MenuItem) => {
    setReturnVenueId(inspectedVenueId);
    setInspectedVenueId(null);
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

  const handleReviewCreated = (result: CreateReviewResult, item: MenuItem) => {
    setDb((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((m) =>
        m.id === result.updatedMenuItem.id ? result.updatedMenuItem : m
      ),
      dishReviews: [result.review, ...prev.dishReviews],
      lastUpdatedAt: new Date().toISOString(),
    }));
    showToast(
      `Rated ${item.name}! Score updated ${result.previousDishRating.toFixed(
        1
      )}★ → ${result.newDishRating.toFixed(1)}★`,
      4500
    );
  };

  const handleRecipeUpvoted = (updatedRecipe: RecipeVideo) => {
    setDb((prev) => ({
      ...prev,
      recipeVideos: prev.recipeVideos.map((rv) =>
        rv.id === updatedRecipe.id ? updatedRecipe : rv
      ),
    }));
  };

  const handleRequestSubmitRecipe = (slug: string) => {
    if (!sessionUser || sessionUser.role !== "diner") {
      setPendingDinerAuthState({
        message:
          "Sign in with a Diner account to submit a community recipe video.",
        onResume: () => {
          setSubmitRecipeState({ nonce: Date.now(), defaultSlug: slug });
        },
      });
      setIsAuthSheetOpen(true);
      return;
    }
    setSubmitRecipeState({ nonce: Date.now(), defaultSlug: slug });
  };

  const handleRecipeCreated = (newRecipe: RecipeVideo) => {
    setDb((prev) => ({
      ...prev,
      recipeVideos: [newRecipe, ...prev.recipeVideos],
      lastUpdatedAt: new Date().toISOString(),
    }));
    showToast(`Published "${newRecipe.title}" (${newRecipe.videoPlatform})!`);
  };

  const handleDirectOrderPlaced = (order: DirectOrderRecord) => {
    setDb((prev) => ({
      ...prev,
      directOrders: [order, ...(prev.directOrders ?? [])],
      lastUpdatedAt: new Date().toISOString(),
    }));
    showToast(
      `Direct Order #${order.id} confirmed! Saved ${formatAud(
        order.savedVsAggregatorAud
      )} in app fees.`,
      5000
    );
  };

  const handleDatabaseUpdated = useCallback(
    (
      updater: (prev: BottomUpDatabase) => BottomUpDatabase,
      toastMessage?: string
    ) => {
      setDb((prev) => updater(prev));
      if (toastMessage) {
        showToast(toastMessage);
      }
    },
    [showToast]
  );

  const handleClearOrderedItemsAndClose = (orderedIds: string[]) => {
    const idSet = new Set(orderedIds);
    writePersistedCart((prev) => ({
      ...prev,
      items: prev.items.filter((i) => !idSet.has(i.menuItemId)),
    }));
    setHandoffState(null);
    showToast("Cleared completed order items from your Smart Cart.");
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
        showToast(
          "Demo database reset to fresh Sydney & Melbourne seed state."
        );
      }
    } finally {
      setIsResetting(false);
    }
  };

  const sheetBadgeFilterCount =
    (topPlatesOnly ? 1 : 0) +
    (hiddenGemsOnly ? 1 : 0) +
    (hideOverhypedTraps ? 1 : 0) +
    (sortBy !== "highest-dish" ? 1 : 0) +
    (recipeFormatFilter !== "All" ? 1 : 0) +
    selectedDietary.length;

  const showHomeCarousels =
    dinerTab === "dishes" &&
    searchQuery.trim() === "" &&
    activeQuickFilter === "all" &&
    sheetBadgeFilterCount === 0;

  const cartCount = cartOptimization.totalItemsCount;
  const cartBestTotalAud = cartOptimization.splitPartnerPlan.grandTotalAud;

  const locationContextSuffix = useMemo(() => {
    if (locationState.mode === "nearby" && locationState.coords) {
      const radLabel =
        locationState.radiusKm > 0
          ? `within ${locationState.radiusKm} km of ${locationState.coords.label}`
          : `near ${locationState.coords.label}`;
      return ` ${radLabel}`;
    }
    if (locationState.mode === "city" && locationState.city !== "All") {
      return ` in ${locationState.city}`;
    }
    return " across Sydney & Melbourne";
  }, [locationState]);

  return (
    <div
      className={`min-h-screen flex flex-col overflow-x-hidden ${
        isOwner ? "bg-slate-950" : "bg-white"
      }`}
    >
      {/* Slim h-14 Native-App Top Header */}
      <Navbar
        sessionUser={sessionUser}
        managedRestaurant={managedRestaurant}
        locationState={locationState}
        onOpenLocationSheet={() => setIsLocationSheetOpen(true)}
        dinerTab={dinerTab}
        onSelectDinerTab={setDinerTab}
        ownerTab={ownerTab}
        onSelectOwnerTab={setOwnerTab}
        cartCount={cartCount}
        openAlertsCount={openAlertsCount}
        onOpenCart={() => setIsSmartCartOpen(true)}
        onOpenAuthSheet={() => {
          setPendingDinerAuthState(null);
          setIsAuthSheetOpen(true);
        }}
        onLogout={() => void handleLogout()}
      />

      {/* Compact Toast Feedback */}
      {toastBanner && (
        <div
          role="status"
          className="bg-emerald-800 text-emerald-50 px-4 py-2 text-center text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
          <span className="truncate">{toastBanner}</span>
        </div>
      )}

      {/* =====================================================================
          SCOPED RESTAURANT OWNER PORTAL vs PUBLIC / DINER APP
         ===================================================================== */}
      {isOwner && sessionUser ? (
        <B2BOwnerPortal
          db={db}
          sessionUser={sessionUser}
          activeTab={ownerTab}
          onSelectTab={setOwnerTab}
          onDatabaseUpdated={handleDatabaseUpdated}
        />
      ) : (
        <>
          {/* Compact Sticky Search Omnibox + 8-Pill Quick Cuisine & Gem Filter Strip */}
          <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
            <div className="mx-auto max-w-7xl px-3.5 pt-2.5 pb-2 sm:px-6 lg:px-8 space-y-2">
              {/* Row 1: Search Omnibox + Compact Filters Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search dish, craving, or restaurant…"
                    aria-label="Search dish, craving, or restaurant"
                    className="w-full min-h-10 rounded-full border border-slate-200/90 bg-white py-2 pl-9 pr-9 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-slate-400 focus:outline-2 focus:outline-orange-700"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {dinerTab === "cook" && (
                  <button
                    type="button"
                    onClick={() => handleRequestSubmitRecipe("daal-makhni")}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-orange-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-orange-800 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Submit Recipe</span>
                    <span className="sm:hidden">Submit</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsFilterSheetOpen(true)}
                  aria-label="Open filters and sort"
                  className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    sheetBadgeFilterCount > 0
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Filters</span>
                  {sheetBadgeFilterCount > 0 && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-extrabold text-slate-950 tabular-nums">
                      {sheetBadgeFilterCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Row 2: Exact 8 Quick Cuisine & Gem Filter Pills */}
              <div
                role="group"
                aria-label="Quick cuisine and gem filters"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              >
                {QUICK_FILTER_PILLS.map((chip) => {
                  const active = activeQuickFilter === chip.key;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setActiveQuickFilter((prev) =>
                          chip.key === "all"
                            ? "all"
                            : prev === chip.key
                            ? "all"
                            : chip.key
                        )
                      }
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "bg-white text-slate-700 border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Immediate Above-the-Fold Main Discovery Feed */}
          <main
            className={`mx-auto w-full max-w-7xl flex-1 px-3.5 pt-4 sm:px-6 lg:px-8 space-y-5 bg-white ${
              cartCount > 0 ? "pb-36 md:pb-12" : "pb-24 md:pb-12"
            }`}
          >
            {/* 4 Auto-Hiding Horizontal Snap-Scroll Home Carousels (0ms collapse on search/filter!) */}
            {showHomeCarousels && (
              <DiscoveryCarousels
                scopedDishes={scopedDishesForCarousels}
                restaurantMap={restaurantMap}
                partnerListings={db.partnerListings}
                activeWinBackByDishId={activeWinBackByDishId}
                cartQtyMap={cartQtyMap}
                distanceByVenueId={distanceByVenueId}
                fulfillmentMode={persistedCart.fulfillmentMode}
                onUpdateCartQty={handleUpdateCartQty}
                onInspectDish={handleInspectDishFromGrid}
                onInspectVenue={handleInspectVenue}
                onOpenQuickRate={handleOpenQuickRate}
                onCompareCanonicalDish={(canonicalName) => {
                  setSearchQuery(canonicalName);
                }}
              />
            )}

            {/* Subtle 1-Line Count, Active Location Pill & Reset Filter Hint */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs text-slate-500 tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                {showHomeCarousels && (
                  <h2 className="font-editorial text-lg font-bold text-slate-900 mr-1">
                    All Dishes
                  </h2>
                )}
                <span>
                  {dinerTab === "dishes" && (
                    <>
                      <strong className="text-slate-900">
                        {filteredDishes.length}
                      </strong>{" "}
                      {filteredDishes.length === 1 ? "dish" : "dishes"}
                      {locationContextSuffix}
                    </>
                  )}
                  {dinerTab === "restaurants" && (
                    <>
                      <strong className="text-slate-900">
                        {restaurantEntries.length}
                      </strong>{" "}
                      {restaurantEntries.length === 1 ? "venue" : "venues"}
                      {locationContextSuffix}
                    </>
                  )}
                  {dinerTab === "cook" && (
                    <>
                      <strong className="text-slate-900">
                        {filteredRecipes.length}
                      </strong>{" "}
                      cook-at-home chef &amp; creator videos
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {locationState.mode === "nearby" && locationState.coords && (
                  <button
                    type="button"
                    onClick={() => setIsLocationSheetOpen(true)}
                    className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-orange-700 cursor-pointer"
                  >
                    <MapPin className="h-3 w-3 text-orange-600" />
                    <span>Adjust radius</span>
                  </button>
                )}

                {(sheetBadgeFilterCount > 0 ||
                  activeQuickFilter !== "all" ||
                  searchQuery.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="font-bold text-orange-700 hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {/* Dishes Grid */}
            {dinerTab === "dishes" &&
              (filteredDishes.length > 0 ? (
                <section
                  aria-label="Ranked dishes"
                  className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {filteredDishes.map((item) => {
                    const venue = restaurantMap.get(item.restaurantId);
                    if (!venue) return null;
                    return (
                      <DishCard
                        key={item.id}
                        item={item}
                        restaurant={venue}
                        partnerListings={db.partnerListings}
                        activeWinBack={activeWinBackByDishId.get(item.id)}
                        cartQty={cartQtyMap.get(item.id) ?? 0}
                        distanceKm={distanceByVenueId.get(venue.id)}
                        onUpdateCartQty={handleUpdateCartQty}
                        onInspectDish={handleInspectDishFromGrid}
                        onInspectVenue={handleInspectVenue}
                        onOpenQuickRate={handleOpenQuickRate}
                      />
                    );
                  })}
                </section>
              ) : (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center space-y-3 shadow-xs">
                  <p className="font-editorial text-lg font-bold text-slate-900">
                    {locationState.mode === "nearby" && locationState.coords
                      ? scopedDishesForCarousels.length === 0 &&
                        locationState.radiusKm > 0
                        ? `No dishes within ${locationState.radiusKm} km of ${locationState.coords.label}`
                        : `No dishes match your search or active filters ${
                            locationState.radiusKm > 0
                              ? `within ${locationState.radiusKm} km of ${locationState.coords.label}`
                              : `near ${locationState.coords.label}`
                          }`
                      : "No dishes match your active filters"}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {activeQuickFilter === "direct" &&
                      persistedCart.fulfillmentMode === "Delivery" &&
                      scopedDishesForCarousels.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            writePersistedCart((prev) => ({
                              ...prev,
                              fulfillmentMode: "Pickup",
                            }))
                          }
                          className="inline-flex min-h-10 items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          Switch to Pickup Mode
                        </button>
                      )}
                    {scopedDishesForCarousels.length > 0 &&
                      (searchQuery.trim().length > 0 ||
                        activeQuickFilter !== "all" ||
                        sheetBadgeFilterCount > 0) && (
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      )}
                    {locationState.mode === "nearby" &&
                      locationState.coords &&
                      scopedDishesForCarousels.length === 0 &&
                      locationState.radiusKm > 0 &&
                      locationState.radiusKm < 25 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleManualLocationChange({
                              ...locationState,
                              radiusKm: 25,
                            })
                          }
                          className="inline-flex min-h-10 items-center rounded-xl bg-orange-700 px-4 py-2 text-xs font-bold text-white hover:bg-orange-800 cursor-pointer"
                        >
                          Widen Radius to 25 km
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => {
                        clearAllFilters();
                        handleManualLocationChange(DEFAULT_LOCATION_STATE);
                      }}
                      className="inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Reset Filters &amp; Location
                    </button>
                  </div>
                </div>
              ))}

            {/* Venues Grid */}
            {dinerTab === "restaurants" &&
              (restaurantEntries.length > 0 ? (
                <section
                  aria-label="Restaurants directory"
                  className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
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
                        distanceKm={distanceByVenueId.get(venue.id)}
                        onInspectVenue={handleInspectVenue}
                        onInspectDish={(d) =>
                          handleInspectDishFromGrid(d, "order")
                        }
                      />
                    );
                  })}
                </section>
              ) : (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center space-y-3 shadow-xs">
                  <p className="font-editorial text-lg font-bold text-slate-900">
                    {locationState.mode === "nearby" && locationState.coords
                      ? scopedDishesForCarousels.length === 0 &&
                        locationState.radiusKm > 0
                        ? `No venues within ${locationState.radiusKm} km of ${locationState.coords.label}`
                        : `No venues match your search or active filters ${
                            locationState.radiusKm > 0
                              ? `within ${locationState.radiusKm} km of ${locationState.coords.label}`
                              : `near ${locationState.coords.label}`
                          }`
                      : "No venues match your search or active filters"}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {activeQuickFilter === "direct" &&
                      persistedCart.fulfillmentMode === "Delivery" &&
                      scopedDishesForCarousels.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            writePersistedCart((prev) => ({
                              ...prev,
                              fulfillmentMode: "Pickup",
                            }))
                          }
                          className="inline-flex min-h-10 items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          Switch to Pickup Mode
                        </button>
                      )}
                    {scopedDishesForCarousels.length > 0 &&
                      (searchQuery.trim().length > 0 ||
                        activeQuickFilter !== "all") && (
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      )}
                    {locationState.mode === "nearby" &&
                      locationState.coords &&
                      scopedDishesForCarousels.length === 0 &&
                      locationState.radiusKm > 0 &&
                      locationState.radiusKm < 25 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleManualLocationChange({
                              ...locationState,
                              radiusKm: 25,
                            })
                          }
                          className="inline-flex min-h-10 items-center rounded-xl bg-orange-700 px-4 py-2 text-xs font-bold text-white hover:bg-orange-800 cursor-pointer"
                        >
                          Widen Radius to 25 km
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => {
                        clearAllFilters();
                        handleManualLocationChange(DEFAULT_LOCATION_STATE);
                      }}
                      className="inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Reset Search &amp; Location
                    </button>
                  </div>
                </div>
              ))}

            {/* Recipes Grid */}
            {dinerTab === "cook" &&
              (filteredRecipes.length > 0 ? (
                <section
                  aria-label="Cook vs Order recipe videos"
                  className="grid gap-4 lg:grid-cols-2"
                >
                  {filteredRecipes.map((rv) => (
                    <RecipeVideoCard
                      key={rv.id}
                      recipe={rv}
                      sessionUser={sessionUser}
                      onRequireDinerAuth={(resumeUpvote) => {
                        setPendingDinerAuthState({
                          message:
                            "Sign in with a Diner account to mark this recipe as cooked & helpful.",
                          onResume: resumeUpvote,
                        });
                        setIsAuthSheetOpen(true);
                      }}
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
                <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center space-y-3 shadow-xs">
                  <p className="font-editorial text-lg font-bold text-slate-900">
                    No recipe videos match your filters
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="min-h-10 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestSubmitRecipe("daal-makhni")}
                      className="min-h-10 rounded-xl bg-orange-700 px-4 py-2 text-xs font-bold text-white hover:bg-orange-800 cursor-pointer"
                    >
                      + Submit Recipe
                    </button>
                  </div>
                </div>
              ))}
          </main>

          {/* Floating Smart Cart Pill right above Mobile Bottom Tab Bar */}
          {cartCount > 0 && (
            <div className="fixed inset-x-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 md:hidden">
              <button
                type="button"
                onClick={() => setIsSmartCartOpen(true)}
                className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-emerald-800 px-4 py-3 text-xs font-extrabold text-white shadow-xl ring-1 ring-emerald-600/40 tabular-nums cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-amber-300" />
                  <span>
                    View Smart Cart · {cartCount}{" "}
                    {cartCount === 1 ? "item" : "items"}
                  </span>
                </span>
                <span>{formatAud(cartBestTotalAud)} →</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          FIXED MOBILE BOTTOM TAB BAR (`md:hidden`, Safe-Area Inset Aware)
         ===================================================================== */}
      <nav
        aria-label="Mobile primary navigation"
        className={`fixed bottom-0 inset-x-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden ${
          isOwner
            ? "border-slate-800 bg-slate-950/95 text-slate-300"
            : "border-slate-200/80 bg-white/95 text-slate-600"
        }`}
      >
        {isOwner ? (
          <div className="grid h-14 grid-cols-4">
            {(
              [
                {
                  id: "overview",
                  label: "Overview",
                  icon: LayoutGrid,
                  badge: openAlertsCount,
                },
                { id: "rivals", label: "5km Rivals", icon: Compass, badge: 0 },
                { id: "direct", label: "Direct", icon: Store, badge: 0 },
                { id: "winback", label: "Win-Back", icon: Megaphone, badge: 0 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = ownerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOwnerTab(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    active ? "text-emerald-400" : "text-slate-400"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span className="absolute top-1.5 right-5 rounded-full bg-rose-600 px-1.5 text-[9px] font-extrabold text-white tabular-nums">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid h-14 grid-cols-4">
            <button
              type="button"
              onClick={() => setDinerTab("dishes")}
              aria-current={dinerTab === "dishes" ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                dinerTab === "dishes" ? "text-orange-700" : "text-slate-500"
              }`}
            >
              <Utensils className="h-4 w-4" />
              <span>Dishes</span>
            </button>

            <button
              type="button"
              onClick={() => setDinerTab("restaurants")}
              aria-current={dinerTab === "restaurants" ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                dinerTab === "restaurants"
                  ? "text-orange-700"
                  : "text-slate-500"
              }`}
            >
              <Store className="h-4 w-4" />
              <span>Venues</span>
            </button>

            <button
              type="button"
              onClick={() => setDinerTab("cook")}
              aria-current={dinerTab === "cook" ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                dinerTab === "cook" ? "text-orange-700" : "text-slate-500"
              }`}
            >
              <Film className="h-4 w-4" />
              <span>Recipes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingDinerAuthState(null);
                setIsAuthSheetOpen(true);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                sessionUser ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              <User className="h-4 w-4" />
              <span className="truncate max-w-[72px]">
                {sessionUser ? sessionUser.handle : "Account"}
              </span>
            </button>
          </div>
        )}
      </nav>

      {/* =====================================================================
          LOCATION & CONFIGURABLE RADIUS BOTTOM SHEET
         ===================================================================== */}
      {!isOwner && (
        <LocationRadiusSheet
          isOpen={isLocationSheetOpen}
          onClose={() => setIsLocationSheetOpen(false)}
          locationState={locationState}
          restaurants={db.restaurants}
          onChangeLocation={handleManualLocationChange}
        />
      )}

      {/* =====================================================================
          FILTER & SORT BOTTOM SHEET
         ===================================================================== */}
      <BottomSheet
        isOpen={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        title="Filters & Sort"
        subtitle="Refine dishes, dietary tags, and ranking order"
      >
        <div className="space-y-4">
          {/* Paradox & Quality Toggles */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Dish Signals
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setHiddenGemsOnly((v) => !v)}
                aria-pressed={hiddenGemsOnly}
                className={`min-h-10 rounded-full px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                  hiddenGemsOnly
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-slate-200/90 bg-white text-slate-800"
                }`}
              >
                ✨ Gems Only (+0.5★ vs Venue)
              </button>

              <button
                type="button"
                onClick={() => setHideOverhypedTraps((v) => !v)}
                aria-pressed={hideOverhypedTraps}
                className={`min-h-10 rounded-full px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                  hideOverhypedTraps
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200/90 bg-white text-slate-800"
                }`}
              >
                🛡️ Hide Traps
              </button>

              <button
                type="button"
                onClick={() => setTopPlatesOnly((v) => !v)}
                aria-pressed={topPlatesOnly}
                className={`min-h-10 rounded-full px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                  topPlatesOnly
                    ? "border-amber-600 bg-amber-600 text-white"
                    : "border-slate-200/90 bg-white text-slate-800"
                }`}
              >
                ⭐ 4.5★+ Only
              </button>
            </div>
          </div>

          {/* Dietary Tags */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Dietary Preferences
            </span>
            <div className="flex flex-wrap gap-2">
              {DIETARY_FILTER_PILLS.map((pill) => {
                const active = selectedDietary.includes(pill.tag);
                return (
                  <button
                    key={pill.tag}
                    type="button"
                    onClick={() => toggleDietary(pill.tag)}
                    aria-pressed={active}
                    className={`min-h-10 rounded-full px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200/90 bg-white text-slate-700"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort Order */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Sort Dishes By
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "highest-dish", label: "Highest Dish ★" },
                  { id: "biggest-gem", label: "Biggest Gem (+Δ)" },
                  { id: "lowest-price", label: "Lowest Price ($)" },
                  { id: "most-reviewed", label: "Most Reviewed" },
                  ...(locationState.coords
                    ? ([{ id: "nearest", label: "📍 Nearest (km)" }] as const)
                    : []),
                ] as const
              ).map((opt) => {
                const active = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "border-orange-700 bg-orange-50 text-orange-950"
                        : "border-slate-200/90 bg-white text-slate-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recipe Format Filter (when browsing Recipes) */}
          {dinerTab === "cook" && (
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Recipe Video Format
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: "All", label: "All Formats" },
                    { key: "Full Masterclass", label: "Full Masterclass" },
                    { key: "60s Short", label: "60s Short" },
                    { key: "Chef Secret", label: "Chef Secret" },
                    { key: "Weeknight", label: "Easy Weeknight" },
                  ] as const
                ).map((fmt) => {
                  const active = recipeFormatFilter === fmt.key;
                  return (
                    <button
                      key={fmt.key}
                      type="button"
                      onClick={() => setRecipeFormatFilter(fmt.key)}
                      className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200/90 bg-white text-slate-700"
                      }`}
                    >
                      {fmt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2 border-t border-slate-200/80">
            <button
              type="button"
              onClick={clearAllFilters}
              className="min-h-11 flex-1 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={() => setIsFilterSheetOpen(false)}
              className="min-h-11 flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-orange-700 cursor-pointer"
            >
              Show Results
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* =====================================================================
          ROLE-BASED AUTH & ACCOUNT SHEET
         ===================================================================== */}
      <AuthBottomSheet
        isOpen={isAuthSheetOpen}
        onClose={() => {
          setIsAuthSheetOpen(false);
          setPendingDinerAuthState(null);
        }}
        sessionUser={sessionUser}
        managedRestaurant={managedRestaurant}
        pendingActionMessage={pendingDinerAuthState?.message ?? null}
        dinerOnlyPrompt={Boolean(pendingDinerAuthState)}
        onAuthSuccess={handleAuthSuccess}
        onLogoutSuccess={handleLogout}
        onResetDemo={handleResetDemo}
        isResetting={isResetting}
      />

      {/* =====================================================================
          DINER-ONLY OVERLAYS (Strictly Unmounted When Restaurant Owner!)
         ===================================================================== */}
      {!isOwner && (
        <>
          {quickRateTarget && (
            <QuickRateSheet
              key={`${quickRateTarget.item.id}-${quickRateTarget.nonce}`}
              target={{
                item: quickRateTarget.item,
                restaurant: quickRateTarget.restaurant,
              }}
              sessionUser={sessionUser}
              onClose={() => setQuickRateTarget(null)}
              onAuthenticatedDiner={async (user) => {
                await handleAuthSuccess(user);
              }}
              onReviewCreated={handleReviewCreated}
            />
          )}

          <VenueMenuDrawer
            restaurant={inspectedVenue}
            menuItems={db.menuItems}
            partnerListings={db.partnerListings}
            winBackCampaigns={db.winBackCampaigns}
            cartQtyMap={cartQtyMap}
            distanceKm={
              inspectedVenue
                ? distanceByVenueId.get(inspectedVenue.id)
                : undefined
            }
            onUpdateCartQty={handleUpdateCartQty}
            onClose={() => setInspectedVenueId(null)}
            onInspectDish={handleInspectDishFromVenueMenu}
            onOpenQuickRate={handleOpenQuickRate}
          />

          <DishDetailReviewDrawer
            item={inspectedDish}
            sessionUser={sessionUser}
            onRequireDinerAuth={(resumeUpvote) => {
              setPendingDinerAuthState({
                message:
                  "Sign in with a Diner account to mark this recipe as cooked & helpful.",
                onResume: resumeUpvote,
              });
              setIsAuthSheetOpen(true);
            }}
            initialTab={inspectedDishState?.initialTab ?? "order"}
            openNonce={inspectedDishState?.openNonce ?? 0}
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
            dinerCoords={locationState.coords}
            dinerDistanceKm={
              inspectedDish
                ? distanceByVenueId.get(inspectedDish.restaurantId)
                : undefined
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
            onOpenQuickRate={handleOpenQuickRate}
            onRecipeUpvoted={handleRecipeUpvoted}
            onOpenSubmitRecipe={handleRequestSubmitRecipe}
            onClose={() => {
              setInspectedDishState(null);
              setReturnVenueId(null);
            }}
          />

          <SmartCartDrawer
            isOpen={isSmartCartOpen}
            onClose={() => setIsSmartCartOpen(false)}
            selectedCity={selectedCityForPresets}
            distanceByVenueId={distanceByVenueId}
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

          {handoffState && (
            <OrderHandoffModal
              key={handoffState.sessionId}
              legs={handoffState.legs}
              strategyTitle={handoffState.strategyTitle}
              sessionUser={sessionUser}
              dinerCoords={locationState.coords}
              onRequireDinerAuth={(resumeOrder) => {
                setPendingDinerAuthState({
                  message:
                    "Sign in with a Diner account to place your 0% commission Direct Order.",
                  onResume: resumeOrder,
                });
                setIsAuthSheetOpen(true);
              }}
              onClose={() => setHandoffState(null)}
              onDirectOrderPlaced={handleDirectOrderPlaced}
              onClearOrderedItemsAndClose={handleClearOrderedItemsAndClose}
            />
          )}

          {submitRecipeState && (
            <SubmitRecipeModal
              key={submitRecipeState.nonce}
              isOpen={true}
              defaultDishSlug={submitRecipeState.defaultSlug}
              sessionUser={sessionUser}
              onClose={() => setSubmitRecipeState(null)}
              onRecipeCreated={handleRecipeCreated}
            />
          )}
        </>
      )}
    </div>
  );
}
