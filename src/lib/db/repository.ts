import {
  ALL_PLATFORMS,
  computeVenuePlatformLeg,
} from "@/lib/cart-optimizer";
import {
  computeParadoxMetrics,
  recalculateMenuItemAggregates,
  roundToCents,
  roundToOneDecimal,
} from "@/lib/domain-math";
import { parseRecipeVideoUrl } from "@/lib/recipe-utils";
import {
  readLocalJsonDb,
  resetLocalJsonDb,
  writeLocalJsonDb,
} from "@/lib/db/json-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/db/supabase-client";
import {
  BottomUpDatabase,
  CreateDirectOrderInput,
  CreateRecipeVideoInput,
  CreateReviewInput,
  CreateReviewResult,
  DiagnosticAlert,
  DiagnosticAlertStatus,
  DirectOrderRecord,
  DishReview,
  LaunchWinBackInput,
  LaunchWinBackResult,
  OrderChannel,
  PartnerListing,
  RecipeFormatBadge,
  RecipeVideo,
  Restaurant,
  UpdateDiagnosticAlertInput,
  UpdateDirectConfigInput,
  UpdateDirectConfigResult,
  WinBackCampaign,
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
        const [restaurantsRes, itemsRes, reviewsRes, recipesRes] =
          await Promise.all([
            supabase.from("restaurants").select("*"),
            supabase.from("menu_items").select("*"),
            supabase
              .from("dish_reviews")
              .select("*")
              .order("created_at", { ascending: false }),
            supabase
              .from("recipe_videos")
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
            recipeVideos:
              !recipesRes.error && recipesRes.data && recipesRes.data.length > 0
                ? recipesRes.data.map((rv) => ({
                    id: rv.id,
                    canonicalDishSlug: rv.canonical_dish_slug,
                    canonicalDishName: rv.canonical_dish_name,
                    menuItemId: rv.menu_item_id ?? undefined,
                    restaurantId: rv.restaurant_id ?? undefined,
                    creatorName: rv.creator_name,
                    creatorHandle: rv.creator_handle,
                    creatorRole: rv.creator_role,
                    creatorType: rv.creator_type,
                    title: rv.title,
                    videoUrl: rv.video_url,
                    youtubeVideoId: rv.youtube_video_id ?? undefined,
                    videoPlatform: rv.video_platform,
                    formatBadge: rv.format_badge,
                    estimatedHomeCostPerServeAud: Number(
                      rv.estimated_home_cost_per_serve_aud
                    ),
                    australianGrocerTip: rv.australian_grocer_tip,
                    durationSeconds: Number(rv.duration_seconds),
                    difficulty: rv.difficulty,
                    prepTimeMinutes: Number(rv.prep_time_minutes),
                    cookTimeMinutes: Number(rv.cook_time_minutes),
                    servings: Number(rv.servings),
                    hookLine: rv.hook_line,
                    ingredients: rv.ingredients ?? [],
                    steps: rv.steps ?? [],
                    chefSecretTip: rv.chef_secret_tip,
                    videoPosterGradient: rv.video_poster_gradient,
                    likesCount: Number(rv.likes_count),
                    viewsCount: Number(rv.views_count),
                    status: rv.status,
                    createdAt: rv.created_at,
                  }))
                : localFallback.recipeVideos,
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

export async function createDirectOrder(
  input: CreateDirectOrderInput
): Promise<DirectOrderRecord> {
  const db = await readLocalJsonDb();

  const venue = db.restaurants.find((r) => r.id === input.restaurantId);
  if (!venue) {
    throw new Error("Restaurant not found.");
  }

  if (!venue.directOrderAvailable) {
    throw new Error(
      `${venue.name} has not enabled BottomUp Direct ordering yet.`
    );
  }

  const validCartItems = (input.items ?? []).filter(
    (c) => c && typeof c.menuItemId === "string" && Number(c.quantity) > 0
  );

  if (validCartItems.length === 0) {
    throw new Error("Please include at least 1 dish in your direct order.");
  }

  const menuItemMap = new Map(db.menuItems.map((m) => [m.id, m]));
  const venueListings = db.partnerListings.filter(
    (l) => l.restaurantId === venue.id
  );

  const directLeg = computeVenuePlatformLeg(
    venue,
    validCartItems,
    menuItemMap,
    venueListings,
    "BottomUp Direct",
    input.fulfillmentMode
  );

  if (!directLeg) {
    throw new Error(
      "Unable to price items for BottomUp Direct on this restaurant."
    );
  }

  const appTotals = ALL_PLATFORMS.filter((p) => p !== "BottomUp Direct")
    .map((platform) =>
      computeVenuePlatformLeg(
        venue,
        validCartItems,
        menuItemMap,
        venueListings,
        platform,
        input.fulfillmentMode
      )
    )
    .filter((leg): leg is NonNullable<typeof leg> => leg !== null)
    .map((leg) => leg.legTotalAud);

  const highestAppTotal =
    appTotals.length > 0
      ? Math.max(...appTotals)
      : directLeg.legTotalAud;

  const savedVsAggregatorAud = roundToCents(
    Math.max(0, highestAppTotal - directLeg.legTotalAud)
  );

  const feeAud = roundToCents(
    directLeg.deliveryFeeAud +
      directLeg.smallOrderFeeAud +
      directLeg.serviceFeeAud
  );

  const orderRecord: DirectOrderRecord = {
    id: `ord-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 5)
      .toUpperCase()}`,
    restaurantId: venue.id,
    customerName: input.customerName.trim() || "Local Diner",
    fulfillmentType:
      input.fulfillmentMode === "Pickup" ? "Pickup" : "Direct Delivery",
    items: directLeg.lines.map((l) => ({
      menuItemId: l.menuItem.id,
      name: l.menuItem.name,
      quantity: l.quantity,
      unitPriceAud: l.listedUnitPriceAud,
    })),
    subtotalAud: directLeg.listedSubtotalAud,
    feeAud,
    totalAud: directLeg.legTotalAud,
    savedVsAggregatorAud,
    createdAt: new Date().toISOString(),
  };

  await writeLocalJsonDb({
    ...db,
    directOrders: [orderRecord, ...(db.directOrders ?? [])],
  });

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase.from("direct_orders").insert({
          id: orderRecord.id,
          restaurant_id: orderRecord.restaurantId,
          customer_name: orderRecord.customerName,
          fulfillment_type: orderRecord.fulfillmentType,
          items: orderRecord.items,
          subtotal_aud: orderRecord.subtotalAud,
          fee_aud: orderRecord.feeAud,
          total_aud: orderRecord.totalAud,
          saved_vs_aggregator_aud: orderRecord.savedVsAggregatorAud,
          created_at: orderRecord.createdAt,
        });
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return orderRecord;
}

const POSTER_GRADIENTS = [
  "from-amber-900 via-stone-900 to-orange-950",
  "from-red-900 via-amber-900 to-stone-900",
  "from-orange-900 via-emerald-950 to-stone-900",
  "from-rose-900 via-amber-900 to-stone-900",
];

export async function createRecipeVideo(
  input: CreateRecipeVideoInput
): Promise<RecipeVideo> {
  const parsedUrl = parseRecipeVideoUrl(input.videoUrl);
  if (!parsedUrl.valid) {
    throw new Error(parsedUrl.error || "Invalid video URL.");
  }

  const db = await readLocalJsonDb();
  const title = input.title.trim();
  if (title.length < 5) {
    throw new Error("Please provide a descriptive recipe title (5+ characters).");
  }

  const slug = input.canonicalDishSlug.trim() || "daal-makhni";
  const matchedItem = db.menuItems.find((m) => m.canonicalDishSlug === slug);
  const canonicalDishName =
    input.canonicalDishName?.trim() ||
    matchedItem?.canonicalDishName ||
    slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const creatorName = input.creatorName.trim() || "Aussie Foodie Creator";
  const creatorHandle = input.creatorHandle?.trim()
    ? input.creatorHandle.trim().startsWith("@")
      ? input.creatorHandle.trim()
      : `@${input.creatorHandle.trim()}`
    : makeHandle(creatorName);

  const validFormatBadges = new Set<RecipeFormatBadge>([
    "Full Masterclass",
    "60s Short",
    "Chef Secret",
  ]);
  const formatBadge: RecipeFormatBadge =
    input.formatBadge && validFormatBadges.has(input.formatBadge)
      ? input.formatBadge
      : parsedUrl.suggestedFormatBadge;

  const prepTimeMinutes = Math.max(
    2,
    Math.min(240, Math.round(Number(input.prepTimeMinutes) || 15))
  );
  const cookTimeMinutes = Math.max(
    2,
    Math.min(480, Math.round(Number(input.cookTimeMinutes) || 25))
  );
  const servings = Math.max(
    1,
    Math.min(12, Math.round(Number(input.servings) || 4))
  );
  const estimatedHomeCostPerServeAud = roundToCents(
    Math.max(1, Math.min(45, Number(input.estimatedHomeCostPerServeAud) || 5.5))
  );

  const cleanIngredients = (input.ingredients ?? [])
    .map((ing) => ({
      item: String(ing.item ?? "").trim(),
      amount: String(ing.amount ?? "").trim() || "to taste",
      essential: Boolean(ing.essential ?? true),
    }))
    .filter((ing) => ing.item.length > 0);

  if (cleanIngredients.length === 0) {
    throw new Error("Please include at least 1 ingredient.");
  }

  const cleanSteps = (input.steps ?? [])
    .map((s) => String(s).trim())
    .filter((s) => s.length > 0);

  const chefSecretTip =
    input.chefSecretTip.trim() ||
    "Balance acid, salt, and heat right before plating.";

  const durationSeconds =
    formatBadge === "Full Masterclass" ? 540 : 58;

  const newRecipe: RecipeVideo = {
    id: `vid-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    canonicalDishSlug: slug,
    canonicalDishName,
    creatorName,
    creatorHandle,
    creatorRole:
      input.creatorRole?.trim() || `${input.creatorType} · Community Contributor`,
    creatorType: input.creatorType,
    title,
    videoUrl: parsedUrl.normalizedUrl,
    youtubeVideoId: parsedUrl.youtubeVideoId,
    videoPlatform: parsedUrl.videoPlatform,
    formatBadge,
    estimatedHomeCostPerServeAud,
    australianGrocerTip:
      input.australianGrocerTip.trim() ||
      "Available across Coles, Woolworths, and local Sydney/Melbourne specialty grocers.",
    durationSeconds,
    difficulty: input.difficulty,
    prepTimeMinutes,
    cookTimeMinutes,
    servings,
    hookLine:
      input.hookLine.trim() || chefSecretTip,
    ingredients: cleanIngredients,
    steps:
      cleanSteps.length > 0
        ? cleanSteps
        : [
            "Prep aromatics and core ingredients cleanly before heating the pan.",
            "Build flavour base over medium heat until fragrant and glossy.",
            "Finish with fresh herbs and serve hot.",
          ],
    chefSecretTip,
    videoPosterGradient:
      POSTER_GRADIENTS[db.recipeVideos.length % POSTER_GRADIENTS.length],
    likesCount: 1,
    viewsCount: 12,
    status: "approved",
    createdAt: new Date().toISOString(),
  };

  await writeLocalJsonDb({
    ...db,
    recipeVideos: [newRecipe, ...(db.recipeVideos ?? [])],
  });

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase.from("recipe_videos").insert({
          id: newRecipe.id,
          canonical_dish_slug: newRecipe.canonicalDishSlug,
          canonical_dish_name: newRecipe.canonicalDishName,
          creator_name: newRecipe.creatorName,
          creator_handle: newRecipe.creatorHandle,
          creator_role: newRecipe.creatorRole,
          creator_type: newRecipe.creatorType,
          title: newRecipe.title,
          video_url: newRecipe.videoUrl,
          youtube_video_id: newRecipe.youtubeVideoId ?? null,
          video_platform: newRecipe.videoPlatform,
          format_badge: newRecipe.formatBadge,
          estimated_home_cost_per_serve_aud:
            newRecipe.estimatedHomeCostPerServeAud,
          australian_grocer_tip: newRecipe.australianGrocerTip,
          duration_seconds: newRecipe.durationSeconds,
          difficulty: newRecipe.difficulty,
          prep_time_minutes: newRecipe.prepTimeMinutes,
          cook_time_minutes: newRecipe.cookTimeMinutes,
          servings: newRecipe.servings,
          hook_line: newRecipe.hookLine,
          ingredients: newRecipe.ingredients,
          steps: newRecipe.steps,
          chef_secret_tip: newRecipe.chefSecretTip,
          video_poster_gradient: newRecipe.videoPosterGradient,
          likes_count: newRecipe.likesCount,
          views_count: newRecipe.viewsCount,
          status: newRecipe.status,
          created_at: newRecipe.createdAt,
        });
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return newRecipe;
}

export async function upvoteRecipeVideo(
  recipeId: string
): Promise<RecipeVideo> {
  const db = await readLocalJsonDb();
  const idx = db.recipeVideos.findIndex((v) => v.id === recipeId);
  if (idx === -1) {
    throw new Error("Recipe video not found.");
  }

  const updated: RecipeVideo = {
    ...db.recipeVideos[idx],
    likesCount: db.recipeVideos[idx].likesCount + 1,
  };

  const nextVideos = [...db.recipeVideos];
  nextVideos[idx] = updated;

  await writeLocalJsonDb({
    ...db,
    recipeVideos: nextVideos,
  });

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase
          .from("recipe_videos")
          .update({ likes_count: updated.likesCount })
          .eq("id", updated.id);
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return updated;
}

export async function updateDiagnosticAlertStatus(
  input: UpdateDiagnosticAlertInput
): Promise<DiagnosticAlert> {
  const validStatuses = new Set<DiagnosticAlertStatus>([
    "open",
    "acknowledged",
    "resolved",
  ]);
  if (!validStatuses.has(input.status)) {
    throw new Error("Invalid alert status.");
  }

  const db = await readLocalJsonDb();
  const idx = db.diagnosticAlerts.findIndex((a) => a.id === input.alertId);
  if (idx === -1) {
    throw new Error("Diagnostic alert not found.");
  }

  const nowIso = new Date().toISOString();
  const prev = db.diagnosticAlerts[idx];

  const updated: DiagnosticAlert = {
    ...prev,
    status: input.status,
    resolved: input.status === "resolved",
    acknowledgedAt:
      input.status === "acknowledged"
        ? nowIso
        : input.status === "open"
        ? undefined
        : prev.acknowledgedAt ?? nowIso,
    resolvedAt: input.status === "resolved" ? nowIso : undefined,
  };

  const nextAlerts = [...db.diagnosticAlerts];
  nextAlerts[idx] = updated;

  await writeLocalJsonDb({
    ...db,
    diagnosticAlerts: nextAlerts,
  });

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase
          .from("diagnostic_alerts")
          .update({
            status: updated.status,
            resolved: updated.resolved,
            acknowledged_at: updated.acknowledgedAt ?? null,
            resolved_at: updated.resolvedAt ?? null,
          })
          .eq("id", updated.id);
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return updated;
}

export async function updateRestaurantDirectConfig(
  input: UpdateDirectConfigInput
): Promise<UpdateDirectConfigResult> {
  const db = await readLocalJsonDb();
  const rIdx = db.restaurants.findIndex((r) => r.id === input.restaurantId);
  if (rIdx === -1) {
    throw new Error("Restaurant not found.");
  }

  const existingVenue = db.restaurants[rIdx];
  const flatFee = roundToCents(
    Math.max(0, Math.min(19.9, Number(input.directDeliveryFlatFeeAud) ?? 3.9))
  );
  const minOrder = roundToCents(
    Math.max(0, Math.min(120, Number(input.minimumDirectOrderAud) ?? 20))
  );

  const cleanUrl = input.directOrderUrl?.trim()
    ? input.directOrderUrl.trim()
    : `https://direct.bottomup.com.au/${existingVenue.slug}`;

  const cleanPromo = input.directPromoNote?.trim()
    ? input.directPromoNote.trim()
    : `0% Menu Markup · $0 Pickup or $${flatFee.toFixed(
        2
      )} Flat Kitchen Courier`;

  const updatedRestaurant: Restaurant = {
    ...existingVenue,
    directOrderAvailable: Boolean(input.directOrderAvailable),
    directDeliveryFlatFeeAud: flatFee,
    minimumDirectOrderAud: minOrder,
    directOrderUrl: cleanUrl,
    directPromoNote: cleanPromo,
  };

  // Synchronize BottomUp Direct entries in partnerListings for all dishes of this restaurant
  const nonDirectOrOtherVenueListings = db.partnerListings.filter(
    (pl) =>
      !(
        pl.restaurantId === updatedRestaurant.id &&
        pl.platform === "BottomUp Direct"
      )
  );

  const newVenueDirectListings: PartnerListing[] = [];
  if (updatedRestaurant.directOrderAvailable) {
    const venueDishes = db.menuItems.filter(
      (m) => m.restaurantId === updatedRestaurant.id
    );
    for (const item of venueDishes) {
      newVenueDirectListings.push({
        id: `pl-${item.id}-direct`,
        menuItemId: item.id,
        restaurantId: updatedRestaurant.id,
        platform: "BottomUp Direct",
        listedPriceAud: item.basePriceAud,
        serviceFeePct: 0,
        deliveryFeeAud: updatedRestaurant.directDeliveryFlatFeeAud,
        smallOrderFeeAud: 2.5,
        minBasketAud: updatedRestaurant.minimumDirectOrderAud,
        estimatedEtaMinutes: updatedRestaurant.prepTimeMinutes,
        deepLinkUrl: `${cleanUrl}?item=${item.id}`,
        promoNote: cleanPromo,
      });
    }
  }

  const nextRestaurants = [...db.restaurants];
  nextRestaurants[rIdx] = updatedRestaurant;
  const nextPartnerListings = [
    ...newVenueDirectListings,
    ...nonDirectOrOtherVenueListings,
  ];

  await writeLocalJsonDb({
    ...db,
    restaurants: nextRestaurants,
    partnerListings: nextPartnerListings,
  });

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase
          .from("restaurants")
          .update({
            direct_order_available: updatedRestaurant.directOrderAvailable,
            direct_delivery_flat_fee_aud:
              updatedRestaurant.directDeliveryFlatFeeAud,
            minimum_direct_order_aud: updatedRestaurant.minimumDirectOrderAud,
            direct_order_url: updatedRestaurant.directOrderUrl ?? null,
            direct_promo_note: updatedRestaurant.directPromoNote ?? null,
          })
          .eq("id", updatedRestaurant.id);

        if (updatedRestaurant.directOrderAvailable) {
          await supabase.from("partner_listings").upsert(
            newVenueDirectListings.map((pl) => ({
              id: pl.id,
              menu_item_id: pl.menuItemId,
              restaurant_id: pl.restaurantId,
              platform: pl.platform,
              listed_price_aud: pl.listedPriceAud,
              service_fee_pct: pl.serviceFeePct,
              delivery_fee_aud: pl.deliveryFeeAud,
              small_order_fee_aud: pl.smallOrderFeeAud,
              min_basket_aud: pl.minBasketAud,
              estimated_eta_minutes: pl.estimatedEtaMinutes,
              deep_link_url: pl.deepLinkUrl,
              promo_note: pl.promoNote ?? null,
            }))
          );
        } else {
          await supabase
            .from("partner_listings")
            .delete()
            .eq("restaurant_id", updatedRestaurant.id)
            .eq("platform", "BottomUp Direct");
        }
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return {
    updatedRestaurant,
    partnerListings: nextPartnerListings,
  };
}

export async function launchWinBackCampaign(
  input: LaunchWinBackInput
): Promise<LaunchWinBackResult> {
  const db = await readLocalJsonDb();

  const venue = db.restaurants.find((r) => r.id === input.restaurantId);
  if (!venue) {
    throw new Error("Restaurant not found.");
  }

  const itemIdx = db.menuItems.findIndex(
    (m) => m.id === input.menuItemId && m.restaurantId === venue.id
  );
  if (itemIdx === -1) {
    throw new Error("Menu item not found for this restaurant.");
  }

  const changelog = input.recipeUpdateChangelog.trim();
  if (changelog.length < 10) {
    throw new Error(
      "Please enter a meaningful Chef Recipe Upgrade Changelog (10+ characters)."
    );
  }

  const cleanPromoCode = input.promoCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  if (cleanPromoCode.length < 3) {
    throw new Error("Please enter a valid voucher code (3+ characters).");
  }

  const voucherType =
    input.voucherType === "fixed_aud" ? "fixed_aud" : "percentage";

  const rawVal = Number(input.voucherValue);
  const voucherValue =
    voucherType === "percentage"
      ? Math.max(5, Math.min(50, Math.round(rawVal || 25)))
      : roundToCents(Math.max(2, Math.min(30, rawVal || 8)));

  const nowIso = new Date().toISOString();
  const targetItem = db.menuItems[itemIdx];

  const updatedMenuItem = {
    ...targetItem,
    recipeUpdatedAt: nowIso,
    recipeUpdateChangelog: changelog,
  };

  // Count < 4★ reviews for this dish and scale to realistic diner cohort size
  const lowRatedReviewsCount = db.dishReviews.filter(
    (r) => r.menuItemId === targetItem.id && r.rating < 4
  ).length;
  const targetedReviewerCount = Math.max(14, lowRatedReviewsCount * 9 + 6);

  // Resolve matching diagnostic alerts for this dish
  let linkedAlertId: string | undefined;
  const nextDiagnosticAlerts = db.diagnosticAlerts.map((alert) => {
    if (
      alert.restaurantId === venue.id &&
      alert.menuItemId === targetItem.id &&
      alert.severity !== "opportunity"
    ) {
      linkedAlertId = alert.id;
      return {
        ...alert,
        status: "resolved" as const,
        resolved: true,
        acknowledgedAt: alert.acknowledgedAt ?? nowIso,
        resolvedAt: nowIso,
      };
    }
    return alert;
  });

  const offerBadge =
    voucherType === "percentage"
      ? `${voucherValue}% Off`
      : `$${voucherValue.toFixed(2)} Off`;

  const campaignTitle =
    input.title?.trim() ||
    `Chef Upgraded ${targetItem.name} — ${offerBadge} Re-Taste Invite`;

  const equivalentDiscountPct =
    voucherType === "percentage"
      ? voucherValue
      : Math.min(
          50,
          Math.max(
            5,
            Math.round((voucherValue / Math.max(1, targetItem.basePriceAud)) * 100)
          )
        );

  const newCampaign: WinBackCampaign = {
    id: `wb-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 5)}`,
    restaurantId: venue.id,
    menuItemId: targetItem.id,
    diagnosticAlertId: linkedAlertId,
    title: campaignTitle,
    chefNote: changelog,
    voucherType,
    voucherValue,
    discountPct: equivalentDiscountPct,
    promoCode: cleanPromoCode,
    targetCohortDescription: `${venue.suburb} & <= 5km ${venue.city} diners who rated ${targetItem.name} < 4★`,
    targetedReviewerCount,
    redemptionsCount: 0,
    status: "active",
    launchedAt: nowIso,
  };

  const nextMenuItems = [...db.menuItems];
  nextMenuItems[itemIdx] = updatedMenuItem;

  // Replace any older active win-back on the exact same dish with completed status so the newest offer shines
  const priorCampaigns = db.winBackCampaigns.map((c) =>
    c.menuItemId === targetItem.id && c.status === "active"
      ? { ...c, status: "completed" as const }
      : c
  );

  await writeLocalJsonDb({
    ...db,
    menuItems: nextMenuItems,
    diagnosticAlerts: nextDiagnosticAlerts,
    winBackCampaigns: [newCampaign, ...priorCampaigns],
  });

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase
          .from("menu_items")
          .update({
            recipe_updated_at: updatedMenuItem.recipeUpdatedAt,
            recipe_update_changelog: updatedMenuItem.recipeUpdateChangelog,
          })
          .eq("id", updatedMenuItem.id);

        await supabase.from("win_back_campaigns").insert({
          id: newCampaign.id,
          restaurant_id: newCampaign.restaurantId,
          menu_item_id: newCampaign.menuItemId,
          diagnostic_alert_id: newCampaign.diagnosticAlertId ?? null,
          title: newCampaign.title,
          chef_note: newCampaign.chefNote,
          voucher_type: newCampaign.voucherType,
          voucher_value: newCampaign.voucherValue,
          discount_pct: newCampaign.discountPct,
          promo_code: newCampaign.promoCode,
          target_cohort_description: newCampaign.targetCohortDescription,
          targeted_reviewer_count: newCampaign.targetedReviewerCount,
          redemptions_count: newCampaign.redemptionsCount,
          status: newCampaign.status,
          launched_at: newCampaign.launchedAt,
        });
      } catch {
        // Local persistence already succeeded
      }
    }
  }

  return {
    campaign: newCampaign,
    updatedMenuItem,
    diagnosticAlerts: nextDiagnosticAlerts,
  };
}

export async function resetDemoState(): Promise<BottomUpDatabase> {
  return resetLocalJsonDb();
}
