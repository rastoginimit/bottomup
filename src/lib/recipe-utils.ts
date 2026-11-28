import {
  RecipeFormatBadge,
  RecipeVideo,
  RecipeVideoPlatform,
} from "@/types/domain";

export interface ParsedRecipeVideoUrl {
  valid: boolean;
  normalizedUrl: string;
  videoPlatform: RecipeVideoPlatform;
  youtubeVideoId?: string;
  suggestedFormatBadge: RecipeFormatBadge;
  error?: string;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Parses and validates social/video recipe URLs across:
 * - youtube.com/watch?v=...
 * - youtu.be/...
 * - youtube.com/shorts/...
 * - instagram.com/reel/... (or /reels/..., /p/...)
 * - tiktok.com/... (or vm.tiktok.com/...)
 */
export function parseRecipeVideoUrl(rawUrl: string): ParsedRecipeVideoUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: "",
      videoPlatform: "YouTube",
      suggestedFormatBadge: "Full Masterclass",
      error: "Please enter a YouTube, Shorts, Instagram Reel, or TikTok URL.",
    };
  }

  let parsedUrl: URL;
  try {
    const withProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsedUrl = new URL(withProtocol);
  } catch {
    return {
      valid: false,
      normalizedUrl: trimmed,
      videoPlatform: "YouTube",
      suggestedFormatBadge: "Full Masterclass",
      error: "Invalid URL format.",
    };
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return {
      valid: false,
      normalizedUrl: trimmed,
      videoPlatform: "YouTube",
      suggestedFormatBadge: "Full Masterclass",
      error: "Only https:// video URLs are supported.",
    };
  }

  if (parsedUrl.username || parsedUrl.password) {
    return {
      valid: false,
      normalizedUrl: "",
      videoPlatform: "YouTube",
      suggestedFormatBadge: "Full Masterclass",
      error: "Video URLs must not contain embedded credentials.",
    };
  }

  // Enforce HTTPS and strip URL fragments
  parsedUrl.protocol = "https:";
  parsedUrl.hash = "";

  const rawHost = parsedUrl.hostname.toLowerCase();
  const host = rawHost.replace(/^www\./, "");
  const pathname = parsedUrl.pathname;

  // 1. youtu.be/<id>
  if (host === "youtu.be") {
    const idCandidate = pathname.split("/").filter(Boolean)[0] ?? "";
    if (YOUTUBE_ID_REGEX.test(idCandidate)) {
      return {
        valid: true,
        normalizedUrl: `https://www.youtube.com/watch?v=${idCandidate}`,
        videoPlatform: "YouTube",
        youtubeVideoId: idCandidate,
        suggestedFormatBadge: "Full Masterclass",
      };
    }
  }

  // 2. youtube.com / m.youtube.com
  if (host === "youtube.com" || host === "m.youtube.com") {
    if (pathname.startsWith("/shorts/")) {
      const idCandidate =
        pathname.replace("/shorts/", "").split("/")[0] ?? "";
      if (YOUTUBE_ID_REGEX.test(idCandidate)) {
        return {
          valid: true,
          normalizedUrl: `https://www.youtube.com/shorts/${idCandidate}`,
          videoPlatform: "YouTube Shorts",
          youtubeVideoId: idCandidate,
          suggestedFormatBadge: "60s Short",
        };
      }
    }

    if (pathname.startsWith("/embed/")) {
      const idCandidate =
        pathname.replace("/embed/", "").split("/")[0] ?? "";
      if (YOUTUBE_ID_REGEX.test(idCandidate)) {
        return {
          valid: true,
          normalizedUrl: `https://www.youtube.com/watch?v=${idCandidate}`,
          videoPlatform: "YouTube",
          youtubeVideoId: idCandidate,
          suggestedFormatBadge: "Full Masterclass",
        };
      }
    }

    const vParam = parsedUrl.searchParams.get("v") ?? "";
    if (YOUTUBE_ID_REGEX.test(vParam)) {
      return {
        valid: true,
        normalizedUrl: `https://www.youtube.com/watch?v=${vParam}`,
        videoPlatform: "YouTube",
        youtubeVideoId: vParam,
        suggestedFormatBadge: "Full Masterclass",
      };
    }

    return {
      valid: false,
      normalizedUrl: parsedUrl.toString(),
      videoPlatform: "YouTube",
      suggestedFormatBadge: "Full Masterclass",
      error:
        "Could not extract an 11-character YouTube video ID from this link.",
    };
  }

  // 3. Instagram Reel
  if (host === "instagram.com" || host === "instagr.am") {
    if (
      pathname.startsWith("/reel/") ||
      pathname.startsWith("/reels/") ||
      pathname.startsWith("/p/")
    ) {
      return {
        valid: true,
        normalizedUrl: parsedUrl.toString(),
        videoPlatform: "Instagram Reel",
        suggestedFormatBadge: "60s Short",
      };
    }
    return {
      valid: false,
      normalizedUrl: parsedUrl.toString(),
      videoPlatform: "Instagram Reel",
      suggestedFormatBadge: "60s Short",
      error:
        "Instagram link should point to a Reel (e.g. instagram.com/reel/...).",
    };
  }

  // 4. TikTok (strict subdomain allowlist)
  if (
    rawHost === "tiktok.com" ||
    rawHost === "www.tiktok.com" ||
    rawHost === "m.tiktok.com" ||
    rawHost === "vm.tiktok.com"
  ) {
    return {
      valid: true,
      normalizedUrl: parsedUrl.toString(),
      videoPlatform: "TikTok",
      suggestedFormatBadge: "60s Short",
    };
  }

  return {
    valid: false,
    normalizedUrl: parsedUrl.toString(),
    videoPlatform: "YouTube",
    suggestedFormatBadge: "Full Masterclass",
    error:
      "Supported platforms: YouTube, YouTube Shorts, Instagram Reels, or TikTok.",
  };
}

