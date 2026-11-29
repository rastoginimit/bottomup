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
    <div className="min-h-screen bg-white">
      <div className="border-b border-slate-200/80 bg-white px-4 h-14 flex items-center justify-between">
        <div className="h-8 w-36 animate-pulse rounded-full bg-slate-100" />
        <div className="h-8 w-24 animate-pulse rounded-full bg-slate-100" />
      </div>
      <div className="mx-auto max-w-7xl space-y-4 px-3.5 py-4 sm:px-6 lg:px-8">
        <div className="h-10 animate-pulse rounded-full bg-white border border-slate-200/80" />
        <div className="h-8 animate-pulse rounded-full bg-slate-100" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-76 animate-pulse rounded-2xl bg-white border border-slate-200/80 shadow-xs"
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
