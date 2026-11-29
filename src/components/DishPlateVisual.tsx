"use client";

import React, { useState } from "react";
import { isSafeDishImageUrl } from "@/lib/url-safety";
import { PlateIllustration } from "@/types/domain";

interface DishPlateVisualProps {
  illustration: PlateIllustration;
  dishName: string;
  imageUrl?: string;
  className?: string;
  compact?: boolean;
}

const BACKDROP_STYLES: Record<
  PlateIllustration,
  { bg: string; label: string; rim: string }
> = {
  "daal-makhni": {
    bg: "from-amber-950 via-stone-900 to-orange-950",
    rim: "#F59E0B",
    label: "Slow-Simmered Black Urad",
  },
  "butter-chicken": {
    bg: "from-orange-900 via-red-950 to-stone-900",
    rim: "#FB923C",
    label: "Tandoori Makhani",
  },
  "curry-laksa": {
    bg: "from-orange-950 via-amber-900 to-emerald-950",
    rim: "#F97316",
    label: "Coconut Rempah Broth",
  },
  "chicken-parmigiana": {
    bg: "from-stone-800 via-amber-950 to-red-950",
    rim: "#FBBF24",
    label: "Crisp Pub Schnitzel & Napoli",
  },
  "birria-tacos": {
    bg: "from-red-950 via-orange-950 to-stone-900",
    rim: "#EF4444",
    label: "Crisp Quesabirria & Consommé",
  },
  "garlic-cheese-naan": {
    bg: "from-amber-900 via-stone-800 to-stone-950",
    rim: "#FDE68A",
    label: "Clay-Oven Flatbread",
  },
  "paneer-tikka": {
    bg: "from-rose-950 via-amber-900 to-stone-900",
    rim: "#F59E0B",
    label: "Skewer-Charred Paneer",
  },
  "char-kway-teow": {
    bg: "from-stone-900 via-amber-950 to-zinc-900",
    rim: "#D97706",
    label: "High-Flame Wok Hei",
  },
  "lamb-curry": {
    bg: "from-rose-950 via-red-950 to-stone-900",
    rim: "#F87171",
    label: "Aromatic Slow Braise",
  },
  "street-snacks": {
    bg: "from-emerald-950 via-stone-900 to-amber-950",
    rim: "#34D399",
    label: "House Small Plate",
  },
};

