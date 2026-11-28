import React, { Suspense } from "react";
import { connection } from "next/server";
import { getOptionalSessionUser } from "@/lib/auth";
import {
  getDatabaseSnapshot,
  scopeDatabaseSnapshotForSession,
} from "@/lib/db/repository";
import { BottomUpExplorer } from "@/components/BottomUpExplorer";

function ExplorerShellSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <div className="border-b border-stone-200 bg-[#FAF8F5] px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="h-9 w-44 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-9 w-64 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-9 w-32 animate-pulse rounded-xl bg-stone-200" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-52 animate-pulse rounded-3xl bg-stone-200/80" />
        <div className="h-32 animate-pulse rounded-2xl bg-white border border-stone-200" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-96 animate-pulse rounded-2xl bg-white border border-stone-200"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

async function LiveDatabaseExplorer() {
  await connection();
  const [rawSnapshot, sessionUser] = await Promise.all([
    getDatabaseSnapshot(),
    getOptionalSessionUser(),
  ]);
  const initialData = scopeDatabaseSnapshotForSession(rawSnapshot, sessionUser);
  return <BottomUpExplorer initialData={initialData} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<ExplorerShellSkeleton />}>
      <LiveDatabaseExplorer />
    </Suspense>
  );
}
