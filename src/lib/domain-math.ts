import {
  CONSTRUCTIVE_SENTIMENT_TAGS,
  type Dish5kmBenchmarkSummary,
  type DishPeerBenchmarkEntry,
  type DishReview,
  type LandedCostBreakdown,
  type MenuItem,
  type ParadoxMetrics,
  type PartnerListing,
  POSITIVE_SENTIMENT_TAGS,
  type Restaurant,
} from "@/types/domain";

export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatAud(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

/**
 * Computes the BottomUp "Dish Paradox" metrics comparing an individual dish's
 * culinary score against its parent venue's aggregate star rating.
 */
export function computeParadoxMetrics(
  dishRating: number,
  venueRating: number
): ParadoxMetrics {
  const cleanDish = roundToOneDecimal(dishRating);
  const cleanVenue = roundToOneDecimal(venueRating);
  const delta = roundToOneDecimal(cleanDish - cleanVenue);
  const absDelta = roundToOneDecimal(Math.abs(delta));
  const signedText = `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}★`;

  if (cleanDish >= 4.4 && delta >= 0.4) {
    return {
      dishRating: cleanDish,
      venueRating: cleanVenue,
      delta,
      absDelta,
      badgeType: "hidden-gem",
      badgeLabel: `✨ ${signedText} Hidden Gem`,
      shortDeltaText: signedText,
      explanation: `Outperforms this ${cleanVenue.toFixed(1)}★ venue by ${signedText} — kitchen specialty punching well above the room.`,
    };
  }

  if (delta <= -0.5) {
    return {
      dishRating: cleanDish,
      venueRating: cleanVenue,
      delta,
      absDelta,
      badgeType: "overhyped-trap",
      badgeLabel: `⚠️ ${signedText} Below Venue Avg`,
      shortDeltaText: signedText,
      explanation: `Trails this ${cleanVenue.toFixed(1)}★ venue by ${absDelta.toFixed(1)}★ — diners rate other dishes here much higher.`,
    };
  }

  if (cleanDish >= 4.5 && delta >= 0.1) {
    return {
      dishRating: cleanDish,
      venueRating: cleanVenue,
      delta,
      absDelta,
      badgeType: "standout",
      badgeLabel: `🔥 ${signedText} Venue Standout`,
      shortDeltaText: signedText,
      explanation: `Carries this ${cleanVenue.toFixed(1)}★ venue's high reputation — a reliable crowd-favourite plate.`,
    };
  }

  return {
    dishRating: cleanDish,
    venueRating: cleanVenue,
    delta,
    absDelta,
    badgeType: "consistent",
    badgeLabel: `${signedText} vs Venue Avg`,
    shortDeltaText: signedText,
    explanation: `Tracks closely with the restaurant's overall ${cleanVenue.toFixed(1)}★ standard.`,
  };
}

/**
 * Great-circle Haversine distance in kilometres between two WGS84 coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const earthRadiusKm = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 100) / 100;
}

/**
 * Computes transparent landed AUD cost for ordering `quantity` units of a dish
 * on a given platform, exposing menu markups, % service fees, delivery fees,
 * and small-order fees.
 */
export function computeLandedOrderCostAud(
  listing: PartnerListing,
  quantity: number,
  directBaselineTotalAud?: number,
  highestTotalAud?: number
): LandedCostBreakdown {
  const safeQty = Math.max(1, Math.floor(quantity));
  const subtotalAud = roundToCents(listing.listedPriceAud * safeQty);
  const serviceFeeAud = roundToCents(
    subtotalAud * (listing.serviceFeePct / 100)
  );
  const smallOrderFeeAud =
    subtotalAud < listing.minBasketAud ? listing.smallOrderFeeAud : 0;
  const deliveryFeeAud = listing.deliveryFeeAud;
  const totalLandedAud = roundToCents(
    subtotalAud + serviceFeeAud + deliveryFeeAud + smallOrderFeeAud
  );

  const deltaVsDirectAud =
    directBaselineTotalAud !== undefined
      ? roundToCents(totalLandedAud - directBaselineTotalAud)
      : 0;

  const savingsPctVsHighest =
    highestTotalAud && highestTotalAud > 0
      ? Math.max(
          0,
          Math.round(
            ((highestTotalAud - totalLandedAud) / highestTotalAud) * 100
          )
        )
      : 0;

  return {
    platform: listing.platform,
    quantity: safeQty,
    unitListedPriceAud: listing.listedPriceAud,
    subtotalAud,
    serviceFeeAud,
    deliveryFeeAud,
    smallOrderFeeAud,
    totalLandedAud,
    deltaVsDirectAud,
    savingsPctVsHighest,
    deepLinkUrl: listing.deepLinkUrl,
    estimatedEtaMinutes: listing.estimatedEtaMinutes,
    promoNote: listing.promoNote,
  };
}

/**
 * Finds all restaurants within `radiusKm` (default 5 km) serving the same
 * canonical dish, ranked from highest dish rating to lowest.
 */
export function get5kmDishBenchmarks(
  targetItem: MenuItem,
  targetRestaurant: Restaurant,
  allItems: MenuItem[],
  allRestaurants: Restaurant[],
  radiusKm = 5
): Dish5kmBenchmarkSummary {
  const restaurantMap = new Map(allRestaurants.map((r) => [r.id, r]));

  const rawPeers: Omit<DishPeerBenchmarkEntry, "rankInRadius">[] = [];

  for (const item of allItems) {
    if (item.canonicalDishSlug !== targetItem.canonicalDishSlug) continue;
    const venue = restaurantMap.get(item.restaurantId);
    if (!venue) continue;

    const distanceKm = haversineDistanceKm(
      targetRestaurant.lat,
      targetRestaurant.lng,
      venue.lat,
      venue.lng
    );

    if (distanceKm <= radiusKm) {
      rawPeers.push({
        menuItem: item,
        restaurant: venue,
        distanceKm,
        paradox: computeParadoxMetrics(item.dishRating, venue.venueRating),
      });
    }
  }

  rawPeers.sort((a, b) => {
    if (b.menuItem.dishRating !== a.menuItem.dishRating) {
      return b.menuItem.dishRating - a.menuItem.dishRating;
    }
    return a.distanceKm - b.distanceKm;
  });

  const peers: DishPeerBenchmarkEntry[] = rawPeers.map((entry, idx) => ({
    ...entry,
    rankInRadius: idx + 1,
  }));

  const peerCount = peers.length;
  const peerAvgDishRating =
    peerCount > 0
      ? roundToOneDecimal(
          peers.reduce((acc, p) => acc + p.menuItem.dishRating, 0) / peerCount
        )
      : targetItem.dishRating;

  const peerAvgPriceAud =
    peerCount > 0
      ? roundToCents(
          peers.reduce((acc, p) => acc + p.menuItem.basePriceAud, 0) / peerCount
        )
      : targetItem.basePriceAud;

  const targetRank =
    peers.find((p) => p.menuItem.id === targetItem.id)?.rankInRadius ?? 1;

  return {
    canonicalDishSlug: targetItem.canonicalDishSlug,
    canonicalDishName: targetItem.canonicalDishName,
    radiusKm,
    peerCount,
    peerAvgDishRating,
    peerAvgPriceAud,
    targetRank,
    peers,
  };
}

/**
 * Recalculates a MenuItem's dishRating, reviewCount, 4 sub-score averages,
 * and top positive/constructive sentiment tags from its full DishReview list.
 */
export function recalculateMenuItemAggregates(
  item: MenuItem,
  reviewsForItem: DishReview[]
): MenuItem {
  if (reviewsForItem.length === 0) {
    return item;
  }

  const count = reviewsForItem.length;
  const avg = (selector: (r: DishReview) => number) =>
    roundToOneDecimal(
      reviewsForItem.reduce((sum, r) => sum + selector(r), 0) / count
    );

  const dishRating = avg((r) => r.rating);
  const tasteAvg = avg((r) => r.tasteScore);
  const portionAvg = avg((r) => r.portionScore);
  const valueAvg = avg((r) => r.valueScore);
  const spiceAccuracyAvg = avg((r) => r.spiceAccuracyScore);

  const tagCounts = new Map<string, number>();
  for (const rev of reviewsForItem) {
    for (const tag of rev.selectedTags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }

  const constructiveSet = new Set<string>(CONSTRUCTIVE_SENTIMENT_TAGS);
  const positiveSet = new Set<string>(POSITIVE_SENTIMENT_TAGS);

  const sortedTags = Array.from(tagCounts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  const allTopTags = sortedTags.slice(0, 3).map(([tag]) => tag);
  const constructiveTags = sortedTags
    .filter(([tag]) => constructiveSet.has(tag) || !positiveSet.has(tag))
    .filter(([tag]) => constructiveSet.has(tag))
    .slice(0, 3)
    .map(([tag]) => tag);

  return {
    ...item,
    dishRating,
    reviewCount: count,
    tasteAvg,
    portionAvg,
    valueAvg,
    spiceAccuracyAvg,
    topSentimentTags:
      allTopTags.length > 0 ? allTopTags : item.topSentimentTags,
    constructiveTags:
      constructiveTags.length > 0 ? constructiveTags : item.constructiveTags,
  };
}
