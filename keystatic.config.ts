import { config, fields, collection } from "@keystatic/core";

interface ItemLabelProps {
  value: string;
}

// Config ini di-bundle ke admin UI di browser, jadi hanya env ber-prefix
// `PUBLIC_` yang terbaca di kedua sisi. Env tanpa prefix (mis. yang lama,
// `KEYSTATIC_STORAGE_KIND`) bernilai undefined di browser, sehingga admin UI
// selalu jatuh ke mode local walaupun server memakai mode github.
const storageKind = import.meta.env.PUBLIC_KEYSTATIC_STORAGE_KIND || "local";

const storage =
  storageKind === "github"
    ? {
      kind: "github" as const,
      repo: {
        owner: import.meta.env.PUBLIC_KEYSTATIC_GITHUB_OWNER || "haidar038",
        name: import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO || "cupofcode",
      },
    }
    : { kind: "local" as const };

export default config({
  storage,
  collections: {
    posts: collection({
      label: "Posts",
      slugField: "title",
      // Trailing slash = layout direktori `<slug>/index.mdoc` (sama dengan
      // snippets & disk). Tanpa slash, Keystatic mengharapkan file flat
      // `<slug>.mdoc` dan list admin jadi kosong.
      path: "src/content/posts/*/",
      format: { contentField: "content" },
      schema: {
        title: fields.slug({ name: { label: "Title" } }),
        description: fields.text({
          label: "Description",
          multiline: true,
          description: "Ringkasan singkat untuk kartu artikel & meta tag.",
        }),
        category: fields.relationship({
          label: "Category",
          collection: "categories",
          validation: { isRequired: true },
        }),
        publishDate: fields.date({ label: "Publish Date" }),
        updateDate: fields.date({ label: "Update Date (optional)" }),
        reviewDate: fields.date({
          label: "Terakhir Direview (Opsional)",
          description:
            "Isi saat fakta, versi tool, dan link di artikel sudah dicek ulang, walau isinya tidak berubah. Tidak mengubah tanggal di sitemap (itu Update Date). Lebih dari 180 hari tanpa review akan muncul di bun run check:freshness.",
        }),
        featured: fields.checkbox({
          label: "Featured Article",
          defaultValue: false,
        }),
        featured_image: fields.text({ label: "Featured Image URL (optional)" }),
        og_image: fields.text({
          label: "OG Image URL (optional, fallback: featured image)",
        }),
        content: fields.markdoc({ label: "Content" }),
      },
    }),
    categories: collection({
      label: "Categories",
      slugField: "name",
      path: "src/content/categories/*",
      format: { data: "json" },
      schema: {
        name: fields.slug({ name: { label: "Name" } }),
        label: fields.text({ label: "Label" }),
        tone: fields.select({
          label: "Tone",
          options: [
            { label: "Yellow", value: "yellow" },
            { label: "Green", value: "green" },
            { label: "Pink", value: "pink" },
          ],
          defaultValue: "yellow",
        }),
        // Wajib di content.config.ts (min. 40 karakter); dipakai sebagai
        // deskripsi halaman kategori. Tanpa field ini, kategori baru dari CMS
        // membuat build gagal.
        description: fields.text({
          label: "Description",
          multiline: true,
          description: "Deskripsi halaman kategori, minimal 40 karakter.",
          validation: { isRequired: true, length: { min: 40 } },
        }),
      },
    }),
    snippets: collection({
      label: "Snippet Library",
      slugField: "title",
      path: "src/content/snippets/*/",
      format: { contentField: "content" },
      schema: {
        title: fields.text({ label: "Judul Snippet" }),
        description: fields.text({
          label: "Deskripsi Singkat",
          validation: { isRequired: true },
        }),
        language: fields.select({
          label: "Bahasa Pemrograman",
          options: [
            { label: "TypeScript", value: "typescript" },
            { label: "JavaScript", value: "javascript" },
            { label: "CSS", value: "css" },
            { label: "HTML", value: "html" },
          ],
          defaultValue: "typescript",
        }),
        content: fields.markdoc({
          label: "Isi Kode & Dokumentasi",
        }),
        reviewDate: fields.date({
          label: "Terakhir Direview (Opsional)",
          description:
            "Isi saat kode sudah dijalankan ulang dengan versi terbaru dan dicek ke dokumentasi resmi, walau tidak ada yang berubah. Tidak mengubah tanggal di sitemap. Snippet tanpa tanggal ini atau yang lebih dari 180 hari muncul di bun run check:freshness.",
        }),
        featured_image: fields.text({
          label: "Featured Image URL (Opsional)",
        }),
        og_image: fields.text({
          label: "OG Image URL (Opsional, fallback: default)",
        }),
      },
    }),
    digitalAssets: collection({
      label: "Digital Assets",
      slugField: "title",
      // `**/` untuk layout nested `<type>/<slug>/index.mdoc`
      // (skills/…, prompts/…, ui-components/…); `*/` hanya satu level.
      path: "src/content/digital-assets/**/",
      format: { contentField: "content" },
      schema: {
        title: fields.slug({ name: { label: "Nama Aset" } }),
        description: fields.text({
          label: "Deskripsi Singkat",
          multiline: true,
          validation: { isRequired: true },
        }),
        type: fields.select({
          label: "Tipe Aset",
          description:
            "Pilih tipe aset untuk mengaktifkan UI yang sesuai di website.",
          options: [
            { label: "UI Component", value: "component" },
            { label: "AI Prompt", value: "prompt" },
            { label: "AI Skills", value: "skill" },
          ],
          defaultValue: "component",
        }),
        isFree: fields.checkbox({
          label: "Aset Gratis?",
          defaultValue: true,
        }),
        format: fields.text({
          label: "Format File (Opsional)",
          description:
            "Khusus UI Component, misal: React + Tailwind, atau Figma",
        }),
        fileSize: fields.text({
          label: "Ukuran File (Opsional)",
          description:
            "Hanya untuk Download URL eksternal, misal: 2.5 MB. Ukuran file /downloads/* dihitung otomatis.",
        }),
        variables: fields.array(fields.text({ label: "Nama Variabel" }), {
          label: "Variabel Prompt (Opsional)",
          description:
            'Khusus AI Prompt. Masukkan daftar kata kunci yang perlu diisi pengguna. Misal: "Gaya Bahasa"',
          itemLabel: (props: ItemLabelProps) => props.value,
        }),
        content: fields.markdoc({
          label: "Dokumentasi / Instruksi Utama",
          description:
            'Skill: instruksi di code block di bawah heading "## Instruksi Skill". Component: kode di bawah "### Kode Komponen". Prompt: code block pertama adalah template.',
        }),
        downloadUrl: fields.text({
          label: "Download URL (Opsional)",
          description:
            "Tombol download hanya tampil untuk aset gratis yang punya URL ini. Isi /downloads/<slug>.zip (skill, component) atau /downloads/<slug>.md (prompt) agar file dibuat otomatis dari isi aset; URL lain dipakai apa adanya.",
        }),
        reviewDate: fields.date({
          label: "Terakhir Direview (Opsional)",
          description:
            "Isi saat fakta, versi tool, dan isi aset sudah dicek ulang, walau tidak ada yang berubah. Tidak mengubah tanggal di sitemap. Aset tanpa tanggal ini atau yang lebih dari 180 hari muncul di bun run check:freshness.",
        }),
        featured_image: fields.text({
          label: "Featured Image URL (Opsional)",
        }),
        og_image: fields.text({
          label: "OG Image URL (Opsional, fallback: featured image)",
        }),
      },
    }),
  },
});
