import {
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_LOCALE,
  SITE_TITLE,
  SITE_URL,
} from "../consts";

export const AUTHOR_NAME = "Haidar";
export const AUTHOR_ROLE = "Founder, Software Developer, dan UI/UX Designer";
export const AUTHOR_BIO =
  "Founder Cup of Code yang menulis tentang software development, UI/UX design, dan AI-assisted development.";
export const AUTHOR_URL = "/about#author";

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const AUTHOR_ID = `${SITE_URL}/#haidar`;

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).href;

/**
 * Canonical form of a request path: no trailing slash (except "/"). Astro
 * reports prerendered pages as "/about/", but the sitemap and internal links
 * use "/about", so every canonical / og:url / JSON-LD URL goes through this.
 */
export function canonicalPath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
}

/** Absolute canonical URL for a request path. */
export const canonicalUrl = (pathname: string) =>
  absoluteUrl(canonicalPath(pathname));

// OG image resolution for content pages: a custom per-entry `og_image`
// wins, then the entry's featured image, then the global default.
export function resolveOgImage(entry: {
  og_image?: string;
  featured_image?: string;
}): string {
  return entry.og_image || entry.featured_image || DEFAULT_OG_IMAGE;
}

// Satu blok per entitas (bukan @graph): tiap blok punya @context + @type
// sendiri sehingga validator sederhana tidak menandai "schema missing @type".
// Referensi antar-entitas tetap jalan via @id (Google menggabungkannya).
export function buildWebsiteSchemas() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      url: absoluteUrl("/"),
      name: SITE_TITLE,
      description: SITE_DESCRIPTION,
      inLanguage: SITE_LOCALE.replace("_", "-"),
      publisher: { "@id": ORGANIZATION_ID },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: "Cup of Code",
      url: absoluteUrl("/"),
      description:
        "Publikasi dan sumber belajar gratis tentang software development, UI/UX design, dan AI-assisted development.",
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/favicon.svg"),
      },
      founder: { "@id": AUTHOR_ID },
      sameAs: ["https://github.com/cupofcode", "https://twitter.com/cupofcode"],
    },
    {
      "@context": "https://schema.org",
      "@type": "Person",
      "@id": AUTHOR_ID,
      name: AUTHOR_NAME,
      url: absoluteUrl(AUTHOR_URL),
      jobTitle: AUTHOR_ROLE,
      description: AUTHOR_BIO,
      worksFor: { "@id": ORGANIZATION_ID },
    },
  ];
}
