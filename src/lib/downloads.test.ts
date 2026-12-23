/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { strFromU8, unzipSync } from "fflate";
import {
  buildAssetDownload,
  formatBytes,
  isLocalDownload,
  type DownloadableAsset,
} from "./downloads";

const skill: DownloadableAsset = {
  id: "skills/ux-writing-assistant",
  body: [
    "Intro.",
    "",
    "## Instruksi Skill",
    "",
    "Salin instruksi berikut:",
    "",
    "```",
    "Kamu adalah UX Writer.",
    "```",
    "",
    "## Contoh",
    "",
    "```",
    "bukan instruksi",
    "```",
  ].join("\n"),
  data: { type: "skill", title: "UX Writing Assistant", description: 'Menulis "copy" UX.' },
};

const unzipText = (bytes: Uint8Array) =>
  Object.fromEntries(Object.entries(unzipSync(bytes)).map(([k, v]) => [k, strFromU8(v)]));

describe("buildAssetDownload", () => {
  test("skill: zip dengan SKILL.md di root, name = slug", () => {
    const file = buildAssetDownload(skill);
    expect(file.filename).toBe("ux-writing-assistant.zip");
    expect(file.contentType).toBe("application/zip");
    const files = unzipText(file.bytes);
    expect(Object.keys(files)).toEqual(["SKILL.md"]);
    expect(files["SKILL.md"]).toBe(
      '---\nname: ux-writing-assistant\ndescription: "Menulis \\"copy\\" UX."\n---\n\nKamu adalah UX Writer.\n',
    );
  });

  test("skill: zip deterministik antar build", () => {
    expect(buildAssetDownload(skill).bytes).toEqual(buildAssetDownload(skill).bytes);
  });

  test("skill: gagal kalau instruksi tidak ada", () => {
    expect(() => buildAssetDownload({ ...skill, body: "## Lain\n\n```\nx\n```" })).toThrow(
      /Instruksi Skill/,
    );
  });

  test("skill: gagal kalau slug bukan nama skill yang valid", () => {
    expect(() => buildAssetDownload({ ...skill, id: "skills/UX_Writer" })).toThrow(/huruf kecil/);
  });

  test("prompt: markdown berisi variabel dan template", () => {
    const file = buildAssetDownload({
      id: "prompts/code-explainer",
      body: "Intro.\n\n## Prompt Template\n\n```\nJelaskan [Bahasa].\n```\n",
      data: { type: "prompt", title: "Explainer", description: "Desc.", variables: ["Bahasa"] },
    });
    expect(file.filename).toBe("code-explainer.md");
    const md = new TextDecoder().decode(file.bytes);
    expect(md).toContain("# Explainer");
    expect(md).toContain("- [Bahasa]");
    expect(md).toContain("```text\nJelaskan [Bahasa].\n```");
  });

  test("component: zip berisi file kode (ekstensi dari lang) + README", () => {
    const body = "## Instalasi\n\n```bash\nnpm i x\n```\n\n### Kode Komponen\n\n```tsx\nexport const A = 1;\n```\n";
    const file = buildAssetDownload({
      id: "ui-components/bento-grid-card",
      body,
      data: { type: "component", title: "Bento", description: "Desc." },
    });
    expect(file.filename).toBe("bento-grid-card.zip");
    const files = unzipText(file.bytes);
    expect(files["bento-grid-card.tsx"]).toBe("export const A = 1;\n");
    expect(files["README.md"]).toStartWith("# Bento\n\nDesc.\n\n## Instalasi");
  });
});

describe("helpers", () => {
  test("isLocalDownload", () => {
    expect(isLocalDownload("/downloads/a.zip")).toBe(true);
    expect(isLocalDownload("https://example.com/a.zip")).toBe(false);
    expect(isLocalDownload(undefined)).toBe(false);
  });

  test("formatBytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
  });
});
