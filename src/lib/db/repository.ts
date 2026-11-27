import {
  computeParadoxMetrics,
  recalculateMenuItemAggregates,
  roundToOneDecimal,
} from "@/lib/domain-math";
import {
  readLocalJsonDb,
  resetLocalJsonDb,
  writeLocalJsonDb,
} from "@/lib/db/json-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/db/supabase-client";
import {
  BottomUpDatabase,
  CreateReviewInput,
  CreateReviewResult,
  DishReview,
  OrderChannel,
} from "@/types/domain";

const VALID_ORDER_CHANNELS = new Set<OrderChannel>([
  "Dine-In",
  "Direct Pickup",
  "BottomUp Direct",
  "UberEats",
  "DoorDash",
  "Menulog",
]);

function makeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "BU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function makeHandle(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `@${slug || "local_diner"}`;
}

function validateScore(score: number, label: string): number {
  if (!Number.isFinite(score) || score < 1 || score > 5) {
    throw new Error(`${label} must be an integer between 1 and 5.`);
  }
  return Math.round(score);
}

export async function getDatabaseSnapshot(): Promise<BottomUpDatabase> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const [restaurantsRes, itemsRes, reviewsRes] = await Promise.all([
          supabase.from("restaurants").select("*"),
          supabase.from("menu_items").select("*"),
          supabase
            .from("dish_reviews")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

        if (
          !restaurantsRes.error &&
          !itemsRes.error &&
          !reviewsRes.error &&
          restaurantsRes.data &&
          restaurantsRes.data.length > 0
        ) {
          const localFallback = await readLocalJsonDb();
          return {
            ...localFallback,
            restaurants: restaurantsRes.data.map((r) => ({
              id: r.id,
              slug: r.slug,
              name: r.name,
              suburb: r.suburb,
              city: r.city,
              state: r.state,
              postcode: r.postcode,
              address: r.address,
              lat: Number(r.lat),
              lng: Number(r.lng),
              cuisineTypes: r.cuisine_types ?? [],
              venueRating: Number(r.venue_rating),
              venueReviewCount: Number(r.venue_review_count),
              priceTier: r.price_tier,
              heroGradient: r.hero_gradient,
              signatureStory: r.signature_story,
              directOrderAvailable: Boolean(r.direct_order_available),
              prepTimeMinutes: Number(r.prep_time_minutes),
              minimumDirectOrderAud: Number(r.minimum_direct_order_aud),
              directDeliveryFlatFeeAud: Number(r.direct_delivery_flat_fee_aud),
              abn: r.abn,
            })),
            menuItems: itemsRes.data.map((m) => ({
              id: m.id,
              restaurantId: m.restaurant_id,
              canonicalDishSlug: m.canonical_dish_slug,
              canonicalDishName: m.canonical_dish_name,
              name: m.name,
              description: m.description,
              category: m.category,
              basePriceAud: Number(m.base_price_aud),
              dishRating: Number(m.dish_rating),
              reviewCount: Number(m.review_count),
              tasteAvg: Number(m.taste_avg),
              portionAvg: Number(m.portion_avg),
              valueAvg: Number(m.value_avg),
              spiceAccuracyAvg: Number(m.spice_accuracy_avg),
              spiceLevel: m.spice_level,
              dietaryTags: m.dietary_tags ?? [],
              topSentimentTags: m.top_sentiment_tags ?? [],
              constructiveTags: m.constructive_tags ?? [],
              isAvailable: Boolean(m.is_available),
              prepTimeMinutes: Number(m.prep_time_minutes),
              plateIllustration: m.plate_illustration,
              imageUrl: m.image_url ?? undefined,
            })),
            dishReviews: reviewsRes.data.map((rev) => ({
              id: rev.id,
              menuItemId: rev.menu_item_id,
              restaurantId: rev.restaurant_id,
              reviewerName: rev.reviewer_name,
              reviewerHandle: rev.reviewer_handle,
              avatarInitials: rev.avatar_initials,
              rating: Number(rev.rating),
              tasteScore: Number(rev.taste_score),
              portionScore: Number(rev.portion_score),
              valueScore: Number(rev.value_score),
              spiceAccuracyScore: Number(rev.spice_accuracy_score),
              selectedTags: rev.selected_tags ?? [],
              comment: rev.comment,
              orderedVia: rev.ordered_via,
              verifiedOrder: Boolean(rev.verified_order),
              helpfulCount: Number(rev.helpful_count),
              createdAt: rev.created_at,
            })),
          };
        }
      } catch {
        // Fall through cleanly to local JSON DB
      }
    }
  }

  return readLocalJsonDb();
}

