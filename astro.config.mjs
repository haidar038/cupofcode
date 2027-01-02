// @ts-check

import { readdirSync } from "node:fs";
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import keystatic from '@keystatic/astro';
import vercel from '@astrojs/vercel';
import sentry from '@sentry/astro';
import { contentLastmod, readContentEntries } from './src/lib/content-dates.ts';

// Id kategori = nama file JSON di src/content/categories (slug Keystatic).
const categoryIds = readdirSync('./src/content/categories')
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));

// lastmod sitemap hanya untuk post: updateDate ?? publishDate. Halaman tanpa
// tanggal konten asli (home, listing, aset, snippet, statis) dibiarkan kosong;
// reviewDate tidak dihitung karena review tanpa perubahan isi bukan modifikasi.
const postLastmod = new Map();
for (const entry of readContentEntries('./src/content/posts')) {
    const lastmod = contentLastmod(entry.data);
    if (lastmod) postLastmod.set(`/posts/${entry.id}`, lastmod);
}

// Subset latin Google Fonts (unicode-range sama dengan css2 Google).
const latinUnicodeRange = [
    'U+0000-00FF', 'U+0131', 'U+0152-0153', 'U+02BB-02BC', 'U+02C6', 'U+02DA', 'U+02DC', 'U+0304', 'U+0308',
    'U+0329', 'U+2000-206F', 'U+20AC', 'U+2122', 'U+2191', 'U+2193', 'U+2212', 'U+2215', 'U+FEFF', 'U+FFFD',
];
// https://astro.build/config
export default defineConfig({
    output: 'server',
    // Font self-host (file woff2 latin dari Google Fonts, lisensi OFL di
    // src/assets/fonts). Dipasang lewat <Font /> di BaseHead; hasil build ada di
    // /_astro/fonts/ sehingga ikut Cache-Control immutable dari vercel.json.
    fonts: [
        {
            provider: fontProviders.local(),
            name: 'Cal Sans',
            cssVariable: '--font-cal-sans',
            fallbacks: ['system-ui', 'sans-serif'],
            options: {
                variants: [
                    {
                        src: ['./src/assets/fonts/cal-sans-latin-400.woff2'],
                        weight: 400,
                        style: 'normal',
                        display: 'swap',
                        unicodeRange: latinUnicodeRange,
                    },
                ],
            },
        },
        {
            provider: fontProviders.local(),
            name: 'Inter',
            cssVariable: '--font-inter',
            fallbacks: ['Arial', 'sans-serif'],
            options: {
                variants: [
                    {
                        // Satu file variable untuk bobot 400–700 (sama seperti Google).
                        src: ['./src/assets/fonts/inter-latin-wght.woff2'],
                        weight: '400 700',
                        style: 'normal',
                        display: 'swap',
                        unicodeRange: latinUnicodeRange,
                    },
                ],
            },
        },
    ],
    // Google mengganti Gems dengan Skills (akun pribadi, Nov–Des 2026).
    // URL lama dipertahankan lewat 301 agar link luar & ranking ikut pindah.
    // /assets/gems/* ada di vercel.json: adapter Vercel tidak mengisi param
    // `[...slug]` di destination yang bukan route nyata (Location jadi literal).
    redirects: {
        '/posts/cara-membuat-custom-gems-di-gemini': {
            status: 301,
            destination: '/posts/cara-membuat-skills-di-gemini',
        },
        // Slug evergreen: tahun cukup di judul, URL tidak perlu ganti tiap tahun.
        '/posts/roadmap-jadi-web-developer-yang-relevan-di-2026': {
            status: 301,
            destination: '/posts/roadmap-jadi-web-developer',
        },
    },
    markdown: {
        shikiConfig: {
            theme: 'one-dark-pro',
            wrap: true,
        }
    },
    site: import.meta.env.PUBLIC_SITE_URL || 'https://cupofcode.cc',
    image: {
        remotePatterns: [
            { protocol: 'https', hostname: 'images.unsplash.com' },
            { protocol: 'https', hostname: 'res.cloudinary.com' },
        ],
    },
    integrations: [
        sitemap({
            // Pakai startsWith untuk path prefix yang akurat (avoid false match)
            filter: (page) =>
                !page.startsWith('/keystatic') &&
                !page.startsWith('/api/') &&
                !page.startsWith('/_astro/') &&
                page !== '/404' &&
                // Halaman 2+ listing artikel/aset/snippet bertag noindex (lihat [page].astro).
                // `page` di sini URL lengkap, jadi cek pathname-nya.
                !/^\/(assets|snippets|posts\/page)\/\d+\/?$/.test(new URL(page).pathname),
            // Serialize callback: tambahkan lastmod, priority, changefreq
            serialize(item) {
                const url = item.url;
                const rawPath = new URL(url).pathname;
                // Normalize trailing slash so '/about' and '/about/' match consistently
                const path = rawPath !== '/' && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath;

                // Default values
                let priority = 0.7;
                let changefreq = 'monthly';
                // Kunci map tanpa trailing slash, sama dengan `path`.
                const lastmod = postLastmod.get(path);

                // Homepage: highest priority
                if (path === '/') {
                    priority = 1.0;
                    changefreq = 'weekly';
                }
                // Listing pages
                else if (path === '/posts' || path === '/assets' || path === '/snippets') {
                    priority = 0.8;
                    changefreq = 'weekly';
                }
                // Category pages (+ halaman pagination-nya) — level listing
                else if (categoryIds.some((id) => path === `/posts/${id}` || path.startsWith(`/posts/${id}/`))) {
                    priority = 0.8;
                    changefreq = 'weekly';
                }
                // Detail pages (posts/articles) — high value
                else if (path.startsWith('/posts/')) {
                    priority = 0.9;
                    changefreq = 'monthly';
                }
                // Detail pages (assets, snippets) — medium value
                else if (path.startsWith('/assets/') || path.startsWith('/snippets/')) {
                    priority = 0.7;
                    changefreq = 'monthly';
                }
                // Static info pages
                else if (path === '/about' || path === '/contact' || path === '/editorial-policy') {
                    priority = 0.5;
                    changefreq = 'yearly';
                }
                // Legal pages
                else if (path === '/privacy' || path === '/terms') {
                    priority = 0.3;
                    changefreq = 'yearly';
                }

                // Emit URL tanpa trailing slash agar konsisten dengan canonical
                // yang dihasilkan BaseHead (Astro.url.pathname non-trailing).
                const finalUrl = path === '/' ? url : url.replace(/\/$/, '');

                return /** @type {import('@astrojs/sitemap').SitemapItem} */ ({
                    ...item,
                    url: finalUrl,
                    lastmod,
                    changefreq,
                    priority,
                });
            },
        }),
        react(),
        markdoc(),
        keystatic(),
        sentry({
            project: "javascript-astro",
            org: "cup-of-code-r9",
            authToken: import.meta.env.SENTRY_AUTH_TOKEN,
            sourceMapsUploadOptions: {
                enabled: Boolean(import.meta.env.SENTRY_AUTH_TOKEN),
            },
        })
    ],
    adapter: vercel({
        // Hanya berdampak di Windows (FS case-insensitive): @vercel/nft ikut
        // menelusuri probe `existsSync(".../cLiEnT.mjs")` milik Vite, lalu adapter
        // menyalinnya sebagai symlink ke client.mjs di folder yang sama. Bila
        // urutan trace menaruh cLiEnT.mjs lebih dulu, symlink itu menunjuk dirinya
        // sendiri dan copy client.mjs gagal ELOOP (build lokal kadang gagal).
        // Di Linux (CI/Vercel) file ini tidak ada di trace, jadi tanpa efek.
        excludeFiles: ['./node_modules/vite/dist/client/cLiEnT.mjs'],
    }),
    vite: {
        // Dev-only: allow HMR WebSocket reconnection after a dev-server restart.
        // Vite rotates `webSocketToken` on every server start, so a page that stays
        // open across a restart can never reconnect (400) and misses the reload
        // signal. The page then mixes modules from two optimization runs — two
        // React copies — which breaks every island with "Invalid hook call" /
        // "Cannot read properties of null (reading 'useState')" (see SearchBar).
        legacy: {
            skipWebSocketTokenCheck: true,
        },
        plugins: [tailwindcss()],
        // Required for Sentry sourcemap upload; .map files land in dist/client/_astro/
        build: {
            sourcemap: Boolean(import.meta.env.SENTRY_AUTH_TOKEN),
        },
        define: {
            __SENTRY_DEBUG__: false,
        },
    },
});
