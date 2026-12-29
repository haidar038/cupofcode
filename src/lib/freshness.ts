import { parseContentDate, toIsoDate, type ContentEntry, type Frontmatter } from "./content-dates";

/**
 * Pengingat konten yang lama tidak dicek ulang (fakta/versi tool bisa basi,
 * seperti Gems yang diganti Skills). Hanya peringatan, bukan gate build.
 */
export const STALE_AFTER_DAYS = 180;

const DAY_MS = 24 * 60 * 60 * 1000;
// Urutan prioritas "terakhir dicek": reviewDate ?? updateDate ?? publishDate.
const CHECK_FIELDS = ["reviewDate", "updateDate", "publishDate"] as const;

export type CheckField = (typeof CHECK_FIELDS)[number];

export interface FreshnessOptions {
  now?: Date;
  staleAfterDays?: number;
}

export interface StaleContent {
  file: string;
  /** YYYY-MM-DD; undefined kalau konten belum punya tanggal sama sekali. */
  lastChecked?: string;
  daysSince?: number;
  reason: string;
}

export function lastChecked(data: Frontmatter): { field: CheckField; date: Date } | undefined {
  for (const field of CHECK_FIELDS) {
    const date = parseContentDate(data[field]);
    if (date) return { field, date };
  }
  return undefined;
}

export function findStaleContent(
  entries: ContentEntry[],
  { now = new Date(), staleAfterDays = STALE_AFTER_DAYS }: FreshnessOptions = {},
): StaleContent[] {
  return entries.flatMap((entry): StaleContent[] => {
    const checked = lastChecked(entry.data);
    // Aset digital dan snippet tidak punya publishDate: tanpa reviewDate berarti belum pernah dicek.
    if (!checked) return [{ file: entry.file, reason: "belum pernah direview" }];
    const daysSince = Math.floor((now.getTime() - checked.date.getTime()) / DAY_MS);
    if (daysSince <= staleAfterDays) return [];
    return [
      {
        file: entry.file,
        lastChecked: toIsoDate(checked.date),
        daysSince,
        reason: `${checked.field} ${daysSince} hari lalu, batas ${staleAfterDays} hari`,
      },
    ];
  });
}
