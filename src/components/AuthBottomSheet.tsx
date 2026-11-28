"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Store,
  UserCheck,
  Utensils,
  Zap,
} from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { PublicSessionUser, Restaurant } from "@/types/domain";

interface DemoAccountOption {
  username: string;
  displayName: string;
  handle: string;
  role: "diner" | "restaurant_owner";
  badge: string;
  subtitle: string;
}

const DEMO_DINER_ACCOUNTS: DemoAccountOption[] = [
  {
    username: "dummy_diner_1",
    displayName: "Maya Lin",
    handle: "@maya_melb",
    role: "diner",
    badge: "Melbourne",
    subtitle: "Rate dishes, Smart Cart & submit recipes",
  },
  {
    username: "dummy_diner_2",
    displayName: "Liam Patel",
    handle: "@liam_syd",
    role: "diner",
    badge: "Sydney",
    subtitle: "Rate dishes, Smart Cart & submit recipes",
  },
];

const DEMO_OWNER_ACCOUNTS: DemoAccountOption[] = [
  {
    username: "dummy_restaurant_1",
    displayName: "Crown St Spice Room",
    handle: "@crown_spice_owner",
    role: "restaurant_owner",
    badge: "Sydney · Chef Kabir",
    subtitle: "Paradox 3.3★ Daal alert · Direct ON",
  },
  {
    username: "dummy_restaurant_2",
    displayName: "Flinders Lane Pavilion",
    handle: "@flinders_pavilion",
    role: "restaurant_owner",
    badge: "Melbourne · Chef Devika",
    subtitle: "3.4★ Daal alert · Direct initially OFF",
  },
  {
    username: "dummy_restaurant_3",
    displayName: "Oxford Moderne Indian",
    handle: "@oxford_moderne",
    role: "restaurant_owner",
    badge: "Sydney · Chef Rohan",
    subtitle: "3.6★ Truffle Daal · Direct initially OFF",
  },
];

interface AuthBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  sessionUser: PublicSessionUser | null;
  managedRestaurant?: Restaurant | null;
  pendingActionMessage?: string | null;
  dinerOnlyPrompt?: boolean;
  onAuthSuccess: (user: PublicSessionUser) => Promise<void> | void;
  onLogoutSuccess: () => Promise<void> | void;
  onResetDemo: () => Promise<void> | void;
  isResetting: boolean;
}

