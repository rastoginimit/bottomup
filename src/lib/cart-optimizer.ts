import { haversineDistanceKm, roundToCents } from "@/lib/domain-math";
import type {
  CartItem,
  CartLegLineItem,
  DishPartnerComparisonOption,
  FulfillmentMode,
  MenuItem,
  PartnerListing,
  PartnerPlatform,
  Restaurant,
  SinglePartnerOption,
  SmartCartOptimizationResult,
  VenuePlatformLeg,
} from "@/types/domain";

export const ALL_PLATFORMS: PartnerPlatform[] = [
  "BottomUp Direct",
  "UberEats",
  "DoorDash",
  "Menulog",
];

export type DinerLocationInput =
  | { lat: number; lng: number }
  | number
  | null
  | undefined;

export function resolveVenueDistanceKm(
  restaurant: Restaurant,
  dinerLocation?: DinerLocationInput
): number | null {
  if (typeof dinerLocation === "number" && Number.isFinite(dinerLocation)) {
    return dinerLocation;
  }
  if (
    dinerLocation &&
    typeof dinerLocation === "object" &&
    Number.isFinite(dinerLocation.lat) &&
    Number.isFinite(dinerLocation.lng)
  ) {
    return haversineDistanceKm(
      dinerLocation.lat,
      dinerLocation.lng,
      restaurant.lat,
      restaurant.lng
    );
  }
  return null;
}

/**
 * Side-by-side landed AUD cost comparison for `quantity` units of a single dish
 * across Restaurant Direct (0% Commission), UberEats, DoorDash, and Menulog.
 */
