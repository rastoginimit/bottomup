"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Sparkles,
} from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { haversineDistanceKm } from "@/lib/domain-math";
import {
  AustralianCity,
  DinerLocationState,
  Restaurant,
} from "@/types/domain";

export interface SuburbPinPreset {
  id: string;
  label: string;
  city: AustralianCity;
  lat: number;
  lng: number;
  zoneHint: string;
}

export const MELBOURNE_TEST_PINS: SuburbPinPreset[] = [
  {
    id: "melb-cbd",
    label: "Melbourne CBD",
    city: "Melbourne",
    lat: -37.8136,
    lng: 144.9631,
    zoneHint: "In-zone",
  },
  {
    id: "melb-fitzroy",
    label: "Fitzroy",
    city: "Melbourne",
    lat: -37.7984,
    lng: 144.9786,
    zoneHint: "In-zone",
  },
  {
    id: "melb-south-yarra",
    label: "South Yarra",
    city: "Melbourne",
    lat: -37.8389,
    lng: 144.9924,
    zoneHint: "In-zone",
  },
  {
    id: "melb-clayton",
    label: "Clayton — 18km SE",
    city: "Melbourne",
    lat: -37.9246,
    lng: 145.1203,
    zoneHint: "Out-of-zone test",
  },
];

export const SYDNEY_TEST_PINS: SuburbPinPreset[] = [
  {
    id: "syd-surry-hills",
    label: "Surry Hills",
    city: "Sydney",
    lat: -33.8861,
    lng: 151.2111,
    zoneHint: "In-zone",
  },
  {
    id: "syd-glebe",
    label: "Glebe",
    city: "Sydney",
    lat: -33.8794,
    lng: 151.1869,
    zoneHint: "In-zone",
  },
  {
    id: "syd-newtown",
    label: "Newtown",
    city: "Sydney",
    lat: -33.8968,
    lng: 151.1793,
    zoneHint: "In-zone",
  },
  {
    id: "syd-parramatta",
    label: "Parramatta — 20km West",
    city: "Sydney",
    lat: -33.8151,
    lng: 151.0011,
    zoneHint: "Out-of-zone test",
  },
];

export const RADIUS_OPTIONS: { value: number; label: string }[] = [
  { value: 3, label: "3 km" },
  { value: 5, label: "5 km" },
  { value: 10, label: "10 km" },
  { value: 15, label: "15 km" },
  { value: 25, label: "25 km" },
  { value: 0, label: "Any" },
];

interface LocationRadiusSheetProps {
  isOpen: boolean;
  onClose: () => void;
  locationState: DinerLocationState;
  restaurants: Restaurant[];
  onChangeLocation: (next: DinerLocationState) => void;
}

