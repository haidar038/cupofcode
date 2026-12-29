// @ts-check

import { readdirSync } from "node:fs";
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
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

// https://astro.build/config
export default defineConfig({
    output: 'server',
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
                // Halaman 2+ listing aset/snippet bertag noindex (lihat [page].astro).
                // `page` di sini URL lengkap, jadi cek pathname-nya.
                !/^\/(assets|snippets)\/\d+\/?$/.test(new URL(page).pathname),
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
