import React from "react";
import { ParadoxMetrics } from "@/types/domain";

interface ParadoxBadgeProps {
  paradox: ParadoxMetrics;
  size?: "sm" | "md";
}

export function ParadoxBadge({ paradox, size = "md" }: ParadoxBadgeProps) {
  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-[11px] leading-4"
      : "px-2.5 py-1 text-xs leading-4";

  if (paradox.badgeType === "hidden-gem") {
    return (
      <span
        title={paradox.explanation}
        className={`inline-flex items-center gap-1 rounded-full font-semibold tabular-nums bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs ${sizeClasses}`}
      >
        {paradox.badgeLabel}
      </span>
    );
  }

  if (paradox.badgeType === "overhyped-trap") {
    return (
      <span
        title={paradox.explanation}
        className={`inline-flex items-center gap-1 rounded-full font-semibold tabular-nums bg-rose-50 text-rose-800 border border-rose-300 shadow-2xs ${sizeClasses}`}
      >
        {paradox.badgeLabel}
      </span>
    );
  }

  if (paradox.badgeType === "standout") {
    return (
      <span
        title={paradox.explanation}
        className={`inline-flex items-center gap-1 rounded-full font-semibold tabular-nums bg-amber-50 text-amber-900 border border-amber-300 ${sizeClasses}`}
      >
        {paradox.badgeLabel}
      </span>
    );
  }

  return (
    <span
      title={paradox.explanation}
      className={`inline-flex items-center gap-1 rounded-full font-medium tabular-nums bg-stone-100 text-stone-700 border border-stone-300 ${sizeClasses}`}
    >
      {paradox.badgeLabel}
    </span>
  );
}
