import "server-only";
import { promises as fs } from "fs";
import path from "path";
import {
  createSeedDatabase,
  SEED_APP_USERS,
  SEED_MENU_ITEMS,
  SEED_RESTAURANTS,
} from "@/lib/db/seed";
import { AppUser, BottomUpDatabase, MenuItem, Restaurant } from "@/types/domain";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE_PATH = path.join(DATA_DIR, "db.json");
const CURRENT_SCHEMA_VERSION = 6;

const SEED_RESTAURANT_MAP = new Map(SEED_RESTAURANTS.map((r) => [r.id, r]));
const SEED_MENU_ITEM_MAP = new Map(SEED_MENU_ITEMS.map((m) => [m.id, m]));

let memoryFallbackStore: BottomUpDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function mergeSeedUsersNonDestructively(existingUsers: unknown): AppUser[] {
  const validExisting = Array.isArray(existingUsers)
    ? (existingUsers as AppUser[]).filter(
        (u) => u && typeof u.id === "string" && typeof u.username === "string"
      )
    : [];
  const existingIds = new Set(validExisting.map((u) => u.id));
  const missingSeeds = SEED_APP_USERS.filter((su) => !existingIds.has(su.id));
  return [...validExisting, ...missingSeeds];
}

function backfillRestaurantsNonDestructively(
  existingRestaurants: Partial<Restaurant>[]
): Restaurant[] {
  return existingRestaurants.map((r) => {
    const seedR = r.id ? SEED_RESTAURANT_MAP.get(r.id) : undefined;
    const rawRadius = r.directDeliveryRadiusKm;
    const directDeliveryRadiusKm =
      typeof rawRadius === "number" &&
      Number.isFinite(rawRadius) &&
      rawRadius >= 1 &&
      rawRadius <= 30
        ? rawRadius
        : seedR?.directDeliveryRadiusKm ?? 10;

    return {
      ...(seedR ?? ({} as Restaurant)),
      ...(r as Restaurant),
      heroImageUrl: r.heroImageUrl || seedR?.heroImageUrl,
      directDeliveryRadiusKm,
    };
  });
}

function backfillMenuItemsNonDestructively(
  existingItems: Partial<MenuItem>[]
): MenuItem[] {
  return existingItems.map((m) => {
    const seedM = m.id ? SEED_MENU_ITEM_MAP.get(m.id) : undefined;
    return {
      ...(seedM ?? ({} as MenuItem)),
      ...(m as MenuItem),
      imageUrl: m.imageUrl || seedM?.imageUrl,
      isFeatured:
        m.isFeatured !== undefined
          ? Boolean(m.isFeatured)
          : Boolean(seedM?.isFeatured),
    };
  });
}

export async function readLocalJsonDb(): Promise<BottomUpDatabase> {
  try {
    const raw = await fs.readFile(DB_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<BottomUpDatabase>;
    if (
      parsed &&
      Array.isArray(parsed.restaurants) &&
      Array.isArray(parsed.menuItems) &&
      Array.isArray(parsed.dishReviews)
    ) {
      const allPhotosAndRadiiPresent =
        parsed.schemaVersion === CURRENT_SCHEMA_VERSION &&
        Array.isArray(parsed.appUsers) &&
        parsed.appUsers.length >= SEED_APP_USERS.length &&
        parsed.restaurants.every(
          (r) =>
            Boolean(r.heroImageUrl) &&
            typeof r.directDeliveryRadiusKm === "number"
        ) &&
        parsed.menuItems.every((m) => Boolean(m.imageUrl));

      if (allPhotosAndRadiiPresent) {
        const currentDb = parsed as BottomUpDatabase;
        memoryFallbackStore = currentDb;
        return currentDb;
      }

      // Non-destructive in-place schema upgrade (e.g., v5 -> v6):
      // Preserves all existing user-added dish reviews, recipes, alerts, campaigns, direct orders,
      // and owner config changes while backfilling heroImageUrl, directDeliveryRadiusKm, isFeatured, and imageUrl.
      const fallbackSeed = createSeedDatabase();
      const upgraded: BottomUpDatabase = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        appUsers: mergeSeedUsersNonDestructively(parsed.appUsers),
        restaurants: backfillRestaurantsNonDestructively(parsed.restaurants),
        menuItems: backfillMenuItemsNonDestructively(parsed.menuItems),
        dishReviews: parsed.dishReviews.map((rev) => ({
          ...rev,
          reviewerUserId: rev.reviewerUserId ?? null,
        })),
        partnerListings: Array.isArray(parsed.partnerListings)
          ? parsed.partnerListings
          : fallbackSeed.partnerListings,
        recipeVideos: Array.isArray(parsed.recipeVideos)
          ? parsed.recipeVideos
          : fallbackSeed.recipeVideos,
        diagnosticAlerts: Array.isArray(parsed.diagnosticAlerts)
          ? parsed.diagnosticAlerts
          : fallbackSeed.diagnosticAlerts,
        winBackCampaigns: Array.isArray(parsed.winBackCampaigns)
          ? parsed.winBackCampaigns
          : fallbackSeed.winBackCampaigns,
        directOrders: Array.isArray(parsed.directOrders)
          ? parsed.directOrders
          : fallbackSeed.directOrders,
        lastUpdatedAt: parsed.lastUpdatedAt ?? new Date().toISOString(),
      };

      return writeLocalJsonDb(upgraded);
    }
  } catch {
    // File doesn't exist yet or needs initial seed
  }

  if (memoryFallbackStore) {
    return memoryFallbackStore;
  }

  const seeded = createSeedDatabase();
  await writeLocalJsonDb(seeded);
  return seeded;
}

export async function writeLocalJsonDb(
  nextDb: BottomUpDatabase
): Promise<BottomUpDatabase> {
  const stamped: BottomUpDatabase = {
    ...nextDb,
    lastUpdatedAt: new Date().toISOString(),
  };
  memoryFallbackStore = stamped;

  const task = writeQueue.then(async () => {
    try {
      await ensureDataDir();
      const tempPath = `${DB_FILE_PATH}.tmp`;
      await fs.writeFile(tempPath, JSON.stringify(stamped, null, 2), "utf-8");
      await fs.rename(tempPath, DB_FILE_PATH);
    } catch {
      // Read-only filesystem fallback uses `memoryFallbackStore` seamlessly
    }
  });

  writeQueue = task.catch(() => undefined);
  await task;
  return stamped;
}

export async function resetLocalJsonDb(): Promise<BottomUpDatabase> {
  const fresh = createSeedDatabase();
  return writeLocalJsonDb(fresh);
}
