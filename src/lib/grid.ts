/**
 * Slot kosong di baris terakhir grid kartu. `cols` = jumlah kolom per
 * breakpoint Tailwind (mobile selalu 1 kolom). Tiap filler menandai
 * breakpoint tempat ia tampil, jadi halaman cukup render jumlah maksimum
 * lalu menyembunyikannya lewat CSS (lihat fillerVisibility).
 */
export type Breakpoint = "sm" | "md" | "lg";
export type GridCols = Partial<Record<Breakpoint, number>>;
export type GridFiller = Partial<Record<Breakpoint, boolean>>;

const BREAKPOINTS: Breakpoint[] = ["sm", "md", "lg"];

/** Default: grid aset/snippet `sm:grid-cols-2 lg:grid-cols-3`. */
export function gridFillers(count: number, cols: GridCols = { sm: 2, lg: 3 }): GridFiller[] {
  if (count <= 0) return [];
  const used = BREAKPOINTS.filter((bp) => cols[bp]);
  const needed = Object.fromEntries(
    used.map((bp) => [bp, (cols[bp]! - (count % cols[bp]!)) % cols[bp]!]),
  ) as Record<Breakpoint, number>;
  const total = Math.max(0, ...used.map((bp) => needed[bp]));
  return Array.from({ length: total }, (_, i) =>
    Object.fromEntries(used.map((bp) => [bp, i < needed[bp]])),
  );
}

// Nama class utuh agar terdeteksi Tailwind (bukan `${bp}:flex`).
const SHOW: Record<Breakpoint, string> = { sm: "sm:flex", md: "md:flex", lg: "lg:flex" };
const HIDE: Record<Breakpoint, string> = { sm: "sm:hidden", md: "md:hidden", lg: "lg:hidden" };

/**
 * Class visibilitas untuk satu filler: tersembunyi di mobile, lalu tampil/
 * sembunyi hanya di breakpoint yang statusnya berubah. Pasangkan dengan
 * class dasar `hidden`. String kosong = filler tidak pernah tampil.
 */
export function fillerVisibility(filler: GridFiller): string {
  let visible = false;
  const classes: string[] = [];
  for (const bp of BREAKPOINTS) {
    const want = filler[bp];
    if (want === undefined || want === visible) continue;
    classes.push(want ? SHOW[bp] : HIDE[bp]);
    visible = want;
  }
  return classes.join(" ");
}
