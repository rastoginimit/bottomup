"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Film, Sparkles, X } from "lucide-react";
import { parseRecipeVideoUrl } from "@/lib/recipe-utils";
import {
  PublicSessionUser,
  RecipeFormatBadge,
  RecipeVideo,
} from "@/types/domain";

interface SubmitRecipeModalProps {
  isOpen: boolean;
  defaultDishSlug?: string;
  sessionUser?: PublicSessionUser | null;
  onClose: () => void;
  onRecipeCreated: (recipe: RecipeVideo) => void;
}

const DISH_CATEGORY_OPTIONS = [
  { slug: "daal-makhni", name: "Daal Makhni" },
  { slug: "butter-chicken", name: "Butter Chicken" },
  { slug: "curry-laksa", name: "Curry Laksa" },
  { slug: "chicken-parmigiana", name: "Chicken Parmigiana" },
  { slug: "birria-tacos", name: "Birria Tacos" },
  { slug: "garlic-cheese-naan", name: "Garlic Cheese Naan" },
  { slug: "paneer-tikka", name: "Paneer Tikka" },
  { slug: "char-kway-teow", name: "Char Kway Teow" },
  { slug: "lamb-rogan-josh", name: "Lamb Rogan Josh" },
  { slug: "lamb-seekh", name: "Lamb Seekh Skewers" },
  { slug: "samosa-chaat", name: "Samosa Chaat" },
  { slug: "okra-fries", name: "Crispy Okra Fries" },
  { slug: "lamb-biryani", name: "Lamb Biryani" },
  { slug: "kingfish-puri", name: "Kingfish Pani Puri" },
  { slug: "corn-esquites", name: "Roasted Corn Esquites" },
  { slug: "duck-fat-chips", name: "Duck Fat Chips" },
  { slug: "shoestring-fries", name: "Rosemary Fries" },
  { slug: "mango-lassi", name: "Mango Lassi" },
];