/**
 * Privacy-enhanced YouTube nocookie embed URL when a valid 11-char ID is present.
 */
export function getYouTubeNoCookieEmbedUrl(
  youtubeVideoId?: string
): string | null {
  if (!youtubeVideoId || !YOUTUBE_ID_REGEX.test(youtubeVideoId)) {
    return null;
  }
  return `https://www.youtube-nocookie.com/embed/${youtubeVideoId}?rel=0&modestbranding=1`;
}

/**
 * Scales ingredient strings like "300g", "2 tbsp each", "1/2 tsp", "2 x 240g",
 * or "400ml + 750ml" proportionally from `baseServings` to `targetServings`.
 */
export function scaleIngredientAmount(
  amount: string,
  baseServings: number,
  targetServings: number
): string {
  if (
    baseServings <= 0 ||
    targetServings <= 0 ||
    baseServings === targetServings
  ) {
    return amount;
  }

  const ratio = targetServings / baseServings;

  // Single-pass scaling: for compound count-by-weight patterns like "2 x 240g",
  // scale ONLY the leading count ("4 x 240g"), while scaling standalone numbers
  // and fractions ("600g + 40g", "1/2 tsp") normally.
  return amount.replace(
    /(\d+(?:\.\d+)?)\s*([x×])\s*(\d+(?:\.\d+)?[a-zA-Z]*)|(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)/g,
    (
      _full,
      countStr: string | undefined,
      multSign: string | undefined,
      unitWeight: string | undefined,
      standaloneToken: string | undefined
    ) => {
      if (countStr !== undefined && multSign && unitWeight !== undefined) {
        const scaledCount = formatScaledNumber(Number(countStr) * ratio);
        return `${scaledCount} ${multSign} ${unitWeight}`;
      }

      const token = standaloneToken ?? "";
      if (token.includes("/")) {
        const [n, d] = token.split("/").map((s) => Number(s.trim()));
        if (d > 0) return formatScaledNumber((n / d) * ratio);
        return token;
      }
      const n = Number(token);
      if (!Number.isFinite(n)) return token;
      return formatScaledNumber(n * ratio);
    }
  );
}

function formatScaledNumber(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 0.05) {
    return String(Math.round(rounded));
  }
  if (Math.abs(val - 0.25) < 0.04) return "1/4";
  if (Math.abs(val - 0.5) < 0.04) return "1/2";
  if (Math.abs(val - 0.75) < 0.04) return "3/4";
  return rounded.toFixed(1);
}

/**
 * Formats a clean Australian shopping list ready to paste into Notes / WhatsApp.
 */
export function buildAussieShoppingListText(
  recipe: RecipeVideo,
  targetServings: number
): string {
  const totalHomeBatchAud = (
    recipe.estimatedHomeCostPerServeAud * targetServings
  ).toFixed(2);

  const lines = recipe.ingredients.map(
    (ing) =>
      `[ ] ${ing.item} — ${scaleIngredientAmount(
        ing.amount,
        recipe.servings,
        targetServings
      )}${ing.essential ? " (Essential)" : ""}`
  );

  return [
    `🛒 BottomUp Aussie Shopping List: ${recipe.title}`,
    `Serves: ${targetServings} · Est. Home Batch Cost: ~$${totalHomeBatchAud} AUD ($${recipe.estimatedHomeCostPerServeAud.toFixed(
      2
    )}/serve)`,
    "",
    ...lines,
    "",
    `🇦🇺 Grocer Tip: ${recipe.australianGrocerTip}`,
    `🔬 Chef Secret: ${recipe.chefSecretTip}`,
  ].join("\n");
}

export function formatDurationBadge(seconds: number): string {
  if (seconds < 90) {
    return `${seconds}s`;
  }
  const mins = Math.round(seconds / 60);
  return `${mins}m video`;
}
