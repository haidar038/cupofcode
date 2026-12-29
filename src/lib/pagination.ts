/**
 * Listing /assets dan /snippets di-prerender, jadi `?page=N` tidak bisa dibaca
 * saat build. Halaman 1 = `/<base>`, halaman berikutnya = `/<base>/<n>`
 * (sama seperti pagination kategori post `/posts/<kategori>/<n>`).
 */
export const LISTING_PAGE_SIZE = 6;

export function totalPages(count: number, pageSize = LISTING_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(count / pageSize));
}

/** Nomor halaman yang butuh route sendiri (2..total); halaman 1 = index. */
export function extraPages(count: number, pageSize = LISTING_PAGE_SIZE): number[] {
  return Array.from({ length: totalPages(count, pageSize) - 1 }, (_, i) => i + 2);
}

export function listingHref(basePath: string, page: number): string {
  return page > 1 ? `${basePath}/${page}` : basePath;
}