export function compareDishAcrossPartners(
  item: MenuItem,
  restaurant: Restaurant,
  allPartnerListings: PartnerListing[],
  quantity: number,
  fulfillmentMode: FulfillmentMode,
  hasDeliveryPass = false,
  dinerLocation?: DinerLocationInput
): DishPartnerComparisonOption[] {
  const safeQty = Math.max(1, Math.min(10, Math.floor(quantity)));
  const distanceKm = resolveVenueDistanceKm(restaurant, dinerLocation);
  const maxDirectRadiusKm = restaurant.directDeliveryRadiusKm ?? 10;
  const itemListings = allPartnerListings.filter(
    (l) => l.menuItemId === item.id
  );
  const listingByPlatform = new Map(
    itemListings.map((l) => [l.platform, l])
  );

  const rawOptions = ALL_PLATFORMS.map((platform) => {
    const listing = listingByPlatform.get(platform);
    const isDirect = platform === "BottomUp Direct";

    if (isDirect && (!restaurant.directOrderAvailable || !listing)) {
      return {
        platform,
        available: false,
        unavailableReason: "Direct Ordering Not Enabled by Venue",
        quantity: safeQty,
        baseUnitPriceAud: item.basePriceAud,
        unitListedPriceAud: item.basePriceAud,
        markupPctVsBase: 0,
        subtotalAud: roundToCents(item.basePriceAud * safeQty),
        serviceFeePct: 0,
        serviceFeeAud: 0,
        deliveryFeeAud: 0,
        smallOrderFeeAud: 0,
        minBasketAud: restaurant.minimumDirectOrderAud,
        totalLandedAud: 0,
        savingsVsHighestAud: 0,
        estimatedEtaMinutes: restaurant.prepTimeMinutes,
        deepLinkUrl: "",
        promoNote: "Direct Ordering Not Enabled by Venue",
        isCheapest: false,
        isFastest: false,
        isZeroCommission: true,
      } satisfies DishPartnerComparisonOption;
    }

    if (
      isDirect &&
      fulfillmentMode === "Delivery" &&
      distanceKm !== null &&
      distanceKm > maxDirectRadiusKm
    ) {
      const outOfZoneReason = `Outside ${maxDirectRadiusKm}km venue delivery zone (${distanceKm.toFixed(
        1
      )}km away) — Switch to Pickup or Partner App`;
      return {
        platform,
        available: false,
        unavailableReason: outOfZoneReason,
        quantity: safeQty,
        baseUnitPriceAud: item.basePriceAud,
        unitListedPriceAud: item.basePriceAud,
        markupPctVsBase: 0,
        subtotalAud: roundToCents(item.basePriceAud * safeQty),
        serviceFeePct: 0,
        serviceFeeAud: 0,
        deliveryFeeAud: 0,
        smallOrderFeeAud: 0,
        minBasketAud: restaurant.minimumDirectOrderAud,
        totalLandedAud: 0,
        savingsVsHighestAud: 0,
        estimatedEtaMinutes: restaurant.prepTimeMinutes,
        deepLinkUrl: "",
        promoNote: outOfZoneReason,
        isCheapest: false,
        isFastest: false,
        isZeroCommission: true,
      } satisfies DishPartnerComparisonOption;
    }

    if (!listing) {
      return {
        platform,
        available: false,
        unavailableReason: `Not listed on ${platform}`,
        quantity: safeQty,
        baseUnitPriceAud: item.basePriceAud,
        unitListedPriceAud: item.basePriceAud,
        markupPctVsBase: 0,
        subtotalAud: 0,
        serviceFeePct: 0,
        serviceFeeAud: 0,
        deliveryFeeAud: 0,
        smallOrderFeeAud: 0,
        minBasketAud: 0,
        totalLandedAud: 0,
        savingsVsHighestAud: 0,
        estimatedEtaMinutes: restaurant.prepTimeMinutes,
        deepLinkUrl: "",
        isCheapest: false,
        isFastest: false,
        isZeroCommission: isDirect,
      } satisfies DishPartnerComparisonOption;
    }

    const unitListedPriceAud = listing.listedPriceAud;
    const markupPctVsBase =
      item.basePriceAud > 0
        ? Math.max(
            0,
            Math.round(
              ((unitListedPriceAud - item.basePriceAud) / item.basePriceAud) *
                100
            )
          )
        : 0;

    const subtotalAud = roundToCents(unitListedPriceAud * safeQty);

    const isDelivery = fulfillmentMode === "Delivery";
    const serviceFeePct = isDelivery ? listing.serviceFeePct : 0;
    const serviceFeeAud = isDelivery
      ? roundToCents(subtotalAud * (serviceFeePct / 100))
      : 0;

    const deliveryFeeAud = isDelivery
      ? isDirect
        ? restaurant.directDeliveryFlatFeeAud
        : hasDeliveryPass && subtotalAud >= 15
        ? 0
        : listing.deliveryFeeAud
      : 0;

    const minBasketAud = isDirect
      ? restaurant.minimumDirectOrderAud
      : listing.minBasketAud;

    const smallOrderFeeAud =
      isDelivery && subtotalAud < minBasketAud
        ? isDirect
          ? 2.5
          : listing.smallOrderFeeAud
        : 0;

    const totalLandedAud = roundToCents(
      subtotalAud + serviceFeeAud + deliveryFeeAud + smallOrderFeeAud
    );

    const estimatedEtaMinutes = isDelivery
      ? isDirect
        ? restaurant.prepTimeMinutes + 8
        : listing.estimatedEtaMinutes
      : isDirect
      ? restaurant.prepTimeMinutes
      : restaurant.prepTimeMinutes + 4;

    return {
      platform,
      available: true,
      quantity: safeQty,
      baseUnitPriceAud: item.basePriceAud,
      unitListedPriceAud,
      markupPctVsBase,
      subtotalAud,
      serviceFeePct,
      serviceFeeAud,
      deliveryFeeAud,
      smallOrderFeeAud,
      minBasketAud,
      totalLandedAud,
      savingsVsHighestAud: 0,
      estimatedEtaMinutes,
      deepLinkUrl: listing.deepLinkUrl,
      promoNote: listing.promoNote,
      isCheapest: false,
      isFastest: false,
      isZeroCommission: isDirect,
    } satisfies DishPartnerComparisonOption;
  });

  const availableOptions = rawOptions.filter((o) => o.available);
  const cheapestTotal =
    availableOptions.length > 0
      ? Math.min(...availableOptions.map((o) => o.totalLandedAud))
      : 0;
  const highestTotal =
    availableOptions.length > 0
      ? Math.max(...availableOptions.map((o) => o.totalLandedAud))
      : 0;
  const fastestEta =
    availableOptions.length > 0
      ? Math.min(...availableOptions.map((o) => o.estimatedEtaMinutes))
      : 0;

  return rawOptions.map((opt) => {
    if (!opt.available) return opt;
    return {
      ...opt,
      savingsVsHighestAud: roundToCents(
        Math.max(0, highestTotal - opt.totalLandedAud)
      ),
      isCheapest: opt.totalLandedAud === cheapestTotal,
      isFastest: opt.estimatedEtaMinutes === fastestEta,
    };
  });
}

