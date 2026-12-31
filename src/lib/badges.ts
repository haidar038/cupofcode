/**
 * Satu gaya badge untuk semua kartu listing (beranda, artikel, aset, snippet).
 * Dipakai Badge.astro (render server) dan home-filter.ts (kartu yang dirender
 * ulang di klien), jadi kelasnya ditulis lengkap agar terbaca Tailwind.
 */
export type BadgeTone = "yellow" | "green" | "pink";

export const BADGE_CLASS = "inline-flex w-fit items-center rounded-full px-3 py-1 text-xs leading-4 text-coc-text";

export const BADGE_TONE_CLASS: Record<BadgeTone, string> = {
  yellow: "bg-coc-tag-yellow",
  green: "bg-coc-tag-green",
  pink: "bg-coc-tag-pink",
};

/** Tone tak dikenal jatuh ke kuning (warna merek). */
export const badgeTone = (tone?: string): BadgeTone => (tone === "green" || tone === "pink" ? tone : "yellow");

/** Tone badge per tipe aset digital. */
export const ASSET_TYPE_TONES: Record<string, BadgeTone> = {
  component: "yellow",
  prompt: "pink",
  skill: "green",
};

/** Tone badge per bahasa snippet. */
export const LANGUAGE_TONES: Record<string, BadgeTone> = {
  javascript: "yellow",
  typescript: "green",
  css: "pink",
  html: "pink",
};
