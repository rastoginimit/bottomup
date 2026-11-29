import "server-only";
import {
  ALL_PLATFORMS,
  computeVenuePlatformLeg,
} from "@/lib/cart-optimizer";
import {
  computeParadoxMetrics,
  haversineDistanceKm,
  recalculateMenuItemAggregates,
  roundToCents,
  roundToOneDecimal,
} from "@/lib/domain-math";
import { parseRecipeVideoUrl } from "@/lib/recipe-utils";
import {
  ValidationError,
  validateDirectStorefrontUrl,
} from "@/lib/security";
import {
  readLocalJsonDb,
  resetLocalJsonDb,
  writeLocalJsonDb,
} from "@/lib/db/json-store";
import {
  SEED_APP_USERS,
  SEED_MENU_ITEMS,
  SEED_RESTAURANTS,
} from "@/lib/db/seed";
import {
  getPublicSupabaseClient,
  getServiceSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/db/supabase-client";
import {
  AppUser,
  AustralianCity,
  BottomUpDatabase,
  CartItem,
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
  PublicSessionUser,
  RecipeFormatBadge,
  RecipeVideo,
  Restaurant,
  UpdateDiagnosticAlertInput,
  UpdateDirectConfigInput,
  UpdateDirectConfigResult,
  UserRole,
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
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return `@${slug || "local_diner"}`;
}

function validateScore(score: number, label: string): number {
  if (!Number.isFinite(score) || score < 1 || score > 5) {
    throw new ValidationError(
      `${label} must be an integer between 1 and 5.`,
      400
    );
  }
  return Math.round(score);
}

export async function getDatabaseSnapshot(): Promise<BottomUpDatabase> {
  if (isSupabaseConfigured()) {
    const supabase = getPublicSupabaseClient() ?? getServiceSupabaseClient();
    const serviceSupabase = getServiceSupabaseClient();
    if (supabase) {
      try {
        const emptyPrivateRes = Promise.resolve({ data: null, error: null });
        const [
          restaurantsRes,
          itemsRes,
          reviewsRes,
          recipesRes,
          partnersRes,
          alertsRes,
          winBacksRes,
          directOrdersRes,
        ] = await Promise.all([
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
          supabase.from("partner_listings").select("*"),
          serviceSupabase
            ? serviceSupabase
                .from("diagnostic_alerts")
                .select("*")
                .order("created_at", { ascending: false })
            : emptyPrivateRes,
          serviceSupabase
            ? serviceSupabase
                .from("win_back_campaigns")
                .select("*")
                .order("launched_at", { ascending: false })
            : emptyPrivateRes,
          serviceSupabase
            ? serviceSupabase
                .from("direct_orders")
                .select("*")
                .order("created_at", { ascending: false })
            : emptyPrivateRes,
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
            appUsers: [],
            partnerListings:
              !partnersRes.error &&
              partnersRes.data &&
              partnersRes.data.length > 0
                ? partnersRes.data.map((pl) => ({
                    id: pl.id,
                    menuItemId: pl.menu_item_id,
                    restaurantId: pl.restaurant_id,
                    platform: pl.platform,
                    listedPriceAud: Number(pl.listed_price_aud),
                    serviceFeePct: Number(pl.service_fee_pct),
                    deliveryFeeAud: Number(pl.delivery_fee_aud),
                    smallOrderFeeAud: Number(pl.small_order_fee_aud),
                    minBasketAud: Number(pl.min_basket_aud),
                    estimatedEtaMinutes: Number(pl.estimated_eta_minutes),
                    deepLinkUrl: pl.deep_link_url,
                    promoNote: pl.promo_note ?? undefined,
                  }))
                : localFallback.partnerListings,
            diagnosticAlerts:
              !alertsRes.error && alertsRes.data && alertsRes.data.length > 0
                ? alertsRes.data.map((al) => ({
                    id: al.id,
                    restaurantId: al.restaurant_id,
                    menuItemId: al.menu_item_id,
                    severity: al.severity,
                    status: al.status,
                    title: al.title,
                    paradoxDelta: Number(al.paradox_delta),
                    peerBenchmarkRating5km: Number(
                      al.peer_benchmark_rating_5km
                    ),
                    peerCount5km: Number(al.peer_count_5km),
                    topComplaintTags: al.top_complaint_tags ?? [],
                    rootCauseHypothesis: al.root_cause_hypothesis,
                    recommendedFix: al.recommended_fix,
                    estimatedMonthlyRevenueAtRiskAud: Number(
                      al.estimated_monthly_revenue_at_risk_aud
                    ),
                    resolved: Boolean(al.resolved),
                    acknowledgedAt: al.acknowledged_at ?? undefined,
                    resolvedAt: al.resolved_at ?? undefined,
                    createdAt: al.created_at,
                  }))
                : localFallback.diagnosticAlerts,
            winBackCampaigns:
              !winBacksRes.error &&
              winBacksRes.data &&
              winBacksRes.data.length > 0
                ? winBacksRes.data.map((wb) => ({
                    id: wb.id,
                    restaurantId: wb.restaurant_id,
                    menuItemId: wb.menu_item_id,
                    diagnosticAlertId: wb.diagnostic_alert_id ?? undefined,
                    title: wb.title,
                    chefNote: wb.chef_note,
                    voucherType: wb.voucher_type,
                    voucherValue: Number(wb.voucher_value),
                    discountPct: Number(wb.discount_pct),
                    promoCode: wb.promo_code,
                    targetCohortDescription: wb.target_cohort_description,
                    targetedReviewerCount: Number(wb.targeted_reviewer_count),
                    redemptionsCount: Number(wb.redemptions_count),
                    status: wb.status,
                    launchedAt: wb.launched_at,
                  }))
                : localFallback.winBackCampaigns,
            directOrders:
              !directOrdersRes.error &&
              directOrdersRes.data &&
              directOrdersRes.data.length > 0
                ? directOrdersRes.data.map((ord) => ({
                    id: ord.id,
                    restaurantId: ord.restaurant_id,
                    customerName: ord.customer_name,
                    fulfillmentType: ord.fulfillment_type,
                    items: ord.items ?? [],
                    subtotalAud: Number(ord.subtotal_aud),
                    feeAud: Number(ord.fee_aud),
                    totalAud: Number(ord.total_aud),
                    savedVsAggregatorAud: Number(ord.saved_vs_aggregator_aud),
                    createdAt: ord.created_at,
                  }))
                : localFallback.directOrders,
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
            restaurants: restaurantsRes.data.map((r) => {
              const seedR = SEED_RESTAURANTS.find((sr) => sr.id === r.id);
              const rawRadius = r.direct_delivery_radius_km;
              const directDeliveryRadiusKm =
                rawRadius !== undefined && rawRadius !== null
                  ? Number(rawRadius)
                  : seedR?.directDeliveryRadiusKm ?? 10;
              return {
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
                heroImageUrl: r.hero_image_url ?? seedR?.heroImageUrl ?? undefined,
                signatureStory: r.signature_story,
                directOrderAvailable: Boolean(r.direct_order_available),
                prepTimeMinutes: Number(r.prep_time_minutes),
                minimumDirectOrderAud: Number(r.minimum_direct_order_aud),
                directDeliveryFlatFeeAud: Number(r.direct_delivery_flat_fee_aud),
                directDeliveryRadiusKm,
                directOrderUrl: r.direct_order_url ?? undefined,
                directPromoNote: r.direct_promo_note ?? undefined,
                abn: r.abn,
              };
            }),
            menuItems: itemsRes.data.map((m) => {
              const seedM = SEED_MENU_ITEMS.find((sm) => sm.id === m.id);
              return {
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
                isFeatured:
                  m.is_featured !== undefined && m.is_featured !== null
                    ? Boolean(m.is_featured)
                    : Boolean(seedM?.isFeatured),
                prepTimeMinutes: Number(m.prep_time_minutes),
                plateIllustration: m.plate_illustration,
                imageUrl: m.image_url ?? seedM?.imageUrl ?? undefined,
                recipeUpdatedAt: m.recipe_updated_at ?? undefined,
                recipeUpdateChangelog: m.recipe_update_changelog ?? undefined,
              };
            }),
            dishReviews: reviewsRes.data.map((rev) => ({
              id: rev.id,
              menuItemId: rev.menu_item_id,
              restaurantId: rev.restaurant_id,
              reviewerUserId: rev.reviewer_user_id ?? null,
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

  const localDb = await readLocalJsonDb();
  return {
    ...localDb,
    appUsers: [],
  };
}

function isMissingAppUsersTableError(error: {
  code?: string;
  message?: string;
  details?: string | null;
}): boolean {
  const code = String(error.code ?? "").toUpperCase();
  const msg = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "PGRST204" ||
    (msg.includes("app_users") &&
      (msg.includes("does not exist") ||
        msg.includes("could not find") ||
        msg.includes("schema cache")))
  );
}

function mapSupabaseAppUserRow(row: Record<string, unknown>): AppUser | null {
  const role: UserRole =
    row.role === "restaurant_owner" ? "restaurant_owner" : "diner";
  const homeCity: AustralianCity =
    row.home_city === "Melbourne" ? "Melbourne" : "Sydney";
  const managedRestaurantId =
    typeof row.managed_restaurant_id === "string" &&
    row.managed_restaurant_id.length > 0
      ? row.managed_restaurant_id
      : null;

  if (
    typeof row.id !== "string" ||
    typeof row.username !== "string" ||
    typeof row.password_hash !== "string"
  ) {
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    email:
      typeof row.email === "string"
        ? row.email
        : `${row.username}@bottomup.com.au`,
    displayName:
      typeof row.display_name === "string" ? row.display_name : row.username,
    handle:
      typeof row.handle === "string" ? row.handle : `@${row.username}`,
    avatarInitials:
      typeof row.avatar_initials === "string"
        ? row.avatar_initials
        : makeInitials(String(row.display_name ?? row.username)),
    passwordHash: row.password_hash,
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
    role,
    homeCity,
    managedRestaurantId,
    bio: typeof row.bio === "string" ? row.bio : undefined,
    createdAt:
      typeof row.created_at === "string"
        ? row.created_at
        : new Date().toISOString(),
  };
}

/**
 * Authoritative single-query AppUser lookup against Supabase `app_users` when
 * `serviceSupabase` is configured (treating `null` as authoritative when the table exists!),
 * falling back to local JSON / `SEED_APP_USERS` ONLY when `serviceSupabase` is
 * unconfigured or migration `002` has not been applied yet.
 */
export async function findAppUserByIdentifier(
  identifier: string
): Promise<AppUser | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean || !/^[a-z0-9_.@-]{2,160}$/.test(clean)) {
    return null;
  }

  if (isSupabaseConfigured()) {
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      let queryResult: {
        data: unknown;
        error: { code?: string; message?: string; details?: string | null } | null;
      };

      if (clean.includes("@") && !clean.startsWith("@")) {
        queryResult = await serviceSupabase
          .from("app_users")
          .select("*")
          .eq("email", clean)
          .maybeSingle();
      } else if (clean.startsWith("@")) {
        queryResult = await serviceSupabase
          .from("app_users")
          .select("*")
          .eq("handle", clean)
          .maybeSingle();
      } else {
        queryResult = await serviceSupabase
          .from("app_users")
          .select("*")
          .or(`username.eq.${clean},handle.eq.@${clean},id.eq.${clean}`)
          .maybeSingle();
      }

      if (!queryResult.error) {
        // Authoritative result from `public.app_users` (never bypassed by seed fallback)
        if (!queryResult.data) {
          return null;
        }
        return mapSupabaseAppUserRow(
          queryResult.data as Record<string, unknown>
        );
      }

      if (!isMissingAppUsersTableError(queryResult.error)) {
        throw new ValidationError(
          "Authentication store temporarily unavailable.",
          503
        );
      }
    }
  }

  const localDb = await readLocalJsonDb();
  const pool =
    Array.isArray(localDb.appUsers) && localDb.appUsers.length > 0
      ? localDb.appUsers
      : SEED_APP_USERS;

  const handleCandidate = clean.startsWith("@") ? clean : `@${clean}`;
  return (
    pool.find(
      (u) =>
        u.username.toLowerCase() === clean ||
        u.email.toLowerCase() === clean ||
        u.handle.toLowerCase() === handleCandidate ||
        u.id.toLowerCase() === clean
    ) ??
    SEED_APP_USERS.find(
      (u) =>
        u.username.toLowerCase() === clean ||
        u.email.toLowerCase() === clean ||
        u.handle.toLowerCase() === handleCandidate ||
        u.id.toLowerCase() === clean
    ) ??
    null
  );
}

/**
 * Authoritative active-user lookup by ID used to re-verify `isActive`, `role`,
 * `managedRestaurantId`, and password-hash version (`phv`) on protected mutations.
 */
export async function findAppUserById(
  userId: string
): Promise<AppUser | null> {
  const cleanId = userId.trim();
  if (!cleanId || !/^[a-zA-Z0-9_-]{2,80}$/.test(cleanId)) {
    return null;
  }

  if (isSupabaseConfigured()) {
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      const { data, error } = await serviceSupabase
        .from("app_users")
        .select("*")
        .eq("id", cleanId)
        .maybeSingle();

      if (!error) {
        return data
          ? mapSupabaseAppUserRow(data as Record<string, unknown>)
          : null;
      }

      if (!isMissingAppUsersTableError(error)) {
        throw new ValidationError(
          "Authentication verification temporarily unavailable.",
          503
        );
      }
    }
  }

  const localDb = await readLocalJsonDb();
  return (
    localDb.appUsers.find((u) => u.id === cleanId) ??
    SEED_APP_USERS.find((u) => u.id === cleanId) ??
    null
  );
}

/**
 * Enforces strict multi-tenant & role-based data scoping before any database
 * snapshot is returned to the client (`GET /api/state`, SSR `page.tsx`, `POST /api/demo/reset`):
 * - Always strips `appUsers` (`passwordHash`) so credentials never leave the server.
 * - Guests & Diners receive `diagnosticAlerts: []`, `directOrders: []`, and ONLY active
 *   `winBackCampaigns` with private B2B cohort/redemption telemetry zeroed out.
 * - Restaurant Owners receive ONLY `diagnosticAlerts`, `directOrders`, and `winBackCampaigns`
 *   belonging to `user.managedRestaurantId`.
 */
export function scopeDatabaseSnapshotForSession(
  snapshot: BottomUpDatabase,
  sessionUser: PublicSessionUser | null
): BottomUpDatabase {
  const isOwnerWithVenue =
    sessionUser?.role === "restaurant_owner" &&
    Boolean(sessionUser.managedRestaurantId);

  return {
    ...snapshot,
    appUsers: [],
    diagnosticAlerts: isOwnerWithVenue
      ? snapshot.diagnosticAlerts.filter(
          (r) => r.restaurantId === sessionUser.managedRestaurantId
        )
      : [],
    directOrders: isOwnerWithVenue
      ? snapshot.directOrders.filter(
          (r) => r.restaurantId === sessionUser.managedRestaurantId
        )
      : [],
    winBackCampaigns: isOwnerWithVenue
      ? snapshot.winBackCampaigns.filter(
          (c) => c.restaurantId === sessionUser.managedRestaurantId
        )
      : snapshot.winBackCampaigns
          .filter((c) => c.status === "active")
          .map((c) => ({
            ...c,
            redemptionsCount: 0,
            targetedReviewerCount: 0,
            diagnosticAlertId: undefined,
          })),
    sessionUser,
  };
}

export async function getDiagnosticAlertById(
  alertId: string
): Promise<DiagnosticAlert | null> {
  if (!alertId || alertId.length > 80) {
    return null;
  }

  if (isSupabaseConfigured()) {
    const serviceClient = getServiceSupabaseClient();
    if (serviceClient) {
      try {
        const { data, error } = await serviceClient
          .from("diagnostic_alerts")
          .select("*")
          .eq("id", alertId)
          .maybeSingle();
        if (!error && data) {
          return {
            id: data.id,
            restaurantId: data.restaurant_id,
            menuItemId: data.menu_item_id,
            severity: data.severity,
            status: data.status,
            title: data.title,
            paradoxDelta: Number(data.paradox_delta),
            peerBenchmarkRating5km: Number(data.peer_benchmark_rating_5km),
            peerCount5km: Number(data.peer_count_5km),
            topComplaintTags: data.top_complaint_tags ?? [],
            rootCauseHypothesis: data.root_cause_hypothesis,
            recommendedFix: data.recommended_fix,
            estimatedMonthlyRevenueAtRiskAud: Number(
              data.estimated_monthly_revenue_at_risk_aud
            ),
            resolved: Boolean(data.resolved),
            acknowledgedAt: data.acknowledged_at ?? undefined,
            resolvedAt: data.resolved_at ?? undefined,
            createdAt: data.created_at,
          };
        }
      } catch {
        // Fall through to local JSON lookup
      }
    }
  }

  const db = await readLocalJsonDb();
  return db.diagnosticAlerts.find((a) => a.id === alertId) ?? null;
}

export async function createDishReview(
  input: CreateReviewInput
): Promise<CreateReviewResult> {
  if (!input.menuItemId || input.menuItemId.length > 80) {
    throw new ValidationError("Valid menuItemId is required.", 400);
  }

  const db = await readLocalJsonDb();

  const itemIndex = db.menuItems.findIndex((i) => i.id === input.menuItemId);
  if (itemIndex === -1) {
    throw new ValidationError("Selected dish was not found.", 404);
  }

  const targetItem = db.menuItems[itemIndex];
  const venue = db.restaurants.find((r) => r.id === targetItem.restaurantId);
  if (!venue) {
    throw new ValidationError("Parent restaurant was not found.", 404);
  }

  const rating = validateScore(input.rating, "Overall dish rating");
  const tasteScore = validateScore(input.tasteScore, "Taste score");
  const portionScore = validateScore(input.portionScore, "Portion score");
  const valueScore = validateScore(input.valueScore, "Value score");
  const spiceAccuracyScore = validateScore(
    input.spiceAccuracyScore,
    "Spice accuracy score"
  );

  const rawReviewerName = (input.reviewerName ?? "").trim();
  if (rawReviewerName.length > 80) {
    throw new ValidationError(
      "Reviewer name must be 80 characters or fewer.",
      400
    );
  }
  const reviewerName = rawReviewerName || "Local Foodie";
  const reviewerHandle = input.reviewerHandle?.trim()
    ? input.reviewerHandle.trim().slice(0, 60)
    : makeHandle(reviewerName);
  const avatarInitials = input.avatarInitials?.trim()
    ? input.avatarInitials.trim().slice(0, 4).toUpperCase()
    : makeInitials(reviewerName);
  const reviewerUserId = input.reviewerUserId ?? null;

  const comment = input.comment.trim();
  if (comment.length < 6) {
    throw new ValidationError(
      "Please share at least a short tasting note (6+ characters).",
      400
    );
  }
  if (comment.length > 1500) {
    throw new ValidationError(
      "Tasting note must be 1,500 characters or fewer.",
      400
    );
  }

  const orderedVia: OrderChannel = VALID_ORDER_CHANNELS.has(input.orderedVia)
    ? input.orderedVia
    : "Dine-In";

  const selectedTags = Array.from(
    new Set(
      (input.selectedTags ?? [])
        .slice(0, 8)
        .map((t) => String(t).trim().slice(0, 40))
        .filter((t) => t.length > 0)
    )
  ).slice(0, 5);

  const newReview: DishReview = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    menuItemId: targetItem.id,
    restaurantId: targetItem.restaurantId,
    reviewerUserId,
    reviewerName,
    reviewerHandle,
    avatarInitials,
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

  // Mirror write to Supabase strictly via server service role
  if (isSupabaseConfigured()) {
    const serviceClient = getServiceSupabaseClient();
    if (serviceClient) {
      try {
        const baseReviewRow = {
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
        };

        if (newReview.reviewerUserId) {
          const { error: insertWithUserErr } = await serviceClient
            .from("dish_reviews")
            .insert({
              ...baseReviewRow,
              reviewer_user_id: newReview.reviewerUserId,
            });
          if (insertWithUserErr) {
            // Retry cleanly without `reviewer_user_id` if migration `002` has not been run yet
            await serviceClient.from("dish_reviews").insert(baseReviewRow);
          }
        } else {
          await serviceClient.from("dish_reviews").insert(baseReviewRow);
        }

        await serviceClient
          .from("menu_items")
          .update({
            top_sentiment_tags: updatedMenuItem.topSentimentTags,
            constructive_tags: updatedMenuItem.constructiveTags,
          })
          .eq("id", updatedMenuItem.id)
          .eq("restaurant_id", targetItem.restaurantId);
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
  if (!input.restaurantId || input.restaurantId.length > 80) {
    throw new ValidationError("Valid restaurantId is required.", 400);
  }

  const rawCustomerName = input.customerName.trim();
  if (rawCustomerName.length > 80) {
    throw new ValidationError(
      "Customer name must be 80 characters or fewer.",
      400
    );
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ValidationError(
      "Please include at least 1 dish in your direct order.",
      400
    );
  }
  if (input.items.length > 25) {
    throw new ValidationError(
      "Direct orders cannot exceed 25 line entries per basket.",
      400
    );
  }

  // Enforce strict integer quantities (1..20) and merge duplicate item IDs safely
  const aggregatedQtyById = new Map<string, number>();
  for (const entry of input.items) {
    if (
      !entry ||
      typeof entry.menuItemId !== "string" ||
      entry.menuItemId.trim().length === 0 ||
      entry.menuItemId.length > 80
    ) {
      throw new ValidationError("Each order line requires a valid menuItemId.", 400);
    }
    const qty = Number(entry.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new ValidationError(
        "Each dish quantity must be a whole integer between 1 and 20.",
        400
      );
    }
    const merged = (aggregatedQtyById.get(entry.menuItemId) ?? 0) + qty;
    if (merged > 20) {
      throw new ValidationError(
        "Combined quantity for any single dish cannot exceed 20.",
        400
      );
    }
    aggregatedQtyById.set(entry.menuItemId, merged);
  }

  const validCartItems: CartItem[] = Array.from(
    aggregatedQtyById.entries()
  ).map(([menuItemId, quantity]) => ({ menuItemId, quantity }));

  let validatedDinerCoords: { lat: number; lng: number } | null = null;
  const hasDinerLat = input.dinerLat !== undefined && input.dinerLat !== null;
  const hasDinerLng = input.dinerLng !== undefined && input.dinerLng !== null;
  if (hasDinerLat || hasDinerLng) {
    const lat = Number(input.dinerLat);
    const lng = Number(input.dinerLng);
    if (
      !hasDinerLat ||
      !hasDinerLng ||
      typeof input.dinerLat === "boolean" ||
      typeof input.dinerLng === "boolean" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new ValidationError(
        "Both dinerLat (-90..90) and dinerLng (-180..180) must be valid finite numbers when provided.",
        400
      );
    }
    validatedDinerCoords = { lat, lng };
  }

  const db = await readLocalJsonDb();

  const venue = db.restaurants.find((r) => r.id === input.restaurantId);
  if (!venue) {
    throw new ValidationError("Restaurant not found.", 404);
  }

  if (!venue.directOrderAvailable) {
    throw new ValidationError(
      `${venue.name} has not enabled BottomUp Direct ordering yet.`,
      400
    );
  }

  if (input.fulfillmentMode === "Delivery" && validatedDinerCoords) {
    const maxDirectRadiusKm = venue.directDeliveryRadiusKm ?? 10;
    const distanceKm = haversineDistanceKm(
      validatedDinerCoords.lat,
      validatedDinerCoords.lng,
      venue.lat,
      venue.lng
    );
    if (distanceKm > maxDirectRadiusKm) {
      throw new ValidationError(
        `Outside ${maxDirectRadiusKm}km venue delivery zone (${distanceKm.toFixed(
          1
        )}km away) — Switch to Pickup or Partner App.`,
        400
      );
    }
  }

  const menuItemMap = new Map(db.menuItems.map((m) => [m.id, m]));
  for (const ci of validCartItems) {
    const item = menuItemMap.get(ci.menuItemId);
    if (!item || item.restaurantId !== venue.id) {
      throw new ValidationError(
        `Dish "${ci.menuItemId}" does not belong to ${venue.name}.`,
        400
      );
    }
  }

  const venueListings = db.partnerListings.filter(
    (l) => l.restaurantId === venue.id
  );

  const directLeg = computeVenuePlatformLeg(
    venue,
    validCartItems,
    menuItemMap,
    venueListings,
    "BottomUp Direct",
    input.fulfillmentMode,
    false,
    validatedDinerCoords
  );

  if (!directLeg) {
    throw new ValidationError(
      "Unable to price items for BottomUp Direct on this restaurant.",
      400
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
    appTotals.length > 0 ? Math.max(...appTotals) : directLeg.legTotalAud;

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
    customerName: rawCustomerName || "Local Diner",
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
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      try {
        await serviceSupabase.from("direct_orders").insert({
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
  if (!input.videoUrl || input.videoUrl.length > 512) {
    throw new ValidationError("Video URL must be between 1 and 512 characters.", 400);
  }

  const parsedUrl = parseRecipeVideoUrl(input.videoUrl);
  if (!parsedUrl.valid) {
    throw new ValidationError(parsedUrl.error || "Invalid video URL.", 400);
  }

  const title = input.title.trim();
  if (title.length < 5 || title.length > 160) {
    throw new ValidationError(
      "Recipe title must be between 5 and 160 characters.",
      400
    );
  }

  const rawCreatorName = input.creatorName.trim();
  if (rawCreatorName.length > 80) {
    throw new ValidationError("Creator name must be 80 characters or fewer.", 400);
  }

  if (input.hookLine.trim().length > 300) {
    throw new ValidationError("Hook line must be 300 characters or fewer.", 400);
  }
  if (input.australianGrocerTip.trim().length > 400) {
    throw new ValidationError(
      "Australian grocer tip must be 400 characters or fewer.",
      400
    );
  }
  if (input.chefSecretTip.trim().length > 400) {
    throw new ValidationError(
      "Chef secret tip must be 400 characters or fewer.",
      400
    );
  }

  if (!Array.isArray(input.ingredients) || input.ingredients.length > 30) {
    throw new ValidationError(
      "Ingredients list must contain between 1 and 30 items.",
      400
    );
  }
  if (!Array.isArray(input.steps) || input.steps.length > 20) {
    throw new ValidationError("Method steps cannot exceed 20 steps.", 400);
  }

  const db = await readLocalJsonDb();

  const slug = input.canonicalDishSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 60) || "daal-makhni";
  const matchedItem = db.menuItems.find((m) => m.canonicalDishSlug === slug);
  const canonicalDishName =
    input.canonicalDishName?.trim().slice(0, 80) ||
    matchedItem?.canonicalDishName ||
    slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const creatorName = rawCreatorName || "Aussie Foodie Creator";
  const creatorHandle = input.creatorHandle?.trim()
    ? (input.creatorHandle.trim().startsWith("@")
        ? input.creatorHandle.trim()
        : `@${input.creatorHandle.trim()}`
      ).slice(0, 50)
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
    Math.max(
      1,
      Math.min(45, Number(input.estimatedHomeCostPerServeAud) || 5.5)
    )
  );

  const cleanIngredients = input.ingredients
    .slice(0, 30)
    .map((ing) => ({
      item: String(ing?.item ?? "").trim().slice(0, 120),
      amount: String(ing?.amount ?? "").trim().slice(0, 60) || "to taste",
      essential: Boolean(ing?.essential ?? true),
    }))
    .filter((ing) => ing.item.length > 0);

  if (cleanIngredients.length === 0) {
    throw new ValidationError("Please include at least 1 ingredient.", 400);
  }

  const cleanSteps = input.steps
    .slice(0, 20)
    .map((s) => String(s ?? "").trim().slice(0, 500))
    .filter((s) => s.length > 0);

  const chefSecretTip =
    input.chefSecretTip.trim() ||
    "Balance acid, salt, and heat right before plating.";

  const durationSeconds = formatBadge === "Full Masterclass" ? 540 : 58;

  // Disallow "Chef" impersonation on community diner submissions
  const safeCreatorType: "Home Cook" | "Foodie Creator" =
    input.creatorType === "Foodie Creator" ? "Foodie Creator" : "Home Cook";

  const newRecipe: RecipeVideo = {
    id: `vid-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    canonicalDishSlug: slug,
    canonicalDishName,
    creatorName,
    creatorHandle,
    creatorRole: `${safeCreatorType} · Verified Diner`,
    creatorType: safeCreatorType,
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
    hookLine: input.hookLine.trim() || chefSecretTip,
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
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      try {
        await serviceSupabase.from("recipe_videos").insert({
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
  if (!recipeId || recipeId.length > 80) {
    throw new ValidationError("Valid recipeId is required.", 400);
  }

  const db = await readLocalJsonDb();
  const idx = db.recipeVideos.findIndex((v) => v.id === recipeId);
  if (idx === -1) {
    throw new ValidationError("Recipe video not found.", 404);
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
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      try {
        await serviceSupabase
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
    throw new ValidationError("Invalid alert status.", 400);
  }
  if (!input.alertId || input.alertId.length > 80) {
    throw new ValidationError("Valid alertId is required.", 400);
  }

  const db = await readLocalJsonDb();
  const idx = db.diagnosticAlerts.findIndex((a) => a.id === input.alertId);
  if (idx === -1) {
    throw new ValidationError("Diagnostic alert not found.", 404);
  }

  const prev = db.diagnosticAlerts[idx];
  if (input.restaurantId && prev.restaurantId !== input.restaurantId) {
    throw new ValidationError("Diagnostic alert not found.", 404);
  }

  const nowIso = new Date().toISOString();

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
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      try {
        await serviceSupabase
          .from("diagnostic_alerts")
          .update({
            status: updated.status,
            resolved: updated.resolved,
            acknowledged_at: updated.acknowledgedAt ?? null,
            resolved_at: updated.resolvedAt ?? null,
          })
          .eq("id", updated.id)
          .eq("restaurant_id", updated.restaurantId);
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
  if (!input.restaurantId || input.restaurantId.length > 80) {
    throw new ValidationError("Valid restaurantId is required.", 400);
  }

  const db = await readLocalJsonDb();
  const rIdx = db.restaurants.findIndex((r) => r.id === input.restaurantId);
  if (rIdx === -1) {
    throw new ValidationError("Restaurant not found.", 404);
  }

  const rawFlatFee = Number(input.directDeliveryFlatFeeAud);
  if (!Number.isFinite(rawFlatFee) || rawFlatFee < 0 || rawFlatFee > 19.9) {
    throw new ValidationError(
      "Flat delivery fee must be a valid number between $0.00 and $19.90 AUD.",
      400
    );
  }
  const flatFee = roundToCents(rawFlatFee);

  const rawMinOrder = Number(input.minimumDirectOrderAud);
  if (!Number.isFinite(rawMinOrder) || rawMinOrder < 0 || rawMinOrder > 120) {
    throw new ValidationError(
      "Minimum direct basket must be a valid number between $0 and $120 AUD.",
      400
    );
  }
  const minOrder = roundToCents(rawMinOrder);

  const existingVenue = db.restaurants[rIdx];
  const rawRadius =
    input.directDeliveryRadiusKm !== undefined
      ? Number(input.directDeliveryRadiusKm)
      : existingVenue.directDeliveryRadiusKm ?? 10;
  if (!Number.isFinite(rawRadius) || rawRadius < 1 || rawRadius > 30) {
    throw new ValidationError(
      "Max direct delivery radius must be a valid number between 1 and 30 km.",
      400
    );
  }
  const directDeliveryRadiusKm = roundToOneDecimal(rawRadius);

  const candidateUrl = input.directOrderUrl?.trim()
    ? input.directOrderUrl.trim()
    : `https://direct.bottomup.com.au/${existingVenue.slug}`;
  const cleanUrl = validateDirectStorefrontUrl(candidateUrl);

  const rawPromo = input.directPromoNote?.trim() ?? "";
  if (rawPromo.length > 180) {
    throw new ValidationError(
      "Direct promo note must be 180 characters or fewer.",
      400
    );
  }

  const cleanPromo = rawPromo
    ? rawPromo
    : `0% Menu Markup · $0 Pickup or $${flatFee.toFixed(
        2
      )} Flat Kitchen Courier`;

  const updatedRestaurant: Restaurant = {
    ...existingVenue,
    directOrderAvailable: Boolean(input.directOrderAvailable),
    directDeliveryFlatFeeAud: flatFee,
    minimumDirectOrderAud: minOrder,
    directDeliveryRadiusKm,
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
      const deepLink = new URL(cleanUrl);
      deepLink.searchParams.set("item", item.id);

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
        deepLinkUrl: deepLink.toString(),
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
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      try {
        const baseUpdate = {
          direct_order_available: updatedRestaurant.directOrderAvailable,
          direct_delivery_flat_fee_aud:
            updatedRestaurant.directDeliveryFlatFeeAud,
          minimum_direct_order_aud: updatedRestaurant.minimumDirectOrderAud,
          direct_order_url: updatedRestaurant.directOrderUrl ?? null,
          direct_promo_note: updatedRestaurant.directPromoNote ?? null,
        };
        const { error: updateWithRadiusErr } = await serviceSupabase
          .from("restaurants")
          .update({
            ...baseUpdate,
            direct_delivery_radius_km: updatedRestaurant.directDeliveryRadiusKm,
          })
          .eq("id", updatedRestaurant.id);

        if (updateWithRadiusErr) {
          // Retry cleanly if migration `003` has not been applied on remote DB yet
          await serviceSupabase
            .from("restaurants")
            .update(baseUpdate)
            .eq("id", updatedRestaurant.id);
        }

        if (updatedRestaurant.directOrderAvailable) {
          await serviceSupabase.from("partner_listings").upsert(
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
          await serviceSupabase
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
  if (!input.restaurantId || input.restaurantId.length > 80) {
    throw new ValidationError("Valid restaurantId is required.", 400);
  }
  if (!input.menuItemId || input.menuItemId.length > 80) {
    throw new ValidationError("Valid menuItemId is required.", 400);
  }

  const db = await readLocalJsonDb();

  const venue = db.restaurants.find((r) => r.id === input.restaurantId);
  if (!venue) {
    throw new ValidationError("Restaurant not found.", 404);
  }

  const rawItemIdx = db.menuItems.findIndex((m) => m.id === input.menuItemId);
  if (rawItemIdx === -1) {
    throw new ValidationError("Menu item not found.", 404);
  }
  if (db.menuItems[rawItemIdx].restaurantId !== venue.id) {
    throw new ValidationError(
      "Forbidden: Selected menu item belongs to a different restaurant.",
      403
    );
  }
  const itemIdx = rawItemIdx;

  const changelog = input.recipeUpdateChangelog.trim();
  if (changelog.length < 10) {
    throw new ValidationError(
      "Please enter a meaningful Chef Recipe Upgrade Changelog (10+ characters).",
      400
    );
  }
  if (changelog.length > 600) {
    throw new ValidationError(
      "Chef Recipe Upgrade Changelog must be 600 characters or fewer.",
      400
    );
  }

  if (input.title && input.title.trim().length > 180) {
    throw new ValidationError(
      "Campaign headline must be 180 characters or fewer.",
      400
    );
  }

  const cleanPromoCode = input.promoCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  if (cleanPromoCode.length < 3 || cleanPromoCode.length > 24) {
    throw new ValidationError(
      "Please enter a valid voucher code (3–24 alphanumeric characters).",
      400
    );
  }

  const voucherType =
    input.voucherType === "fixed_aud" ? "fixed_aud" : "percentage";

  const rawVal = Number(input.voucherValue);
  if (!Number.isFinite(rawVal)) {
    throw new ValidationError("Voucher value must be a valid number.", 400);
  }

  if (voucherType === "percentage" && (rawVal < 5 || rawVal > 50)) {
    throw new ValidationError(
      "Percentage voucher discount must be between 5% and 50%.",
      400
    );
  }
  if (voucherType === "fixed_aud" && (rawVal < 2 || rawVal > 30)) {
    throw new ValidationError(
      "Fixed AUD voucher discount must be between $2.00 and $30.00 AUD.",
      400
    );
  }

  const voucherValue =
    voucherType === "percentage" ? Math.round(rawVal) : roundToCents(rawVal);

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
            Math.round(
              (voucherValue / Math.max(1, targetItem.basePriceAud)) * 100
            )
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
    const serviceSupabase = getServiceSupabaseClient();
    if (serviceSupabase) {
      try {
        await serviceSupabase
          .from("menu_items")
          .update({
            recipe_updated_at: updatedMenuItem.recipeUpdatedAt,
            recipe_update_changelog: updatedMenuItem.recipeUpdateChangelog,
          })
          .eq("id", updatedMenuItem.id)
          .eq("restaurant_id", venue.id);

        await serviceSupabase
          .from("diagnostic_alerts")
          .update({
            status: "resolved",
            resolved: true,
            acknowledged_at: nowIso,
            resolved_at: nowIso,
          })
          .eq("restaurant_id", venue.id)
          .eq("menu_item_id", targetItem.id)
          .neq("severity", "opportunity");

        await serviceSupabase
          .from("win_back_campaigns")
          .update({ status: "completed" })
          .eq("restaurant_id", venue.id)
          .eq("menu_item_id", targetItem.id)
          .eq("status", "active");

        await serviceSupabase.from("win_back_campaigns").insert({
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
    diagnosticAlerts: nextDiagnosticAlerts.filter(
      (alert) => alert.restaurantId === venue.id
    ),
  };
}

export async function resetDemoState(): Promise<BottomUpDatabase> {
  const fresh = await resetLocalJsonDb();
  return {
    ...fresh,
    appUsers: [],
  };
}