export function LocationRadiusSheet({
  isOpen,
  onClose,
  locationState,
  restaurants,
  onChangeLocation,
}: LocationRadiusSheetProps) {
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsHelperNotice, setGpsHelperNotice] = useState<string | null>(null);

  const activeRadiusKm = locationState.radiusKm;

  const nearbyVenueMatches = useMemo(() => {
    if (!locationState.coords) return null;
    const { lat, lng } = locationState.coords;
    return restaurants.filter((r) => {
      if (activeRadiusKm > 0) {
        return haversineDistanceKm(lat, lng, r.lat, r.lng) <= activeRadiusKm;
      }
      if (locationState.city !== "All") {
        return r.city === locationState.city;
      }
      return true;
    }).length;
  }, [locationState.coords, locationState.city, activeRadiusKm, restaurants]);

  const handleUseCurrentGps = () => {
    setGpsHelperNotice(null);

    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGpsHelperNotice(
        "Browser geolocation isn't available on this device. Tap any 1-tap Sydney or Melbourne suburb pin below to test Nearby radius & Direct Delivery zones!"
      );
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingGps(false);
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        let closestVenue: Restaurant | null = null;
        let minDistanceKm = Infinity;
        for (const r of restaurants) {
          const dist = haversineDistanceKm(lat, lng, r.lat, r.lng);
          if (dist < minDistanceKm) {
            minDistanceKm = dist;
            closestVenue = r;
          }
        }

        if (closestVenue && minDistanceKm <= 50) {
          onChangeLocation({
            mode: "nearby",
            city: closestVenue.city,
            coords: {
              lat,
              lng,
              label: `Near Me (${closestVenue.city})`,
              source: "gps",
            },
            radiusKm: activeRadiusKm > 0 ? activeRadiusKm : 10,
          });
          onClose();
        } else {
          const roundedDist = Number.isFinite(minDistanceKm)
            ? `${Math.round(minDistanceKm).toLocaleString()} km`
            : "outside 50 km";
          setGpsHelperNotice(
            `Your live GPS is ~${roundedDist} from our Sydney & Melbourne kitchens. Pick a 1-tap Sydney or Melbourne test pin below to explore live distances & delivery zones!`
          );
        }
      },
      () => {
        setLocatingGps(false);
        setGpsHelperNotice(
          "Location permission wasn't granted or timed out. No worries — pick any 1-tap Melbourne or Sydney suburb pin below to test Nearby radius filtering!"
        );
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  };

  const handleSelectSuburbPin = (pin: SuburbPinPreset, closeAfter = true) => {
    setGpsHelperNotice(null);
    const radiusToUse =
      locationState.mode === "nearby" ? locationState.radiusKm : 10;
    onChangeLocation({
      mode: "nearby",
      city: pin.city,
      coords: {
        lat: pin.lat,
        lng: pin.lng,
        label: pin.label,
        source: "preset",
      },
      radiusKm: radiusToUse,
    });
    if (closeAfter) {
      onClose();
    }
  };

  const handleSelectRadiusPill = (nextRadiusKm: number) => {
    if (locationState.mode === "nearby" && locationState.coords) {
      onChangeLocation({
        ...locationState,
        radiusKm: nextRadiusKm,
      });
    } else {
      // Pre-set preferred radius so the next GPS or Suburb tap uses it
      onChangeLocation({
        ...locationState,
        radiusKm: nextRadiusKm,
      });
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Location & Nearby Radius"
      subtitle="Filter dishes by distance & check 0% Direct Delivery zones"
      maxWidthClass="max-w-lg"
      zIndexClass="z-[60]"
    >
      <div className="space-y-4">
        {/* 1. Live GPS Button */}
        <button
          type="button"
          disabled={locatingGps}
          onClick={handleUseCurrentGps}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50/70 px-4 py-3 text-left transition-colors hover:border-orange-300 hover:bg-orange-50 cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white shadow-2xs">
              {locatingGps ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Navigation className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-extrabold text-slate-900">
                📍 Use My Current Location (GPS)
              </div>
              <div className="truncate text-[11px] text-slate-600">
                {locatingGps
                  ? "Requesting browser GPS coordinates…"
                  : `Activates Nearby mode (${
                      activeRadiusKm > 0 ? `${activeRadiusKm} km` : "Any"
                    } radius)`}
              </div>
            </div>
          </div>

          {locationState.mode === "nearby" &&
            locationState.coords?.source === "gps" && (
              <span className="shrink-0 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                Active
              </span>
            )}
        </button>

        {/* Friendly Non-Blocking GPS Helper Card (> 50km or permission denied) */}
        {gpsHelperNotice && (
          <div
            role="status"
            className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-2.5"
          >
            <div className="flex items-start gap-2 text-xs text-slate-800">
              <Sparkles className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed font-medium">{gpsHelperNotice}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[MELBOURNE_TEST_PINS[0], SYDNEY_TEST_PINS[0], SYDNEY_TEST_PINS[1], MELBOURNE_TEST_PINS[1]].map(
                (quickPin) => (
                  <button
                    key={quickPin.id}
                    type="button"
                    onClick={() => handleSelectSuburbPin(quickPin, true)}
                    className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-900 hover:bg-amber-100/60 cursor-pointer"
                  >
                    📍 Try {quickPin.label}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {/* 2. Configurable Radius Selector Pills (Default 10 km) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Nearby Discovery Radius
            </span>
            {locationState.coords && nearbyVenueMatches !== null ? (
              <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                {nearbyVenueMatches}{" "}
                {nearbyVenueMatches === 1 ? "venue" : "venues"} in range
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">
                Default: 10 km
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Discovery radius options"
            className="grid grid-cols-6 gap-1.5"
          >
            {RADIUS_OPTIONS.map((opt) => {
              const active = activeRadiusKm === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectRadiusPill(opt.value)}
                  className={`min-h-10 rounded-xl border px-2 py-2 text-xs font-extrabold transition-colors cursor-pointer tabular-nums ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white shadow-2xs"
                      : "border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {locationState.mode === "nearby" &&
            locationState.coords &&
            nearbyVenueMatches === 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-950">
                0 venues within {activeRadiusKm} km of{" "}
                <strong>{locationState.coords.label}</strong>. Tap{" "}
                <strong>25 km</strong> or <strong>Any</strong> above to inspect
                out-of-zone Direct Delivery cutoffs!
              </p>
            )}
        </div>

        {/* 3. City-Wide / National Quick Modes */}
        <div className="space-y-2">
          <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            City-Wide &amp; National Browse
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  key: "melb-all",
                  label: "Melbourne (All)",
                  isActive:
                    locationState.mode === "city" &&
                    locationState.city === "Melbourne",
                  onSelect: () => {
                    onChangeLocation({
                      mode: "city",
                      city: "Melbourne",
                      coords: null,
                      radiusKm: activeRadiusKm,
                    });
                    onClose();
                  },
                },
                {
                  key: "syd-all",
                  label: "Sydney (All)",
                  isActive:
                    locationState.mode === "city" &&
                    locationState.city === "Sydney",
                  onSelect: () => {
                    onChangeLocation({
                      mode: "city",
                      city: "Sydney",
                      coords: null,
                      radiusKm: activeRadiusKm,
                    });
                    onClose();
                  },
                },
                {
                  key: "au-all",
                  label: "🇦🇺 All Australia",
                  isActive: locationState.mode === "all",
                  onSelect: () => {
                    onChangeLocation({
                      mode: "all",
                      city: "All",
                      coords: null,
                      radiusKm: activeRadiusKm,
                    });
                    onClose();
                  },
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={opt.onSelect}
                className={`min-h-10 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  opt.isActive
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4. 1-Tap Suburb Test Pins (In-Zone <=10km & Out-of-Zone >10km) */}
        <div className="space-y-3 pt-1 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Compass className="h-3.5 w-3.5 text-orange-600" />
              1-Tap Suburb Pins (Desktop &amp; Zone Testing)
            </span>
          </div>

          {/* Melbourne Pins */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold text-slate-700">
              Melbourne, VIC
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {MELBOURNE_TEST_PINS.map((pin) => {
                const selected =
                  locationState.mode === "nearby" &&
                  locationState.coords?.label === pin.label;
                const isOutTest = pin.zoneHint.includes("Out");
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => handleSelectSuburbPin(pin, !isOutTest)}
                    className={`flex min-h-11 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/70 text-slate-900 font-extrabold"
                        : "border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50 font-semibold"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-orange-600 shrink-0" />
                        <span className="truncate">{pin.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal truncate">
                        {pin.zoneHint}
                      </div>
                    </div>
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sydney Pins */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold text-slate-700">
              Sydney, NSW
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {SYDNEY_TEST_PINS.map((pin) => {
                const selected =
                  locationState.mode === "nearby" &&
                  locationState.coords?.label === pin.label;
                const isOutTest = pin.zoneHint.includes("Out");
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => handleSelectSuburbPin(pin, !isOutTest)}
                    className={`flex min-h-11 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/70 text-slate-900 font-extrabold"
                        : "border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50 font-semibold"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-orange-600 shrink-0" />
                        <span className="truncate">{pin.label}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal truncate">
                        {pin.zoneHint}
                      </div>
                    </div>
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Apply Location{locationState.coords ? ` (${locationState.coords.label})` : ""}
        </button>
      </div>
    </BottomSheet>
  );
}