/**
 * Concise partner price range & savings summary for DishCard and VenueMenuDrawer.
 */
export function getDishCardPriceSummary(
  item: MenuItem,
  restaurant: Restaurant,
  allPartnerListings: PartnerListing[],
  dinerLocation?: DinerLocationInput
): {
  hasDirect: boolean;
  pillText: string;
  maxAppTotalAud: number;
  lowestTotalAud: number;
  savingsAud: number;
} {
  const deliveryOptions = compareDishAcrossPartners(
    item,
    restaurant,
    allPartnerListings,
    1,
    "Delivery",
    false,
    dinerLocation
  ).filter((o) => o.available);

  const appOptions = deliveryOptions.filter(
    (o) => o.platform !== "BottomUp Direct"
  );
  const maxAppTotalAud =
    appOptions.length > 0
      ? Math.max(...appOptions.map((o) => o.totalLandedAud))
      : item.basePriceAud;
  const minAppTotalAud =
    appOptions.length > 0
      ? Math.min(...appOptions.map((o) => o.totalLandedAud))
      : item.basePriceAud;

  if (restaurant.directOrderAvailable) {
    const directOpt = deliveryOptions.find(
      (o) => o.platform === "BottomUp Direct"
    );
    const directDeliveryAud = directOpt?.totalLandedAud ?? minAppTotalAud;
    const savingsAud = roundToCents(
      Math.max(0, maxAppTotalAud - item.basePriceAud)
    );
    return {
      hasDirect: Boolean(directOpt),
      pillText: directOpt
        ? `Direct $${item.basePriceAud.toFixed(
            2
          )} · Apps up to $${maxAppTotalAud.toFixed(2)}`
        : `Direct Pickup $${item.basePriceAud.toFixed(
            2
          )} · Apps $${minAppTotalAud.toFixed(2)}–$${maxAppTotalAud.toFixed(2)}`,
      maxAppTotalAud,
      lowestTotalAud: directDeliveryAud,
      savingsAud,
    };
  }

  return {
    hasDirect: false,
    pillText: `Apps $${minAppTotalAud.toFixed(2)}–$${maxAppTotalAud.toFixed(
      2
    )} landed · No Direct`,
    maxAppTotalAud,
    lowestTotalAud: minAppTotalAud,
    savingsAud: roundToCents(Math.max(0, maxAppTotalAud - minAppTotalAud)),
  };
}

/**
 * Computes a single restaurant-level basket leg on a target platform:
 * - Delivery fee charged ONCE per restaurant (never multiplied per dish!)
 * - Service fee % & minBasketAud / smallOrderFeeAud evaluated against the
 *   combined restaurant item subtotal!
 * - Enforces restaurant.directDeliveryRadiusKm when fulfillmentMode === "Delivery"
 */