export async function createDishReview(
  input: CreateReviewInput
): Promise<CreateReviewResult> {
  const db = await readLocalJsonDb();

  const itemIndex = db.menuItems.findIndex((i) => i.id === input.menuItemId);
  if (itemIndex === -1) {
    throw new Error("Selected dish was not found.");
  }

  const targetItem = db.menuItems[itemIndex];
  const venue = db.restaurants.find((r) => r.id === targetItem.restaurantId);
  if (!venue) {
    throw new Error("Parent restaurant was not found.");
  }

  const rating = validateScore(input.rating, "Overall dish rating");
  const tasteScore = validateScore(input.tasteScore, "Taste score");
  const portionScore = validateScore(input.portionScore, "Portion score");
  const valueScore = validateScore(input.valueScore, "Value score");
  const spiceAccuracyScore = validateScore(
    input.spiceAccuracyScore,
    "Spice accuracy score"
  );

  const reviewerName = input.reviewerName.trim() || "Local Foodie";
  const comment = input.comment.trim();
  if (comment.length < 6) {
    throw new Error(
      "Please share at least a short tasting note (6+ characters)."
    );
  }

  const orderedVia: OrderChannel = VALID_ORDER_CHANNELS.has(input.orderedVia)
    ? input.orderedVia
    : "Dine-In";

  const selectedTags = Array.from(
    new Set(
      (input.selectedTags ?? [])
        .map((t) => String(t).trim())
        .filter((t) => t.length > 0)
    )
  ).slice(0, 5);

  const newReview: DishReview = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    menuItemId: targetItem.id,
    restaurantId: targetItem.restaurantId,
    reviewerName,
    reviewerHandle: makeHandle(reviewerName),
    avatarInitials: makeInitials(reviewerName),
    rating,
    tasteScore,
    portionScore,
    valueScore,
    spiceAccuracyScore,
    selectedTags,
    comment,
    orderedVia,
    verifiedOrder:
      orderedVia === "BottomUp Direct" || orderedVia === "Direct Pickup",
    helpfulCount: 1,
    createdAt: new Date().toISOString(),
  };

  const previousDishRating = targetItem.dishRating;
  const previousReviewCount = targetItem.reviewCount;
  const previousParadox = computeParadoxMetrics(
    previousDishRating,
    venue.venueRating
  );

  const updatedReviewsForDish = [
    newReview,
    ...db.dishReviews.filter((r) => r.menuItemId === targetItem.id),
  ];

  const updatedMenuItem = recalculateMenuItemAggregates(
    targetItem,
    updatedReviewsForDish
  );

  const newParadox = computeParadoxMetrics(
    updatedMenuItem.dishRating,
    venue.venueRating
  );

  const nextMenuItems = [...db.menuItems];
  nextMenuItems[itemIndex] = updatedMenuItem;

  await writeLocalJsonDb({
    ...db,
    menuItems: nextMenuItems,
    dishReviews: [newReview, ...db.dishReviews],
  });

  // Mirror write to Supabase when configured
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase.from("dish_reviews").insert({
          id: newReview.id,
          menu_item_id: newReview.menuItemId,
          restaurant_id: newReview.restaurantId,
          reviewer_name: newReview.reviewerName,
          reviewer_handle: newReview.reviewerHandle,
          avatar_initials: newReview.avatarInitials,
          rating: newReview.rating,
          taste_score: newReview.tasteScore,
          portion_score: newReview.portionScore,
          value_score: newReview.valueScore,
          spice_accuracy_score: newReview.spiceAccuracyScore,
          selected_tags: newReview.selectedTags,
          comment: newReview.comment,
          ordered_via: newReview.orderedVia,
          verified_order: newReview.verifiedOrder,
          helpful_count: newReview.helpfulCount,
          created_at: newReview.createdAt,
        });
        await supabase
          .from("menu_items")
          .update({
            top_sentiment_tags: updatedMenuItem.topSentimentTags,
            constructive_tags: updatedMenuItem.constructiveTags,
          })
          .eq("id", updatedMenuItem.id);
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return {
    review: newReview,
    updatedMenuItem,
    previousDishRating,
    newDishRating: updatedMenuItem.dishRating,
    ratingShiftDelta: roundToOneDecimal(
      updatedMenuItem.dishRating - previousDishRating
    ),
    previousReviewCount,
    newReviewCount: updatedMenuItem.reviewCount,
    previousBadgeLabel: previousParadox.badgeLabel,
    newBadgeLabel: newParadox.badgeLabel,
  };
}

export async function resetDemoState(): Promise<BottomUpDatabase> {
  return resetLocalJsonDb();
}