export function DishPlateVisual({
  illustration,
  dishName,
  imageUrl,
  className = "",
  compact = false,
}: DishPlateVisualProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const style =
    BACKDROP_STYLES[illustration] ?? BACKDROP_STYLES["street-snacks"];
  const imgFailed = Boolean(imageUrl && failedUrl === imageUrl);

  if (imageUrl && isSafeDishImageUrl(imageUrl) && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${style.bg} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={dishName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${style.bg} flex items-center justify-center select-none ${className}`}
      aria-hidden="true"
    >
      {/* Subtle stoneware radial glow */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 45%, rgba(251, 191, 36, 0.38), transparent 68%)",
        }}
      />

      {/* Illustrated Overhead Culinary Plate SVG */}
      <svg
        viewBox="0 0 160 110"
        className={compact ? "w-20 h-16" : "w-40 h-28 drop-shadow-lg"}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer ceramic/copper shadow & vessel */}
        <ellipse cx="80" cy="58" rx="50" ry="42" fill="rgba(0,0,0,0.35)" />
        <circle
          cx="80"
          cy="54"
          r="42"
          fill="#292524"
          stroke={style.rim}
          strokeWidth="2.5"
          strokeOpacity="0.75"
        />
        <circle
          cx="80"
          cy="54"
          r="36"
          fill="#1C1917"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
        />

        {illustration === "daal-makhni" && (
          <>
            <circle cx="80" cy="54" r="33" fill="#5C2314" />
            <circle cx="80" cy="54" r="28" fill="#6E2C18" />
            {/* Cream & cultured butter swirl */}
            <path
              d="M64 49C69 41 87 41 92 51C96 59 85 68 74 64C67 61 68 53 77 52C83 51 85 56 81 58"
              stroke="#FEF3C7"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Ginger matchsticks & coriander */}
            <line
              x1="71"
              y1="44"
              x2="82"
              y2="48"
              stroke="#FDE68A"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="76"
              y1="61"
              x2="88"
              y2="57"
              stroke="#FDE68A"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="69" cy="57" r="2.2" fill="#22C55E" />
            <circle cx="90" cy="47" r="2" fill="#16A34A" />
          </>
        )}

        {illustration === "butter-chicken" && (
          <>
            <circle cx="80" cy="54" r="33" fill="#C2410C" />
            <circle cx="80" cy="54" r="28" fill="#EA580C" />
            {/* Charred tandoori chicken pieces */}
            <rect
              x="63"
              y="42"
              width="14"
              height="11"
              rx="4"
              transform="rotate(-12 63 42)"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="1.5"
            />
            <rect
              x="81"
              y="45"
              width="15"
              height="11"
              rx="4"
              transform="rotate(14 81 45)"
              fill="#FED7AA"
              stroke="#7C2D12"
              strokeWidth="1.5"
            />
            <rect
              x="70"
              y="57"
              width="16"
              height="11"
              rx="4"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="1.5"
            />
            <path
              d="M62 56C72 48 88 62 96 52"
              stroke="#FFFBEB"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="80" cy="51" r="2" fill="#15803D" />
          </>
        )}

        {illustration === "curry-laksa" && (
          <>
            <circle cx="80" cy="54" r="33" fill="#D97706" />
            {/* Noodles */}
            <path
              d="M58 56C68 46 82 64 96 52M60 63C72 53 84 70 98 59"
              stroke="#FEF08A"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {/* Tofu puffs */}
            <rect
              x="60"
              y="40"
              width="12"
              height="11"
              rx="2.5"
              fill="#CA8A04"
              stroke="#FEF3C7"
              strokeWidth="1"
            />
            {/* King prawns */}
            <path
              d="M84 40C93 40 97 48 91 53C87 56 83 53 85 49"
              stroke="#FB7185"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="75" cy="46" r="3.5" fill="#991B1B" />
            <circle cx="72" cy="64" r="2.2" fill="#22C55E" />
            <circle cx="88" cy="63" r="2.2" fill="#16A34A" />
          </>
        )}

        {illustration === "chicken-parmigiana" && (
          <>
            {/* Golden schnitzel */}
            <path
              d="M52 55C52 41 68 34 86 37C101 39 109 49 105 62C101 73 82 77 65 73C55 70 52 63 52 55Z"
              fill="#D97706"
              stroke="#FDE68A"
              strokeWidth="1.8"
            />
            {/* Napoli sauce & melted mozzarella */}
            <path
              d="M60 54C61 44 74 40 88 43C97 45 100 53 96 61C92 68 76 70 65 66C60 64 59 59 60 54Z"
              fill="#DC2626"
            />
            <path
              d="M65 54C66 47 76 44 87 46C93 48 95 54 91 60C88 64 76 66 68 62C65 60 64 57 65 54Z"
              fill="#FEF3C7"
            />
            <circle cx="79" cy="53" r="3" fill="#16A34A" />
          </>
        )}

        {illustration === "birria-tacos" && (
          <>
            {/* Consomme dipping cup */}
            <circle
              cx="94"
              cy="45"
              r="11"
              fill="#7F1D1D"
              stroke="#FCA5A5"
              strokeWidth="1.5"
            />
            {/* Two crisp folded red tortillas */}
            <path
              d="M52 56C54 42 71 39 78 50L62 68C55 65 51 61 52 56Z"
              fill="#B91C1C"
              stroke="#FDBA74"
              strokeWidth="1.8"
            />
            <path
              d="M66 66C69 52 86 50 93 61L77 77C70 75 65 71 66 66Z"
              fill="#991B1B"
              stroke="#FDE68A"
              strokeWidth="1.8"
            />
            <circle cx="66" cy="55" r="2" fill="#22C55E" />
            <circle cx="80" cy="65" r="2" fill="#22C55E" />
          </>
        )}

        {illustration === "garlic-cheese-naan" && (
          <>
            <path
              d="M54 62C51 44 68 31 87 34C102 37 109 53 99 68C90 80 60 77 54 62Z"
              fill="#FDE68A"
              stroke="#D97706"
              strokeWidth="2"
            />
            {/* Tandoor char blisters */}
            <circle cx="71" cy="46" r="3.5" fill="#78350F" />
            <circle cx="88" cy="52" r="4" fill="#451A03" />
            <circle cx="74" cy="63" r="3" fill="#78350F" />
            {/* Coriander & garlic flecks */}
            <circle cx="81" cy="44" r="1.8" fill="#16A34A" />
            <circle cx="66" cy="56" r="1.8" fill="#15803D" />
            <circle cx="86" cy="64" r="1.8" fill="#16A34A" />
          </>
        )}

        {(illustration === "paneer-tikka" ||
          illustration === "char-kway-teow" ||
          illustration === "lamb-curry" ||
          illustration === "street-snacks") && (
          <>
            <circle
              cx="80"
              cy="54"
              r="31"
              fill={
                illustration === "lamb-curry"
                  ? "#7F1D1D"
                  : illustration === "char-kway-teow"
                  ? "#451A03"
                  : "#9A3412"
              }
            />
            <rect
              x="62"
              y="42"
              width="14"
              height="14"
              rx="3"
              transform="rotate(-10 62 42)"
              fill="#FDE68A"
              stroke="#78350F"
              strokeWidth="1.5"
            />
            <rect
              x="81"
              y="45"
              width="14"
              height="14"
              rx="3"
              transform="rotate(12 81 45)"
              fill="#FED7AA"
              stroke="#78350F"
              strokeWidth="1.5"
            />
            <circle cx="76" cy="63" r="5" fill="#F59E0B" />
            <circle cx="70" cy="56" r="2.2" fill="#22C55E" />
            <circle cx="89" cy="62" r="2.2" fill="#16A34A" />
          </>
        )}
      </svg>

      {!compact && (
        <span className="absolute bottom-2.5 left-3 text-[11px] font-medium tracking-wide text-stone-200/85 bg-black/35 backdrop-blur-xs px-2 py-0.5 rounded-full border border-white/10">
          {style.label}
        </span>
      )}
    </div>
  );
}