export function SubmitRecipeModal({
  isOpen,
  defaultDishSlug = "daal-makhni",
  sessionUser,
  onClose,
  onRecipeCreated,
}: SubmitRecipeModalProps) {
  const [videoUrl, setVideoUrl] = useState("");
  const [slugState, setSlugState] = useState<{
    defaultProp: string;
    selected: string;
  }>({
    defaultProp: defaultDishSlug,
    selected: defaultDishSlug,
  });

  const canonicalDishSlug =
    slugState.defaultProp === defaultDishSlug
      ? slugState.selected
      : defaultDishSlug;

  const setCanonicalDishSlug = (nextSlug: string) => {
    setSlugState({ defaultProp: defaultDishSlug, selected: nextSlug });
  };
  const [title, setTitle] = useState("");
  const [creatorName, setCreatorName] = useState(
    sessionUser?.displayName ?? ""
  );
  const [creatorHandle, setCreatorHandle] = useState(
    sessionUser?.handle ?? ""
  );
  const [creatorType, setCreatorType] = useState<
    "Chef" | "Home Cook" | "Foodie Creator"
  >("Home Cook");
  const [formatBadge, setFormatBadge] =
    useState<RecipeFormatBadge>("60s Short");
  const [difficulty, setDifficulty] = useState<
    "Easy Weeknight" | "Weekend Project" | "Masterclass"
  >("Easy Weeknight");
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(15);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(30);
  const [servings, setServings] = useState(4);
  const [estimatedHomeCostPerServeAud, setEstimatedHomeCostPerServeAud] =
    useState(4.5);
  const [australianGrocerTip, setAustralianGrocerTip] = useState("");
  const [chefSecretTip, setChefSecretTip] = useState("");
  const [ingredientsText, setIngredientsText] = useState(
    "Whole black urad dal | 250g\nCultured butter | 60g\nRoma tomato passata | 300g"
  );
  const [stepsText, setStepsText] = useState(
    "Soak lentils overnight and simmer until skins split.\nCook ginger-garlic and tomato passata until oil separates.\nSimmer uncovered 20 minutes and finish with toasted kasuri methi."
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const parsedPreview = useMemo(() => {
    if (!videoUrl.trim()) return null;
    return parseRecipeVideoUrl(videoUrl);
  }, [videoUrl]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const ingredients = ingredientsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [itemPart, amountPart] = line.split("|");
          return {
            item: (itemPart ?? line).trim(),
            amount: (amountPart ?? "to taste").trim(),
            essential: true,
          };
        });

      const steps = stepsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const matchedCat = DISH_CATEGORY_OPTIONS.find(
        (c) => c.slug === canonicalDishSlug
      );

      const res = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoUrl,
          canonicalDishSlug,
          canonicalDishName: matchedCat?.name,
          title,
          creatorName: creatorName.trim() || "Aussie Home Cook",
          creatorHandle: creatorHandle.trim() || undefined,
          creatorType,
          formatBadge: parsedPreview?.valid ? formatBadge : undefined,
          difficulty,
          prepTimeMinutes,
          cookTimeMinutes,
          servings,
          estimatedHomeCostPerServeAud,
          hookLine: chefSecretTip,
          australianGrocerTip,
          chefSecretTip,
          ingredients,
          steps,
        }),
      });

      const payload = await res.json();
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Failed to publish recipe video.");
      }

      onRecipeCreated(payload.recipe as RecipeVideo);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to publish recipe video."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-recipe-modal-title"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#FAF8F5] shadow-2xl border border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-stone-900 px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Film className="h-3.5 w-3.5" />
                <span>Community & Chef Recipe Companion</span>
              </div>
              <h2
                id="submit-recipe-modal-title"
                className="mt-1 font-editorial text-2xl font-bold"
              >
                Submit a YouTube, Shorts, Reel, or TikTok Recipe
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close submit recipe modal"
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4"
        >
          {/* Video URL + Auto Platform Detector */}
          <div>
            <label
              htmlFor="recipe-video-url"
              className="block text-xs font-bold text-stone-800 mb-1"
            >
              Video URL (YouTube, YouTube Shorts, Instagram Reel, or TikTok)
            </label>
            <input
              id="recipe-video-url"
              type="url"
              required
              value={videoUrl}
              onChange={(e) => {
                const val = e.target.value;
                setVideoUrl(val);
                const parsed = parseRecipeVideoUrl(val);
                if (parsed.valid) {
                  setFormatBadge(parsed.suggestedFormatBadge);
                }
              }}
              placeholder="https://www.youtube.com/watch?v=meb9_vN8G_Q or https://www.instagram.com/reel/..."
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs text-stone-900 focus:outline-2 focus:outline-orange-700"
            />

            {parsedPreview && (
              <div className="mt-1.5 text-[11px]">
                {parsedPreview.valid ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-800 border border-emerald-200">
                    <Sparkles className="h-3 w-3" />
                    Detected {parsedPreview.videoPlatform}
                    {parsedPreview.youtubeVideoId
                      ? ` (Embed ID: ${parsedPreview.youtubeVideoId})`
                      : " (External Social Link)"}
                  </span>
                ) : (
                  <span className="text-rose-700 font-medium">
                    {parsedPreview.error}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="recipe-dish-category"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Dish Category
              </label>
              <select
                id="recipe-dish-category"
                value={canonicalDishSlug}
                onChange={(e) => setCanonicalDishSlug(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900"
              >
                {DISH_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.slug} value={opt.slug}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="recipe-format-badge"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Format Style
              </label>
              <select
                id="recipe-format-badge"
                value={formatBadge}
                onChange={(e) =>
                  setFormatBadge(e.target.value as RecipeFormatBadge)
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900"
              >
                <option value="Full Masterclass">Full Masterclass</option>
                <option value="60s Short">60s Short</option>
                <option value="Chef Secret">Chef Secret</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="recipe-title-input"
              className="block text-xs font-bold text-stone-800 mb-1"
            >
              Recipe Video Title
            </label>
            <input
              id="recipe-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 35-Minute Smoky Stove-Top Daal Makhni for Sydney Apartments"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs text-stone-900"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="recipe-creator-name"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Creator Name
              </label>
              <input
                id="recipe-creator-name"
                type="text"
                required
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="e.g. Ananya Rao"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-creator-handle"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Handle
              </label>
              <input
                id="recipe-creator-handle"
                type="text"
                value={creatorHandle}
                onChange={(e) => setCreatorHandle(e.target.value)}
                placeholder="@ananya_cooks"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-creator-type"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Creator Role
              </label>
              <select
                id="recipe-creator-type"
                value={creatorType}
                onChange={(e) =>
                  setCreatorType(
                    e.target.value as "Chef" | "Home Cook" | "Foodie Creator"
                  )
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900"
              >
                <option value="Home Cook">Home Cook</option>
                <option value="Chef">Chef</option>
                <option value="Foodie Creator">Foodie Creator</option>
              </select>
            </div>
          </div>

          {/* Difficulty, Prep/Cook Mins, Servings, Est AUD Cost */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
            <div className="col-span-2 sm:col-span-1">
              <label
                htmlFor="recipe-difficulty"
                className="block text-[11px] font-bold text-stone-700 mb-1"
              >
                Difficulty
              </label>
              <select
                id="recipe-difficulty"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(
                    e.target.value as
                      | "Easy Weeknight"
                      | "Weekend Project"
                      | "Masterclass"
                  )
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-2 py-2 text-xs font-medium text-stone-900"
              >
                <option value="Easy Weeknight">Easy Weeknight</option>
                <option value="Weekend Project">Weekend Project</option>
                <option value="Masterclass">Masterclass</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="recipe-prep-mins"
                className="block text-[11px] font-bold text-stone-700 mb-1"
              >
                Prep (m)
              </label>
              <input
                id="recipe-prep-mins"
                type="number"
                min={2}
                max={240}
                value={prepTimeMinutes}
                onChange={(e) => setPrepTimeMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-cook-mins"
                className="block text-[11px] font-bold text-stone-700 mb-1"
              >
                Cook (m)
              </label>
              <input
                id="recipe-cook-mins"
                type="number"
                min={2}
                max={480}
                value={cookTimeMinutes}
                onChange={(e) => setCookTimeMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-servings"
                className="block text-[11px] font-bold text-stone-700 mb-1"
              >
                Serves
              </label>
              <input
                id="recipe-servings"
                type="number"
                min={1}
                max={12}
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-cost-aud"
                className="block text-[11px] font-bold text-stone-700 mb-1"
              >
                $AUD/Serve
              </label>
              <input
                id="recipe-cost-aud"
                type="number"
                step="0.1"
                min={1}
                max={40}
                value={estimatedHomeCostPerServeAud}
                onChange={(e) =>
                  setEstimatedHomeCostPerServeAud(Number(e.target.value))
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs text-stone-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="recipe-secret-tip"
              className="block text-xs font-bold text-stone-800 mb-1"
            >
              Chef / Culinary Physics Secret Tip
            </label>
            <input
              id="recipe-secret-tip"
              type="text"
              required
              value={chefSecretTip}
              onChange={(e) => setChefSecretTip(e.target.value)}
              placeholder="e.g. Simmer uncovered for the final 15 mins to emulsify lentil starch naturally."
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs text-stone-900"
            />
          </div>

          <div>
            <label
              htmlFor="recipe-grocer-tip"
              className="block text-xs font-bold text-stone-800 mb-1"
            >
              Australian Grocer Tip (Coles/Woolies or Local Specialty Store)
            </label>
            <input
              id="recipe-grocer-tip"
              type="text"
              value={australianGrocerTip}
              onChange={(e) => setAustralianGrocerTip(e.target.value)}
              placeholder="e.g. Whole black urad is $4.50/kg at Harris Park or Clayton Indian grocers."
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs text-stone-900"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="recipe-ingredients-box"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Ingredients (one per line: Item | Amount)
              </label>
              <textarea
                id="recipe-ingredients-box"
                rows={4}
                required
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-steps-box"
                className="block text-xs font-bold text-stone-800 mb-1"
              >
                Method Steps (one per line)
              </label>
              <textarea
                id="recipe-steps-box"
                rows={4}
                required
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs text-stone-900"
              />
            </div>
          </div>

          {errorMessage && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 border border-rose-200">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-5 py-3 text-xs font-extrabold text-white shadow-xs hover:bg-orange-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {submitting ? "Publishing Recipe Video…" : "Publish Recipe Video"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