export function AuthBottomSheet({
  isOpen,
  onClose,
  sessionUser,
  managedRestaurant,
  pendingActionMessage,
  dinerOnlyPrompt = false,
  onAuthSuccess,
  onLogoutSuccess,
  onResetDemo,
  isResetting,
}: AuthBottomSheetProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogin = async (
    loginId: string,
    loginPassword: string,
    keyLabel: string
  ) => {
    setErrorMsg(null);
    setLoadingKey(keyLabel);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: loginId,
          password: loginPassword,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok || !payload.user) {
        throw new Error(payload.error || "Invalid username or password.");
      }
      const loggedInUser = payload.user as PublicSessionUser;
      setIdentifier("");
      setPassword("");
      await onAuthSuccess(loggedInUser);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
    } finally {
      setLoadingKey(null);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, password, "manual");
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setLoadingKey("logout");
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await onLogoutSuccess();
    } catch {
      setErrorMsg("Unable to sign out right now.");
    } finally {
      setLoadingKey(null);
    }
  };

  const isOwner = sessionUser?.role === "restaurant_owner";

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        sessionUser
          ? isOwner
            ? "Restaurant Owner Account"
            : "Diner Account"
          : dinerOnlyPrompt
          ? "Sign In as a Diner to Continue"
          : "Sign In to BottomUp"
      }
      subtitle={
        sessionUser
          ? `Signed in as ${sessionUser.handle}`
          : "Separate Diner & Restaurant Owner workspaces enforced by server RBAC"
      }
      zIndexClass="z-[60]"
      darkTheme={isOwner}
    >
      <div className="space-y-4">
        {pendingActionMessage && !sessionUser && (
          <div className="rounded-2xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs font-semibold text-orange-950">
            {pendingActionMessage}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
          >
            {errorMsg}
          </div>
        )}

        {sessionUser ? (
          <>
            {/* Active Session Profile Card */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                isOwner
                  ? "border-slate-800 bg-slate-900/90"
                  : "border-stone-200 bg-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold ${
                    isOwner
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-stone-900 text-amber-300"
                  }`}
                >
                  {sessionUser.avatarInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold">
                      {sessionUser.displayName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        isOwner
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-orange-100 text-orange-900 border border-orange-200"
                      }`}
                    >
                      {isOwner ? "Restaurant Owner" : "Verified Diner"}
                    </span>
                  </div>
                  <p
                    className={`mt-0.5 text-xs ${
                      isOwner ? "text-slate-400" : "text-stone-500"
                    }`}
                  >
                    {sessionUser.handle} · {sessionUser.email}
                  </p>
                </div>
              </div>

              <div
                className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs ${
                  isOwner
                    ? "bg-slate-950 text-slate-300 border border-slate-800"
                    : "bg-[#FAF8F5] text-stone-700 border border-stone-200/80"
                }`}
              >
                {isOwner ? (
                  <>
                    <Store className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>
                      Locked to{" "}
                      <strong className="text-white">
                        {managedRestaurant?.name ?? sessionUser.managedRestaurantId}
                      </strong>{" "}
                      · Rating & diner ordering disabled for owners
                    </span>
                  </>
                ) : (
                  <>
                    <MapPin className="h-3.5 w-3.5 text-orange-700 shrink-0" />
                    <span>
                      Home City: <strong>{sessionUser.homeCity}</strong> · Can
                      rate dishes, place 0% Direct Orders & share recipes
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={loadingKey !== null}
                onClick={handleSignOut}
                className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  isOwner
                    ? "bg-rose-600 text-white hover:bg-rose-500"
                    : "bg-stone-900 text-white hover:bg-stone-800"
                }`}
              >
                <LogOut className="h-4 w-4" />
                <span>
                  {loadingKey === "logout" ? "Signing Out…" : "Sign Out"}
                </span>
              </button>
            </div>

            {/* Quick Role-Switch Convenience Strip for Demo Evaluation */}
            <div
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                isOwner
                  ? "border-slate-800 bg-slate-900/60"
                  : "border-stone-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-extrabold uppercase tracking-wider ${
                    isOwner ? "text-amber-300" : "text-stone-600"
                  }`}
                >
                  ⚡ Switch Demo Account (1-Tap)
                </span>
                <span
                  className={`font-mono text-[10px] ${
                    isOwner ? "text-slate-400" : "text-stone-400"
                  }`}
                >
                  BottomUp2026!
                </span>
              </div>

              <div className="grid gap-1.5">
                {[...DEMO_DINER_ACCOUNTS, ...DEMO_OWNER_ACCOUNTS]
                  .filter((acc) => acc.username !== sessionUser.username)
                  .map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loadingKey !== null}
                      onClick={() =>
                        performLogin(acc.username, "BottomUp2026!", acc.username)
                      }
                      className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                        isOwner
                          ? "border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600"
                          : "border-stone-200 bg-[#FAF8F5] text-stone-900 hover:border-stone-300 hover:bg-stone-100/80"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {acc.role === "diner" ? "🍽️ " : "🏪 "}
                          {acc.displayName}{" "}
                          <span className="font-normal opacity-70">
                            ({acc.username})
                          </span>
                        </div>
                        <div className="text-[11px] opacity-70 truncate">
                          {acc.badge} · {acc.subtitle}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
                          acc.role === "diner"
                            ? "bg-orange-100 text-orange-950"
                            : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {loadingKey === acc.username ? "…" : "Switch"}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* 1-Tap Instant Demo Accounts */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-800">
                  <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                  Instant Demo Accounts
                </span>
                <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-700 border border-stone-200">
                  Pass: BottomUp2026!
                </span>
              </div>

              {/* Diners */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-600">
                  <Utensils className="h-3 w-3 text-orange-700" />
                  <span>Diners (B2C App — Rate Dishes & Smart Cart)</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {DEMO_DINER_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loadingKey !== null}
                      onClick={() =>
                        performLogin(acc.username, "BottomUp2026!", acc.username)
                      }
                      className="flex min-h-12 flex-col justify-between rounded-xl border border-orange-200 bg-orange-50/55 p-3 text-left hover:border-orange-400 hover:bg-orange-50 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs font-extrabold text-stone-900 truncate">
                          {acc.displayName}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-orange-900 border border-orange-200 shrink-0">
                          {loadingKey === acc.username ? "Signing in…" : acc.badge}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-stone-600 truncate">
                        {acc.username} · {acc.handle}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Restaurant Owners (hidden only when explicitly completing a Diner-only pending intent) */}
              {!dinerOnlyPrompt && (
                <div className="space-y-1.5 pt-1 border-t border-stone-100">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-600">
                    <Store className="h-3 w-3 text-emerald-700" />
                    <span>
                      Restaurant Owners (Scoped B2B Portal — No Rating/Ordering)
                    </span>
                  </div>
                  <div className="grid gap-1.5">
                    {DEMO_OWNER_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.username}
                        type="button"
                        disabled={loadingKey !== null}
                        onClick={() =>
                          performLogin(
                            acc.username,
                            "BottomUp2026!",
                            acc.username
                          )
                        }
                        className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/45 px-3 py-2.5 text-left hover:border-emerald-400 hover:bg-emerald-50 transition-all cursor-pointer disabled:opacity-50"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-stone-900 truncate">
                            🏪 {acc.displayName}
                          </div>
                          <div className="text-[11px] text-stone-600 truncate">
                            <span className="font-mono">{acc.username}</span> ·{" "}
                            {acc.subtitle}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white">
                          {loadingKey === acc.username ? "…" : "Owner Login"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Standard Username / Email + Password Form */}
            <form
              onSubmit={handleFormSubmit}
              className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <KeyRound className="h-3.5 w-3.5 text-stone-500" />
                <span>Sign in with Username, @Handle, or Email</span>
              </div>

              <div>
                <label
                  htmlFor="auth-identifier-input"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Username or Email
                </label>
                <input
                  id="auth-identifier-input"
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. dummy_diner_1 or dummy_restaurant_1"
                  className="w-full min-h-11 rounded-xl border border-stone-300 bg-[#FAF8F5] px-3.5 py-2.5 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-2 focus:outline-orange-700"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password-input"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password-input"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="BottomUp2026!"
                    className="w-full min-h-11 rounded-xl border border-stone-300 bg-[#FAF8F5] pl-3.5 pr-11 py-2.5 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-2 focus:outline-orange-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-200/70 hover:text-stone-900 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loadingKey !== null}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingKey === "manual" ? (
                  <span>Signing In…</span>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4 text-amber-300" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          </>
        )}

        {/* Subtle Demo Utilities Footer */}
        <div
          className={`flex items-center justify-between gap-2 pt-1 text-xs ${
            isOwner ? "text-slate-400" : "text-stone-500"
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            HttpOnly HMAC Session
          </span>

          <button
            type="button"
            disabled={isResetting}
            onClick={() => onResetDemo()}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              isOwner
                ? "text-slate-300 hover:bg-slate-900 hover:text-white"
                : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"
            }`}
          >
            <RotateCcw
              className={`h-3.5 w-3.5 ${isResetting ? "animate-spin" : ""}`}
            />
            <span>{isResetting ? "Resetting…" : "Reset Demo Data"}</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

export function getShortVenueBadgeName(
  restaurant?: Restaurant | null
): string {
  if (!restaurant) return "Venue";
  const words = restaurant.name.split(/\s+/);
  return words.slice(0, 2).join(" ");
}

export { CheckCircle2 };
