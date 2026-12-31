/**
 * Homepage sidebar filter — re-renders the posts list in place (no navigation).
 *
 * Clicking a filter debounces the fetch to `/api/catalog` and swaps the grid
 * content. Non-article filters (assets) render compact cards without
 * thumbnails.
 */

import { BADGE_CLASS, BADGE_TONE_CLASS, badgeTone } from "../lib/badges";
import { fillerVisibility, gridFillers, type GridFiller } from "../lib/grid";

interface CatalogItem {
  title: string;
  description: string;
  url: string;
  badge?: string;
  tone?: string;
  image?: string | null;
  date?: string | null;
  meta?: string;
}

interface CatalogResponse {
  contentType: "posts" | "assets";
  total: number;
  items: CatalogItem[];
}

const COPY_ICON =
  '<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';

// Lucide ArrowRight, sama dengan ikon footer kartu di /assets.
const ARROW_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';

const el = <T extends HTMLElement>(tag: string, className: string, text?: string): T => {
  const node = document.createElement(tag) as T;
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const link = (href: string, className: string, children: Node[]): HTMLAnchorElement => {
  const a = el<HTMLAnchorElement>("a", className);
  a.href = href;
  children.forEach((c) => a.appendChild(c));
  return a;
};

const badge = (text: string, tone?: string): HTMLElement => el<HTMLElement>("span", `${BADGE_CLASS} ${BADGE_TONE_CLASS[badgeTone(tone)]}`, text);

function postCard(item: CatalogItem): HTMLElement {
  const article = el<HTMLElement>("article", "flex flex-col items-start gap-5 transition hover:-translate-y-0.5");

  const media = el<HTMLElement>(
    "a",
    "flex aspect-391/249 w-full items-center justify-center overflow-hidden rounded-3xl border border-coc-line bg-coc-line text-coc-muted-soft transition duration-200 hover:scale-[1.02]",
  );
  media.setAttribute("aria-label", `Baca artikel ${item.title}`);
  media.setAttribute("title", item.title);
  media.setAttribute("href", item.url);
  if (item.image) {
    const img = el<HTMLImageElement>("img", "h-full w-full object-cover");
    img.src = item.image;
    img.alt = item.title;
    img.loading = "lazy";
    media.appendChild(img);
  } else {
    media.innerHTML = COPY_ICON;
  }
  article.appendChild(media);

  const body = el<HTMLElement>("div", "flex flex-col items-start gap-3");
  body.appendChild(badge(item.badge ?? "Artikel", item.tone));
  const h3 = el<HTMLElement>("h3", "text-xl font-bold leading-7 text-coc-text");
  h3.appendChild(link(item.url, "hover:text-coc-accent-text", [document.createTextNode(item.title)]));
  body.appendChild(h3);
  if (item.description) {
    body.appendChild(el<HTMLElement>("p", "line-clamp-2 text-base leading-6 text-coc-muted", item.description));
  }
  if (item.date) {
    body.appendChild(el<HTMLElement>("span", "text-xs text-coc-text-tertiary", item.date));
  }
  article.appendChild(body);
  return article;
}

function assetCard(item: CatalogItem): HTMLElement {
  const card = el<HTMLElement>(
    "article",
    "group flex h-full flex-col overflow-hidden rounded-3xl border border-coc-line bg-coc-surface transition-all duration-300",
  );
  const body = el<HTMLElement>("div", "flex grow flex-col p-6");
  const tag = badge(item.badge ?? "", item.tone);
  tag.classList.add("mb-4");
  body.appendChild(tag);
  const h3 = el<HTMLElement>("h3", "mb-2 text-xl font-bold leading-7 text-coc-text transition-colors group-hover:text-coc-accent-text");
  h3.appendChild(link(item.url, "", [document.createTextNode(item.title)]));
  body.appendChild(h3);
  if (item.description) {
    body.appendChild(el<HTMLElement>("p", "mb-6 line-clamp-2 grow text-sm text-coc-muted", item.description));
  }
  const footer = el<HTMLElement>("div", "mt-auto flex items-center justify-between border-t border-coc-line pt-4");
  footer.appendChild(el<HTMLElement>("span", "text-sm font-bold text-coc-success", item.meta ?? "Gratis"));
  const go = el<HTMLElement>(
    "a",
    "flex size-8 items-center justify-center rounded-full bg-coc-bg text-coc-text-tertiary transition-colors group-hover:bg-coc-accent group-hover:text-coc-text",
  );
  go.setAttribute("href", item.url);
  go.setAttribute("aria-label", `Lihat ${item.title}`);
  go.innerHTML = ARROW_ICON;
  footer.appendChild(go);
  body.appendChild(footer);
  card.appendChild(body);
  return card;
}

function skeletonGrid(count = 6): HTMLElement {
  const grid = el<HTMLElement>("div", "grid gap-10 sm:grid-cols-2 lg:gap-x-14 lg:gap-y-12");
  for (let i = 0; i < count; i++) {
    const card = el<HTMLElement>("div", "flex flex-col items-start gap-5");
    card.appendChild(el<HTMLElement>("div", "skeleton aspect-391/249 w-full rounded-3xl"));
    const text = el<HTMLElement>("div", "w-full space-y-2");
    text.appendChild(el<HTMLElement>("div", "skeleton h-4 w-20 rounded-full"));
    text.appendChild(el<HTMLElement>("div", "skeleton h-6 w-3/4"));
    text.appendChild(el<HTMLElement>("div", "skeleton h-4 w-1/2"));
    card.appendChild(text);
    grid.appendChild(card);
  }
  return grid;
}

/**
 * Placeholder statis pengisi baris terakhir grid hasil filter. Markup sama
 * dengan SkeletonCard.astro (variant "article" / "card"); samakan bila diubah.
 */
function skeletonFiller(filler: GridFiller, variant: "article" | "card"): HTMLElement | null {
  const visibility = fillerVisibility(filler);
  if (!visibility) return null;
  if (variant === "card") {
    const card = el<HTMLElement>(
      "div",
      `pointer-events-none hidden select-none flex-col overflow-hidden rounded-3xl border border-dashed border-coc-line bg-coc-surface/60 ${visibility}`,
    );
    card.setAttribute("aria-hidden", "true");
    const body = el<HTMLElement>("div", "flex grow flex-col p-6");
    ["mb-4 h-6 w-24 rounded-full bg-coc-line/60", "mb-3 h-6 w-3/4 rounded-md bg-coc-line/60", "mb-2 h-3 w-full rounded bg-coc-line/40", "mb-6 h-3 w-2/3 rounded bg-coc-line/40"].forEach((c) =>
      body.appendChild(el<HTMLElement>("div", c)),
    );
    const footer = el<HTMLElement>("div", "mt-auto flex items-center justify-between border-t border-dashed border-coc-line pt-4");
    footer.appendChild(el<HTMLElement>("div", "h-4 w-16 rounded bg-coc-line/40"));
    footer.appendChild(el<HTMLElement>("div", "size-8 rounded-full bg-coc-line/40"));
    body.appendChild(footer);
    card.appendChild(body);
    return card;
  }
  const card = el<HTMLElement>("div", `pointer-events-none hidden select-none flex-col gap-5 ${visibility}`);
  card.setAttribute("aria-hidden", "true");
  card.appendChild(el<HTMLElement>("div", "aspect-391/249 w-full rounded-3xl border border-dashed border-coc-line bg-coc-line/30"));
  const text = el<HTMLElement>("div", "flex flex-col gap-3");
  ["h-6 w-3/4 rounded-md bg-coc-line/60", "h-3 w-full rounded bg-coc-line/40", "h-3 w-2/3 rounded bg-coc-line/40", "h-3 w-24 rounded bg-coc-line/40"].forEach((c) =>
    text.appendChild(el<HTMLElement>("div", c)),
  );
  card.appendChild(text);
  return card;
}

function errorState(): HTMLElement {
  const wrap = el<HTMLElement>("div", "flex flex-col items-center justify-center rounded-3xl border border-coc-line bg-coc-surface px-6 py-14 text-center");
  wrap.appendChild(el<HTMLElement>("p", "mb-3 text-lg font-bold text-coc-text", "Terjadi kesalahan"));
  wrap.appendChild(el<HTMLElement>("p", "mb-6 max-w-sm text-sm text-coc-muted", "Gagal memuat hasil filter. Periksa koneksi kamu lalu coba lagi."));
  const retry = el<HTMLButtonElement>("button", "rounded-full bg-coc-dark px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-black", "Coba Lagi");
  retry.type = "button";
  wrap.appendChild(retry);
  return wrap;
}

export function initHomeFilter() {
  const grid = document.querySelector<HTMLElement>("[data-home-grid]");
  if (!grid) return;
  const gridWithFlag = grid as HTMLElement & { __homeFilterInit?: boolean };
  if (gridWithFlag.__homeFilterInit) return;
  gridWithFlag.__homeFilterInit = true;

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-filter]"));
  if (buttons.length === 0) return;

  const status = document.querySelector<HTMLElement>("[data-filter-status]");
  const statusName = status?.querySelector<HTMLElement>("[data-filter-name]");
  const statusCount = status?.querySelector<HTMLElement>("[data-filter-count]");
  const reset = status?.querySelector<HTMLButtonElement>("[data-filter-reset]");
  const assetsLink = status?.querySelector<HTMLElement>("[data-filter-assets-link]");
  const hero = document.querySelector<HTMLElement>("[data-home-featured]");

  let debounceTimer: number | undefined;
  let requestSeq = 0;
  let activeFilter = "all";

  const render = (data: CatalogResponse) => {
    grid.textContent = "";
    if (data.items.length === 0) {
      const empty = el<HTMLElement>("div", "flex flex-col items-center justify-center rounded-3xl border border-coc-line bg-coc-surface px-6 py-14 text-center");
      empty.appendChild(el<HTMLElement>("p", "text-lg font-semibold text-coc-text", "Belum ada konten untuk filter ini."));
      empty.appendChild(el<HTMLElement>("p", "mt-2 max-w-sm text-sm text-coc-muted", "Coba pilih kategori lain atau lihat semua artikel."));
      grid.appendChild(empty);
    } else {
      const list = el<HTMLElement>("div", "grid gap-10 sm:grid-cols-2 lg:gap-x-14 lg:gap-y-12");
      data.items.forEach((item) => {
        list.appendChild(data.contentType === "assets" ? assetCard(item) : postCard(item));
      });
      // Grid hasil filter `sm:grid-cols-2`: isi slot kosong di baris terakhir.
      const variant = data.contentType === "assets" ? "card" : "article";
      gridFillers(data.items.length, { sm: 2 }).forEach((filler) => {
        const node = skeletonFiller(filler, variant);
        if (node) list.appendChild(node);
      });
      grid.appendChild(list);
    }
  };

  const showError = () => {
    grid.textContent = "";
    const err = errorState();
    grid.appendChild(err);
    err.querySelector("button")?.addEventListener("click", () => {
      void load(activeFilter);
    });
  };

  const updateStatus = (name: string, total: number, isActive: boolean, cat: string) => {
    if (!status) return;
    if (!isActive) {
      status.classList.add("hidden");
      return;
    }
    status.classList.remove("hidden");
    if (statusName) statusName.textContent = name;
    if (statusCount) statusCount.textContent = String(total);
    if (assetsLink) assetsLink.classList.toggle("hidden", cat !== "assets");
  };

  const filterName = (cat: string): string => {
    const btn = buttons.find((b) => b.dataset.filter === cat);
    return btn?.dataset.name ?? (cat === "all" ? "Semua Artikel" : cat);
  };

  const load = async (cat: string) => {
    const seq = ++requestSeq;
    grid.textContent = "";
    grid.appendChild(skeletonGrid());
    try {
      const res = await fetch(`/api/catalog?cat=${encodeURIComponent(cat)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as CatalogResponse;
      // Ignore stale responses — a newer filter selection may be in flight.
      if (seq !== requestSeq) return;
      render(data);
      updateStatus(filterName(cat), data.total, cat !== "all", cat);
    } catch {
      if (seq !== requestSeq) return;
      showError();
      updateStatus(filterName(cat), 0, cat !== "all", cat);
    }
  };

  const setActive = (cat: string) => {
    activeFilter = cat;
    buttons.forEach((btn) => {
      const isActive = btn.dataset.filter === cat;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-current", isActive ? "true" : "false");
    });
    // Move the featured article out of the way so the filtered results are
    // immediately visible (it comes back when the filter is reset).
    hero?.classList.toggle("hidden", cat !== "all");
  };

  const applyFilter = (cat: string) => {
    setActive(cat);
    // Instant feedback: swap in the skeleton right away, then debounce the
    // actual fetch so rapid clicks don't hammer the API.
    grid.textContent = "";
    grid.appendChild(skeletonGrid());
    if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      void load(cat);
    }, 180);
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.filter ?? "all";
      applyFilter(cat);
    });
  });

  reset?.addEventListener("click", () => {
    const allBtn = buttons.find((b) => b.dataset.filter === "all");
    if (allBtn) {
      applyFilter("all");
      allBtn.scrollIntoView({ block: "nearest" });
    }
  });
}
