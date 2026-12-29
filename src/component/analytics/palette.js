/**
 * Chart palettes, resolved in JS rather than CSS: the charts are inline SVG
 * that gets serialized for the PNG export, and a detached SVG carries no
 * stylesheet, so colours have to be presentation attributes for the exported
 * image to look like the screen.
 *
 * `surface` is --panel from index.css. Every mark below was validated against
 * it with the dataviz `validate_palette.js`, separately for each mode:
 *
 *   accent + selection, --pairs all ... pass (colour-blind ΔE 14.9 at worst in
 *     light; green with orange, the obvious pair, only managed 8)
 *   heat, --ordinal ................... pass (even steps, faintest 2.1:1)
 */
export const PALETTES = {
  light: {
    surface: "#ffffff",
    accent: "#2f7d47",
    selection: "#8b3fc4",
    textPrimary: "#18211b",
    textSecondary: "#536051",
    textMuted: "#5f6b5d",
    grid: "#e3e9de",
    axis: "#c3cdbd",
    empty: "#e9eee5",
    brushFill: "rgba(47, 125, 71, 0.10)",
    outOfRange: "rgba(255, 255, 255, 0.66)",
    // Weakest to strongest: more contributions stand out more from the surface
    heat: ["#8dbf8b", "#5a9d66", "#2f7544", "#144a27"],
  },
  dark: {
    surface: "#1d2520",
    accent: "#5aa56a",
    selection: "#a277e0",
    textPrimary: "#e9efe6",
    textSecondary: "#a6b3a2",
    textMuted: "#a6b3a2",
    grid: "#2f3932",
    axis: "#46524a",
    empty: "#2a342d",
    brushFill: "rgba(90, 165, 106, 0.16)",
    outOfRange: "rgba(29, 37, 32, 0.66)",
    heat: ["#3a7a4c", "#5c9f69", "#86c088", "#bfe3b0"],
  },
};
