import { strToU8, zipSync } from "fflate";
import { normalizeBodyHeadings, splitBody, type CodeSegment } from "./markdown";

/**
 * File download aset digital dibuat saat build dari isi mdoc-nya sendiri
 * (lihat src/pages/downloads/[file].ts), jadi isi file tidak bisa menyimpang
 * dari halaman aset. Heading di bawah ini adalah kontrak penulisan konten:
 * code block di bawahnya yang dipakai sebagai isi file.
 */
export const DOWNLOADS_PREFIX = "/downloads/";
export const SKILL_INSTRUCTIONS_LABEL = "Instruksi Skill";
export const COMPONENT_CODE_LABEL = "Kode Komponen";

// Nama skill Gemini wajib huruf kecil dengan tanda hubung (mis. my-new-skill).
const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Timestamp tetap agar zip identik di setiap build (zip butuh tanggal >= 1980).
const ZIP_MTIME = new Date("2026-01-01T00:00:00Z");

const EXTENSIONS: Record<string, string> = {
  typescript: "ts",
  javascript: "js",
};

export interface DownloadableAsset {
  id: string;
  body?: string;
  data: {
    type: "component" | "prompt" | "skill";
    title: string;
    description: string;
    variables?: string[];
  };
}

export interface DownloadFile {
  filename: string;
  contentType: string;
  bytes: Uint8Array;
}

export function isLocalDownload(url: string | undefined): url is string {
  return Boolean(url?.startsWith(DOWNLOADS_PREFIX));
}

export function assetSlug(id: string): string {
  return id.split("/").pop() ?? id;
}

function codeSegments(body: string): CodeSegment[] {
  return splitBody(normalizeBodyHeadings(body)).filter(
    (s): s is CodeSegment => s.type === "code",
  );
}

/** Code block di bawah heading `label`, atau undefined. */
export function findLabeledCode(body: string, label: string): CodeSegment | undefined {
  return codeSegments(body).find((s) => s.label === label);
}

export function firstCode(body: string): CodeSegment | undefined {
  return codeSegments(body)[0];
}

function zip(files: Record<string, string>): Uint8Array {
  const entries: Record<string, [Uint8Array, { mtime: Date }]> = {};
  for (const [name, text] of Object.entries(files)) {
    entries[name] = [strToU8(text), { mtime: ZIP_MTIME }];
  }
  return zipSync(entries, { level: 9 });
}

function requireCode(code: CodeSegment | undefined, asset: DownloadableAsset, what: string): string {
  const text = code?.code.trim();
  if (!text) {
    throw new Error(`[downloads] ${asset.id}: ${what} tidak ditemukan di body.`);
  }
  return text;
}

/**
 * - skill     → `<slug>.zip` berisi `SKILL.md` di root (format upload Skills Gemini)
 * - prompt    → `<slug>.md` berisi variabel + template prompt
 * - component → `<slug>.zip` berisi file kode + README.md (dokumentasi lengkap)
 */
export function buildAssetDownload(asset: DownloadableAsset): DownloadFile {
  const slug = assetSlug(asset.id);
  const body = asset.body ?? "";
  const { type, title, description } = asset.data;

  if (type === "skill") {
    if (!SKILL_NAME_RE.test(slug)) {
      throw new Error(`[downloads] ${asset.id}: nama skill "${slug}" harus huruf kecil dan tanda hubung.`);
    }
    const instructions = requireCode(
      findLabeledCode(body, SKILL_INSTRUCTIONS_LABEL),
      asset,
      `code block di bawah "## ${SKILL_INSTRUCTIONS_LABEL}"`,
    );
    // JSON string = YAML double-quoted string yang valid.
    const skillMd = `---\nname: ${slug}\ndescription: ${JSON.stringify(description)}\n---\n\n${instructions}\n`;
    return { filename: `${slug}.zip`, contentType: "application/zip", bytes: zip({ "SKILL.md": skillMd }) };
  }

  if (type === "prompt") {
    const template = requireCode(firstCode(body), asset, "code block template prompt");
    const variables = asset.data.variables ?? [];
    const variableList = variables.length
      ? `## Variabel\n\nGanti setiap placeholder berikut sebelum mengirim prompt:\n\n${variables.map((v) => `- [${v}]`).join("\n")}\n\n`
      : "";
    const md = `# ${title}\n\n${description}\n\n${variableList}## Prompt\n\n\`\`\`text\n${template}\n\`\`\`\n`;
    return { filename: `${slug}.md`, contentType: "text/markdown; charset=utf-8", bytes: strToU8(md) };
  }

  const code = findLabeledCode(body, COMPONENT_CODE_LABEL);
  const source = requireCode(code, asset, `code block di bawah "### ${COMPONENT_CODE_LABEL}"`);
  const lang = code?.lang || "txt";
  const ext = EXTENSIONS[lang] ?? lang;
  const readme = `# ${title}\n\n${description}\n\n${body.trim()}\n`;
  return {
    filename: `${slug}.zip`,
    contentType: "application/zip",
    bytes: zip({ [`${slug}.${ext}`]: `${source}\n`, "README.md": readme }),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
