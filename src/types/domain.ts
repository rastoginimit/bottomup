export type AustralianCity = "Sydney" | "Melbourne";
export type CityFilter = "All Australia" | AustralianCity;
export type AustralianState = "NSW" | "VIC";

export interface DinerCoords {
  lat: number;
  lng: number;
  label: string;
  source: "gps" | "preset";
}

export interface DinerLocationState {
  mode: "all" | "city" | "nearby";
  city: "All" | "Sydney" | "Melbourne";
  coords: DinerCoords | null;
  radiusKm: number;
}

export type UserRole = "diner" | "restaurant_owner";

export interface PublicSessionUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  handle: string;
  avatarInitials: string;
  role: UserRole;
  homeCity: AustralianCity;
  managedRestaurantId: string | null;
  bio?: string;
}

export interface AppUser extends PublicSessionUser {
  passwordHash: string;
  isActive?: boolean;
  createdAt: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface AuthSessionResponse {
  ok: boolean;
  authenticated: boolean;
  user: PublicSessionUser | null;
}

export type DietaryTag =
  | "Vegetarian"
  | "Vegan"
  | "Gluten-Free"
  | "Halal"
  | "Dairy-Free"
  | "Nut-Free";

export type MenuCategory =
  | "Starters"
  | "Signature Mains"
  | "Curries & Bowls"
  | "Breads & Sides"
  | "Desserts & Drinks";

export type SpiceLevel = 0 | 1 | 2 | 3;

export type OrderChannel =
  | "Dine-In"
  | "Direct Pickup"
  | "BottomUp Direct"
  | "UberEats"
  | "DoorDash"
  | "Menulog";

export type PartnerPlatform =
  | "BottomUp Direct"
  | "UberEats"
  | "DoorDash"
  | "Menulog";

export type FulfillmentMode = "Delivery" | "Pickup";

export type PlateIllustration =
  | "daal-makhni"
  | "butter-chicken"
  | "curry-laksa"
  | "chicken-parmigiana"
  | "birria-tacos"
  | "garlic-cheese-naan"
  | "paneer-tikka"
  | "char-kway-teow"
  | "lamb-curry"
  | "street-snacks";

export type ParadoxBadgeType =
  | "hidden-gem"
  | "standout"
  | "overhyped-trap"
  | "consistent";

export interface ParadoxMetrics {
  dishRating: number;
  venueRating: number;
  delta: number;
  absDelta: number;
  badgeType: ParadoxBadgeType;
  badgeLabel: string;
  shortDeltaText: string;
  explanation: string;
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  suburb: string;
  city: AustralianCity;
  state: AustralianState;
  postcode: string;
  address: string;
  lat: number;
  lng: number;
  cuisineTypes: string[];
  venueRating: number;
  venueReviewCount: number;
  priceTier: 1 | 2 | 3 | 4;
  heroGradient: string;
  heroImageUrl?: string;
  signatureStory: string;
  directOrderAvailable: boolean;
  prepTimeMinutes: number;
  minimumDirectOrderAud: number;
  directDeliveryFlatFeeAud: number;
  directDeliveryRadiusKm: number;
  directOrderUrl?: string;
  directPromoNote?: string;
  abn: string;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  canonicalDishSlug: string;
  canonicalDishName: string;
  name: string;
  description: string;
  category: MenuCategory;
  basePriceAud: number;
  dishRating: number;
  reviewCount: number;
  tasteAvg: number;
  portionAvg: number;
  valueAvg: number;
  spiceAccuracyAvg: number;
  spiceLevel: SpiceLevel;
  dietaryTags: DietaryTag[];
  topSentimentTags: string[];
  constructiveTags: string[];
  isAvailable: boolean;
  isFeatured?: boolean;
  prepTimeMinutes: number;
  plateIllustration: PlateIllustration;
  imageUrl?: string;
  recipeUpdatedAt?: string;
  recipeUpdateChangelog?: string;
}

export interface DishReview {
  id: string;
  menuItemId: string;
  restaurantId: string;
  reviewerUserId?: string | null;
  reviewerName: string;
  reviewerHandle: string;
  avatarInitials: string;
  rating: number;
  tasteScore: number;
  portionScore: number;
  valueScore: number;
  spiceAccuracyScore: number;
  selectedTags: string[];
  comment: string;
  orderedVia: OrderChannel;
  verifiedOrder: boolean;
  helpfulCount: number;
  createdAt: string;
}

export interface PartnerListing {
  id: string;
  menuItemId: string;
  restaurantId: string;
  platform: PartnerPlatform;
  listedPriceAud: number;
  serviceFeePct: number;
  deliveryFeeAud: number;
  smallOrderFeeAud: number;
  minBasketAud: number;
  estimatedEtaMinutes: number;
  deepLinkUrl: string;
  promoNote?: string;
}

export interface LandedCostBreakdown {
  platform: PartnerPlatform;
  quantity: number;
  unitListedPriceAud: number;
  subtotalAud: number;
  serviceFeeAud: number;
  deliveryFeeAud: number;
  smallOrderFeeAud: number;
  totalLandedAud: number;
  deltaVsDirectAud: number;
  savingsPctVsHighest: number;
  deepLinkUrl: string;
  estimatedEtaMinutes: number;
  promoNote?: string;
}

export interface CartItem {
  menuItemId: string;
  quantity: number;
}

export interface DishPartnerComparisonOption {
  platform: PartnerPlatform;
  available: boolean;
  unavailableReason?: string;
  quantity: number;
  baseUnitPriceAud: number;
  unitListedPriceAud: number;
  markupPctVsBase: number;
  subtotalAud: number;
  serviceFeePct: number;
  serviceFeeAud: number;
  deliveryFeeAud: number;
  smallOrderFeeAud: number;
  minBasketAud: number;
  totalLandedAud: number;
  savingsVsHighestAud: number;
  estimatedEtaMinutes: number;
  deepLinkUrl: string;
  promoNote?: string;
  isCheapest: boolean;
  isFastest: boolean;
  isZeroCommission: boolean;
}

export interface CartLegLineItem {
  menuItem: MenuItem;
  quantity: number;
  baseUnitPriceAud: number;
  listedUnitPriceAud: number;
  lineSubtotalAud: number;
  lineMarkupAud: number;
}

export interface VenuePlatformLeg {
  restaurant: Restaurant;
  platform: PartnerPlatform;
  fulfillmentMode: FulfillmentMode;
  lines: CartLegLineItem[];
  baseMenuSubtotalAud: number;
  listedSubtotalAud: number;
  markupPenaltyAud: number;
  serviceFeePct: number;
  serviceFeeAud: number;
  deliveryFeeAud: number;
  smallOrderFeeAud: number;
  minBasketAud: number;
  legTotalAud: number;
  highestAppAlternativeAud: number;
  savedVsHighestAppAud: number;
  estimatedEtaMinutes: number;
  deepLinkUrl: string;
  isZeroCommission: boolean;
}

export interface SinglePartnerOption {
  platform: PartnerPlatform;
  coversAllVenues: boolean;
  missingVenueNames: string[];
  legs: VenuePlatformLeg[];
  subtotalAud: number;
  totalFeesAndMarkupAud: number;
  grandTotalAud: number;
  maxEtaMinutes: number;
  savingsVsHighestSingleAud: number;
}

export interface SplitPartnerOptimization {
  legs: VenuePlatformLeg[];
  distinctPlatforms: PartnerPlatform[];
  usesMultiplePlatforms: boolean;
  grandTotalAud: number;
  maxEtaMinutes: number;
  savingsVsBestSingleAud: number;
  savingsVsHighestSingleAud: number;
}

export interface SmartCartOptimizationResult {
  fulfillmentMode: FulfillmentMode;
  totalItemsCount: number;
  venueCount: number;
  singlePartnerOptions: SinglePartnerOption[];
  bestSinglePartner: SinglePartnerOption | null;
  highestSinglePartner: SinglePartnerOption | null;
  splitPartnerPlan: SplitPartnerOptimization;
  recommendedStrategy: "split" | "single";
}

export type RecipeVideoPlatform =
  | "YouTube"
  | "YouTube Shorts"
  | "Instagram Reel"
  | "TikTok";

export type RecipeFormatBadge =
  | "Full Masterclass"
  | "60s Short"
  | "Chef Secret";

export interface RecipeIngredient {
  item: string;
  amount: string;
  essential?: boolean;
}

export interface RecipeVideo {
  id: string;
  canonicalDishSlug: string;
  canonicalDishName: string;
  menuItemId?: string;
  restaurantId?: string;
  creatorName: string;
  creatorHandle: string;
  creatorRole: string;
  creatorType: "Chef" | "Home Cook" | "Foodie Creator";
  title: string;
  videoUrl: string;
  youtubeVideoId?: string;
  videoPlatform: RecipeVideoPlatform;
  formatBadge: RecipeFormatBadge;
  estimatedHomeCostPerServeAud: number;
  australianGrocerTip: string;
  durationSeconds: number;
  difficulty: "Easy Weeknight" | "Weekend Project" | "Masterclass";
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  hookLine: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  chefSecretTip: string;
  videoPosterGradient: string;
  likesCount: number;
  viewsCount: number;
  status: "approved" | "pending";
  createdAt: string;
}

export interface CreateRecipeVideoInput {
  videoUrl: string;
  canonicalDishSlug: string;
  canonicalDishName?: string;
  title: string;
  creatorName: string;
  creatorHandle?: string;
  creatorRole?: string;
  creatorType: "Chef" | "Home Cook" | "Foodie Creator";
  formatBadge?: RecipeFormatBadge;
  difficulty: "Easy Weeknight" | "Weekend Project" | "Masterclass";
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  estimatedHomeCostPerServeAud: number;
  hookLine: string;
  australianGrocerTip: string;
  chefSecretTip: string;
  ingredients: RecipeIngredient[];
  steps: string[];
}

export type DiagnosticAlertStatus = "open" | "acknowledged" | "resolved";
export type VoucherType = "percentage" | "fixed_aud";

export interface DiagnosticAlert {
  id: string;
  restaurantId: string;
  menuItemId: string;
  severity: "critical" | "warning" | "opportunity";
  status: DiagnosticAlertStatus;
  title: string;
  paradoxDelta: number;
  peerBenchmarkRating5km: number;
  peerCount5km: number;
  topComplaintTags: string[];
  rootCauseHypothesis: string;
  recommendedFix: string;
  estimatedMonthlyRevenueAtRiskAud: number;
  resolved: boolean;
  acknowledgedAt?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface WinBackCampaign {
  id: string;
  restaurantId: string;
  menuItemId: string;
  diagnosticAlertId?: string;
  title: string;
  chefNote: string;
  voucherType: VoucherType;
  voucherValue: number;
  discountPct: number;
  promoCode: string;
  targetCohortDescription: string;
  targetedReviewerCount: number;
  redemptionsCount: number;
  status: "active" | "scheduled" | "completed";
  launchedAt: string;
}

export interface UpdateDiagnosticAlertInput {
  alertId: string;
  restaurantId?: string;
  status: DiagnosticAlertStatus;
}

export interface UpdateDirectConfigInput {
  restaurantId: string;
  directOrderAvailable: boolean;
  directDeliveryFlatFeeAud: number;
  minimumDirectOrderAud: number;
  directDeliveryRadiusKm?: number;
  directOrderUrl?: string;
  directPromoNote?: string;
}

export interface UpdateDirectConfigResult {
  updatedRestaurant: Restaurant;
  partnerListings: PartnerListing[];
}

export interface LaunchWinBackInput {
  restaurantId: string;
  menuItemId: string;
  title?: string;
  recipeUpdateChangelog: string;
  voucherType: VoucherType;
  voucherValue: number;
  promoCode: string;
}

export interface LaunchWinBackResult {
  campaign: WinBackCampaign;
  updatedMenuItem: MenuItem;
  diagnosticAlerts: DiagnosticAlert[];
}

export interface DirectOrderLineItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceAud: number;
}

export interface DirectOrderRecord {
  id: string;
  restaurantId: string;
  customerName: string;
  fulfillmentType: "Pickup" | "Direct Delivery";
  items: DirectOrderLineItem[];
  subtotalAud: number;
  feeAud: number;
  totalAud: number;
  savedVsAggregatorAud: number;
  createdAt: string;
}

export interface CreateDirectOrderInput {
  restaurantId: string;
  customerName: string;
  fulfillmentMode: FulfillmentMode;
  items: CartItem[];
  dinerLat?: number;
  dinerLng?: number;
}

export interface BottomUpDatabase {
  schemaVersion: number;
  appUsers: AppUser[];
  restaurants: Restaurant[];
  menuItems: MenuItem[];
  dishReviews: DishReview[];
  partnerListings: PartnerListing[];
  recipeVideos: RecipeVideo[];
  diagnosticAlerts: DiagnosticAlert[];
  winBackCampaigns: WinBackCampaign[];
  directOrders: DirectOrderRecord[];
  sessionUser?: PublicSessionUser | null;
  lastUpdatedAt: string;
}

export interface CreateReviewInput {
  menuItemId: string;
  reviewerUserId?: string | null;
  reviewerName?: string;
  reviewerHandle?: string;
  avatarInitials?: string;
  rating: number;
  tasteScore: number;
  portionScore: number;
  valueScore: number;
  spiceAccuracyScore: number;
  selectedTags: string[];
  comment: string;
  orderedVia: OrderChannel;
}

export interface CreateReviewResult {
  review: DishReview;
  updatedMenuItem: MenuItem;
  previousDishRating: number;
  newDishRating: number;
  ratingShiftDelta: number;
  previousReviewCount: number;
  newReviewCount: number;
  previousBadgeLabel: string;
  newBadgeLabel: string;
}

export interface DishPeerBenchmarkEntry {
  menuItem: MenuItem;
  restaurant: Restaurant;
  distanceKm: number;
  paradox: ParadoxMetrics;
  rankInRadius: number;
}

export interface Dish5kmBenchmarkSummary {
  canonicalDishSlug: string;
  canonicalDishName: string;
  radiusKm: number;
  peerCount: number;
  peerAvgDishRating: number;
  peerAvgPriceAud: number;
  targetRank: number;
  peers: DishPeerBenchmarkEntry[];
}

export const POSITIVE_SENTIMENT_TAGS = [
  "Authentic Smoky",
  "Rich & Creamy",
  "Generous Portion",
  "Best Value",
  "Balanced Spice",
  "Crisp & Fresh",
  "Slow-Cooked Depth",
  "Must-Order Signature",
] as const;

export const CONSTRUCTIVE_SENTIMENT_TAGS = [
  "Watery Gravy",
  "Lacks Smoke",
  "Overpriced",
  "Small Portion",
  "Too Sweet",
  "Inconsistent Spice",
  "Soggy Texture",
  "Rushed Simmer",
] as const;
