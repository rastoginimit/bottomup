/**
 * Client- and server-safe URL & image sink guards preventing `javascript:`,
 * `data:`, protocol-relative `//`, and credential-bearing URLs in DOM sinks.
 */

export function toSafeExternalHttpsUrl(
  rawUrl?: string | null
): string | null {
  if (!rawUrl || typeof rawUrl !== "string") {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isSafeDishImageUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== "string") {
    return false;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }

  // Allow clean local relative asset paths (single leading `/`, never `//` or `\`)
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\")
  ) {
    return true;
  }

  return toSafeExternalHttpsUrl(trimmed) !== null;
}
