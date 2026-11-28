import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { createSeedDatabase } from "@/lib/db/seed";
import { BottomUpDatabase } from "@/types/domain";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE_PATH = path.join(DATA_DIR, "db.json");

let memoryFallbackStore: BottomUpDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readLocalJsonDb(): Promise<BottomUpDatabase> {
  try {
    const raw = await fs.readFile(DB_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as BottomUpDatabase;
    if (
      parsed &&
      parsed.schemaVersion === 4 &&
      Array.isArray(parsed.restaurants) &&
      Array.isArray(parsed.menuItems) &&
      Array.isArray(parsed.dishReviews)
    ) {
      memoryFallbackStore = parsed;
      return parsed;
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
