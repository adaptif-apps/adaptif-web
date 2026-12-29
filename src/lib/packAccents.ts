export interface PackAccentConfig {
  accent: string;
  glow: string;
  soft: string;
}

/**
 * Unified Adaptif Brand Style cyan accent.
 * All Campaign Template Packs share the website's signature cyan palette
 * instead of per-pack custom colors.
 */
export const GLOBAL_CYAN_ACCENT: PackAccentConfig = {
  accent: "#48c8ff",
  glow: "rgba(72, 200, 255, 0.34)",
  soft: "rgba(72, 200, 255, 0.2)",
};

export function getPackAccent(_archetype?: string | null | undefined): PackAccentConfig {
  return GLOBAL_CYAN_ACCENT;
}
