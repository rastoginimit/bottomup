"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  zIndexClass?: string;
  maxWidthClass?: string;
  darkTheme?: boolean;
  children: React.ReactNode;
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  zIndexClass = "z-50",
  maxWidthClass = "max-w-lg",
  darkTheme = false,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end justify-center bg-stone-950/65 backdrop-blur-xs sm:items-center sm:p-4`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`relative flex max-h-[90dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl ${
          darkTheme
            ? "border-slate-800 bg-slate-950 text-slate-100"
            : "border-stone-200 bg-[#FAF8F5] text-stone-900"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Native-style mobile drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div
            className={`h-1.5 w-10 rounded-full ${
              darkTheme ? "bg-slate-700" : "bg-stone-300"
            }`}
          />
        </div>

        {/* Compact Header */}
        <div
          className={`flex items-start justify-between gap-3 border-b px-5 py-3.5 ${
            darkTheme
              ? "border-slate-800 bg-slate-950"
              : "border-stone-200/90 bg-white"
          }`}
        >
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p
                className={`mt-0.5 text-xs ${
                  darkTheme ? "text-slate-400" : "text-stone-500"
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
              darkTheme
                ? "bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-900"
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content with iOS Safe-Area Bottom Padding */}
        <div className="flex-1 overflow-y-auto px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}
