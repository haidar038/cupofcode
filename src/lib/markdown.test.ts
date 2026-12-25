/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  buildHeadingTree,
  createSlugger,
  extractHeadings,
  linkCitations,
  normalizeBodyHeadings,
  renderProse,
  safeUrl,
  slugify,
  splitBody,
} from "./markdown";

describe("slugify / createSlugger", () => {
  test("keeps unicode letters and collapses separators", () => {
    expect(slugify("  Apa itu  React?  ")).toBe("apa-itu-react");
    expect(slugify("Ringkasan: Bagian 1 — Dasar")).toBe("ringkasan-bagian-1-dasar");
  });

  test("repeated headings get unique suffixes", () => {
    const slug = createSlugger();
    expect([slug("Contoh"), slug("Contoh"), slug("Contoh")]).toEqual(["contoh", "contoh-2", "contoh-3"]);
  });

  test("a literal heading that collides with a suffix is still unique", () => {
    const slug = createSlugger();
    expect([slug("A"), slug("A 2"), slug("A")]).toEqual(["a", "a-2", "a-3"]);
  });
});

describe("normalizeBodyHeadings", () => {
  test("drops a stored # title and shifts sections to h2", () => {
    const out = normalizeBodyHeadings("# Judul\n\n# Bagian\n\n## Sub");
    expect(extractHeadings(out).map((h) => [h.depth, h.text])).toEqual([
      [2, "Bagian"],
      [3, "Sub"],
    ]);
  });

  test("keeps ## / ### bodies as-is and ignores # inside code fences", () => {
    const body = "## A\n\n```bash\n# komentar\n```\n\n### B";
    expect(normalizeBodyHeadings(body)).toBe(body);
    expect(extractHeadings(body).map((h) => h.text)).toEqual(["A", "B"]);
  });

  test("never emits h1", () => {
    const out = normalizeBodyHeadings("Intro\n\n# Satu\n\n# Dua");
    expect(renderProse(out)).not.toContain("<h1");
  });
});

describe("TOC anchors match rendered heading ids", () => {
  test("duplicate headings across prose segments", () => {
    const body = normalizeBodyHeadings("## Contoh\n\nteks\n\n```js\nx\n```\n\n## Contoh\n\nlagi");
    const toc = extractHeadings(body).map((h) => h.slug);
    const slug = createSlugger();
    const html = splitBody(body)
      .filter((s) => s.type === "prose")
      .map((s) => renderProse(s.markdown, slug))
      .join("");
    const ids = [...html.matchAll(/<h\d id="([^"]+)"/g)].map((m) => m[1]);
    expect(toc).toEqual(["contoh", "contoh-2"]);
    expect(ids).toEqual(toc);
  });
});

describe("splitBody", () => {
  test("splits fenced code and labels it with the section heading", () => {
    const segments = splitBody("## Instalasi\n\n```ts\nconst a = 1;\n```\n\nSelesai.");
    expect(segments.map((s) => s.type)).toEqual(["prose", "code", "prose"]);
    expect(segments[1]).toMatchObject({ type: "code", lang: "ts", code: "const a = 1;", label: "Instalasi" });
  });
});

describe("renderProse", () => {
  test("escapes raw HTML", () => {
    const html = renderProse('<script>alert("x")</script>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  test("renders inline formatting without touching code spans", () => {
    const html = renderProse("**tebal** dan *miring* serta `use_debounce_hook` dan **`a*b*c`**");
    expect(html).toContain("<strong>tebal</strong>");
    expect(html).toContain("<em>miring</em>");
    expect(html).toContain("<code>use_debounce_hook</code>");
    expect(html).toContain("<code>a*b*c</code>");
  });

  test("renders nested lists and tables", () => {
    expect(renderProse("- a\n  - b\n- c")).toBe("<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>");
    const table = renderProse("| A | B |\n|---|---|\n| 1 | 2 |");
    expect(table).toContain("<thead><tr><th>A</th><th>B</th></tr></thead>");
    expect(table).toContain("<tbody><tr><td>1</td><td>2</td></tr></tbody>");
  });

  test("keeps escaped pipes inside table cells", () => {
    const table = renderProse("| Prop | Tipe |\n|---|---|\n| columns | `3 \\| 4` |");
    expect(table).toContain("<tr><td>columns</td><td><code>3 | 4</code></td></tr>");
  });

  test("blocks script URLs in links and images", () => {
    const html = renderProse("[klik](javascript:alert(1)) ![x](JaVaScRiPt:alert(1)) [ok](https://cupofcode.cc)");
    expect(html.toLowerCase()).not.toContain("javascript:");
    expect(html).toContain('href="https://cupofcode.cc"');
  });
});

describe("safeUrl", () => {
  test.each([
    ["https://a.com", "https://a.com"],
    ["/posts/x", "/posts/x"],
    ["#ref-1", "#ref-1"],
    ["mailto:a@b.c", "mailto:a@b.c"],
    ["javascript:alert(1)", "#"],
    ["java\tscript:alert(1)", "#"],
    ["data:text/html,x", "#"],
    ["vbscript:x", "#"],
  ])("%s", (input, expected) => {
    expect(safeUrl(input)).toBe(expected);
  });
});

describe("buildHeadingTree", () => {
  test("nests by depth", () => {
    const tree = buildHeadingTree(extractHeadings("## A\n### A1\n### A2\n## B"));
    expect(tree.map((n) => [n.heading.text, n.children.map((c) => c.heading.text)])).toEqual([
      ["A", ["A1", "A2"]],
      ["B", []],
    ]);
  });
});

describe("linkCitations", () => {
  test("links [N] to its reference and adds a backlink", () => {
    const html = linkCitations("<p>Fakta [1] dan arr[0].</p><p><strong>[1] Sumber</strong> https://x.y</p>");
    expect(html).toContain('<sup class="cite-ref"><a href="#ref-1" id="cite-1" title="Sumber">[1]</a></sup>');
    expect(html).toContain('<strong id="ref-1">');
    expect(html).toContain('href="#cite-1"');
    expect(html).toContain("arr[0]");
  });
});