export function computeVenuePlatformLeg(
  restaurant: Restaurant,
  venueCartItems: CartItem[],
  menuItemMap: Map<string, MenuItem>,
  venuePartnerListings: PartnerListing[],
  platform: PartnerPlatform,
  fulfillmentMode: FulfillmentMode,
  hasDeliveryPass = false,
  dinerLocation?: DinerLocationInput
): VenuePlatformLeg | null {
  const isDirect = platform === "BottomUp Direct";
  if (isDirect && !restaurant.directOrderAvailable) {
    return null;
  }
  if (isDirect && fulfillmentMode === "Delivery") {
    const distanceKm = resolveVenueDistanceKm(restaurant, dinerLocation);
    const maxDirectRadiusKm = restaurant.directDeliveryRadiusKm ?? 10;
    if (distanceKm !== null && distanceKm > maxDirectRadiusKm) {
      return null;
    }
  }

  const lines: CartLegLineItem[] = [];
  let representativeListing: PartnerListing | null = null;

  for (const ci of venueCartItems) {
    if (ci.quantity <= 0) continue;
    const menuItem = menuItemMap.get(ci.menuItemId);
    if (!menuItem) continue;

    const listing = venuePartnerListings.find(
      (l) => l.menuItemId === menuItem.id && l.platform === platform
    );
    if (!listing) {
      return null;
    }

    if (!representativeListing) {
      representativeListing = listing;
    }

    const lineSubtotalAud = roundToCents(listing.listedPriceAud * ci.quantity);
    const baseSubtotal = roundToCents(menuItem.basePriceAud * ci.quantity);
    lines.push({
      menuItem,
      quantity: ci.quantity,
      baseUnitPriceAud: menuItem.basePriceAud,
      listedUnitPriceAud: listing.listedPriceAud,
      lineSubtotalAud,
      lineMarkupAud: roundToCents(Math.max(0, lineSubtotalAud - baseSubtotal)),
    });
  }

  if (lines.length === 0 || !representativeListing) {
    return null;
  }

  const baseMenuSubtotalAud = roundToCents(
    lines.reduce(
      (sum, l) => sum + roundToCents(l.baseUnitPriceAud * l.quantity),
      0
    )
  );
  const listedSubtotalAud = roundToCents(
    lines.reduce((sum, l) => sum + l.lineSubtotalAud, 0)
  );
  const markupPenaltyAud = roundToCents(
    Math.max(0, listedSubtotalAud - baseMenuSubtotalAud)
  );

  const isDelivery = fulfillmentMode === "Delivery";
  const serviceFeePct = isDelivery ? representativeListing.serviceFeePct : 0;
  const serviceFeeAud = isDelivery
    ? roundToCents(listedSubtotalAud * (serviceFeePct / 100))
    : 0;

  const deliveryFeeAud = isDelivery
    ? isDirect
      ? restaurant.directDeliveryFlatFeeAud
      : hasDeliveryPass && listedSubtotalAud >= 15
      ? 0
      : representativeListing.deliveryFeeAud
    : 0;

  const minBasketAud = isDirect
    ? restaurant.minimumDirectOrderAud
    : representativeListing.minBasketAud;

  const smallOrderFeeAud =
    isDelivery && listedSubtotalAud < minBasketAud
      ? isDirect
        ? 2.5
        : representativeListing.smallOrderFeeAud
      : 0;

  const legTotalAud = roundToCents(
    listedSubtotalAud + serviceFeeAud + deliveryFeeAud + smallOrderFeeAud
  );

  const estimatedEtaMinutes = isDelivery
    ? isDirect
      ? restaurant.prepTimeMinutes + 8
      : representativeListing.estimatedEtaMinutes
    : isDirect
    ? restaurant.prepTimeMinutes
    : restaurant.prepTimeMinutes + 4;

  const itemQuery = lines
    .map((l) => `${l.menuItem.id}:${l.quantity}`)
    .join(",");

  const baseStoreUrl = representativeListing.deepLinkUrl.split("?")[0];
  const deepLinkUrl = `${baseStoreUrl}?items=${encodeURIComponent(
    itemQuery
  )}&mode=${fulfillmentMode.toLowerCase()}`;

  return {
    restaurant,
    platform,
    fulfillmentMode,
    lines,
    baseMenuSubtotalAud,
    listedSubtotalAud,
    markupPenaltyAud,
    serviceFeePct,
    serviceFeeAud,
    deliveryFeeAud,
    smallOrderFeeAud,
    minBasketAud,
    legTotalAud,
    highestAppAlternativeAud: legTotalAud,
    savedVsHighestAppAud: 0,
    estimatedEtaMinutes,
    deepLinkUrl,
    isZeroCommission: isDirect,
  };
}

