/**
 * Slot kosong di baris terakhir grid kartu (1 kolom mobile, 2 kolom `sm`,
 * 3 kolom `lg`). Tiap filler menandai breakpoint tempat ia tampil, jadi
 * halaman cukup render jumlah maksimum lalu menyembunyikannya lewat CSS.
 */
export interface GridFiller {
  sm: boolean;
  lg: boolean;
}

export function gridFillers(count: number): GridFiller[] {
  if (count <= 0) return [];
  const sm = (2 - (count % 2)) % 2;
  const lg = (3 - (count % 3)) % 3;
  return Array.from({ length: Math.max(sm, lg) }, (_, i) => ({ sm: i < sm, lg: i < lg }));
}