/**
 * Dual-Strategy Smart Cart Optimizer:
 * - Option A: Single-Partner Convenience (1 App Checkout across 100% of cart venues)
 * - Option B: Split-Partner Cheapest Total (Independently picks lowest-landed-cost
 *   platform per restaurant — e.g. BottomUp Direct for Venue 1 + Menulog for Venue 2)
 */
export function optimizeSmartCart(
  cartItems: CartItem[],
  allRestaurants: Restaurant[],
  allMenuItems: MenuItem[],
  allPartnerListings: PartnerListing[],
  fulfillmentMode: FulfillmentMode,
  hasDeliveryPass = false,
  dinerCoords?: { lat: number; lng: number } | null
): SmartCartOptimizationResult {
  const validItems = cartItems.filter((c) => c.quantity > 0);
  const menuItemMap = new Map(allMenuItems.map((m) => [m.id, m]));
  const restaurantMap = new Map(allRestaurants.map((r) => [r.id, r]));

  const itemsByVenue = new Map<string, CartItem[]>();
  for (const ci of validItems) {
    const item = menuItemMap.get(ci.menuItemId);
    if (!item) continue;
    const list = itemsByVenue.get(item.restaurantId) ?? [];
    list.push(ci);
    itemsByVenue.set(item.restaurantId, list);
  }

  const venueIds = Array.from(itemsByVenue.keys());
  const totalItemsCount = validItems.reduce((s, c) => s + c.quantity, 0);

  if (venueIds.length === 0) {
    return {
      fulfillmentMode,
      totalItemsCount: 0,
      venueCount: 0,
      singlePartnerOptions: [],
      bestSinglePartner: null,
      highestSinglePartner: null,
      splitPartnerPlan: {
        legs: [],
        distinctPlatforms: [],
        usesMultiplePlatforms: false,
        grandTotalAud: 0,
        maxEtaMinutes: 0,
        savingsVsBestSingleAud: 0,
        savingsVsHighestSingleAud: 0,
      },
      recommendedStrategy: "split",
    };
  }

  // Precompute all (venueId, platform) legs + highest app alternative per venue
  const legMatrix = new Map<string, Map<PartnerPlatform, VenuePlatformLeg>>();

  for (const venueId of venueIds) {
    const venue = restaurantMap.get(venueId);
    const venueCart = itemsByVenue.get(venueId) ?? [];
    if (!venue) continue;

    const venueListings = allPartnerListings.filter(
      (l) => l.restaurantId === venueId
    );
    const platformMap = new Map<PartnerPlatform, VenuePlatformLeg>();

    for (const platform of ALL_PLATFORMS) {
      const leg = computeVenuePlatformLeg(
        venue,
        venueCart,
        menuItemMap,
        venueListings,
        platform,
        fulfillmentMode,
        hasDeliveryPass,
        dinerCoords
      );
      if (leg) {
        platformMap.set(platform, leg);
      }
    }

    const availableLegs = Array.from(platformMap.values());
    const highestForVenue =
      availableLegs.length > 0
        ? Math.max(...availableLegs.map((l) => l.legTotalAud))
        : 0;

    for (const [plat, leg] of platformMap.entries()) {
      platformMap.set(plat, {
        ...leg,
        highestAppAlternativeAud: highestForVenue,
        savedVsHighestAppAud: roundToCents(
          Math.max(0, highestForVenue - leg.legTotalAud)
        ),
      });
    }

    legMatrix.set(venueId, platformMap);
  }

  // Option A — Single-Partner Convenience (1 Platform Checkout)
  const rawSingleOptions: SinglePartnerOption[] = ALL_PLATFORMS.map(
    (platform) => {
      const legs: VenuePlatformLeg[] = [];
      const missingVenueNames: string[] = [];

      for (const venueId of venueIds) {
        const venue = restaurantMap.get(venueId);
        const leg = legMatrix.get(venueId)?.get(platform);
        if (leg) {
          legs.push(leg);
        } else if (venue) {
          missingVenueNames.push(venue.name);
        }
      }

      const coversAllVenues = missingVenueNames.length === 0 && legs.length > 0;
      const subtotalAud = coversAllVenues
        ? roundToCents(
            legs.reduce((s, l) => s + l.baseMenuSubtotalAud, 0)
          )
        : 0;
      const grandTotalAud = coversAllVenues
        ? roundToCents(legs.reduce((s, l) => s + l.legTotalAud, 0))
        : 0;
      const totalFeesAndMarkupAud = coversAllVenues
        ? roundToCents(Math.max(0, grandTotalAud - subtotalAud))
        : 0;
      const maxEtaMinutes = coversAllVenues
        ? Math.max(...legs.map((l) => l.estimatedEtaMinutes))
        : 0;

      return {
        platform,
        coversAllVenues,
        missingVenueNames,
        legs,
        subtotalAud,
        totalFeesAndMarkupAud,
        grandTotalAud,
        maxEtaMinutes,
        savingsVsHighestSingleAud: 0,
      };
    }
  );

  const coveringOptions = rawSingleOptions
    .filter((o) => o.coversAllVenues)
    .sort((a, b) => a.grandTotalAud - b.grandTotalAud);

  const nonCoveringOptions = rawSingleOptions.filter((o) => !o.coversAllVenues);

  const highestSingleTotal =
    coveringOptions.length > 0
      ? coveringOptions[coveringOptions.length - 1].grandTotalAud
      : 0;

  const singlePartnerOptions: SinglePartnerOption[] = [
    ...coveringOptions.map((o) => ({
      ...o,
      savingsVsHighestSingleAud: roundToCents(
        Math.max(0, highestSingleTotal - o.grandTotalAud)
      ),
    })),
    ...nonCoveringOptions,
  ];

  const bestSinglePartner =
    singlePartnerOptions.find((o) => o.coversAllVenues) ?? null;
  const highestSinglePartner =
    coveringOptions.length > 0
      ? singlePartnerOptions
          .filter((o) => o.coversAllVenues)
          .slice(-1)[0] ?? null
      : null;

  // Option B — Split-Partner Cheapest Total (Per-Restaurant Optimization)
  const splitLegs: VenuePlatformLeg[] = [];
  for (const venueId of venueIds) {
    const platformMap = legMatrix.get(venueId);
    if (!platformMap) continue;
    const candidates = Array.from(platformMap.values()).sort((a, b) => {
      if (a.legTotalAud !== b.legTotalAud) return a.legTotalAud - b.legTotalAud;
      // Tie-break in favour of 0% commission Direct
      if (a.isZeroCommission !== b.isZeroCommission) {
        return a.isZeroCommission ? -1 : 1;
      }
      return a.estimatedEtaMinutes - b.estimatedEtaMinutes;
    });
    if (candidates[0]) {
      splitLegs.push(candidates[0]);
    }
  }

  const splitGrandTotalAud = roundToCents(
    splitLegs.reduce((s, l) => s + l.legTotalAud, 0)
  );
  const distinctPlatforms = Array.from(
    new Set(splitLegs.map((l) => l.platform))
  );
  const splitMaxEta =
    splitLegs.length > 0
      ? Math.max(...splitLegs.map((l) => l.estimatedEtaMinutes))
      : 0;

  const savingsVsBestSingleAud = bestSinglePartner
    ? roundToCents(
        Math.max(0, bestSinglePartner.grandTotalAud - splitGrandTotalAud)
      )
    : 0;

  const savingsVsHighestSingleAud = highestSinglePartner
    ? roundToCents(
        Math.max(0, highestSinglePartner.grandTotalAud - splitGrandTotalAud)
      )
    : 0;

  const recommendedStrategy: "split" | "single" =
    savingsVsBestSingleAud >= 0.5 ? "split" : "single";

  return {
    fulfillmentMode,
    totalItemsCount,
    venueCount: venueIds.length,
    singlePartnerOptions,
    bestSinglePartner,
    highestSinglePartner,
    splitPartnerPlan: {
      legs: splitLegs,
      distinctPlatforms,
      usesMultiplePlatforms: distinctPlatforms.length > 1,
      grandTotalAud: splitGrandTotalAud,
      maxEtaMinutes: splitMaxEta,
      savingsVsBestSingleAud,
      savingsVsHighestSingleAud,
    },
    recommendedStrategy,
  };
}
