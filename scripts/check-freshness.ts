/// <reference types="bun" />
/**
 * Daftar konten yang lama tidak direview (lihat src/lib/freshness.ts).
 * Exit 0 (peringatan saja); `--strict` exit 1 kalau ada yang stale.
 * Di GitHub Actions juga mencetak anotasi ::warning.
 *
 *   bun run check:freshness [--strict]
 */
import { readContentEntries } from "../src/lib/content-dates";
import { STALE_AFTER_DAYS, findStaleContent } from "../src/lib/freshness";

const CONTENT_DIRS = ["src/content/posts", "src/content/digital-assets", "src/content/snippets"];

const strict = process.argv.includes("--strict");
const stale = findStaleContent(CONTENT_DIRS.flatMap((dir) => readContentEntries(dir)));

if (stale.length === 0) {
  console.log(`Semua konten sudah dicek dalam ${STALE_AFTER_DAYS} hari terakhir.`);
} else {
  console.log(`${stale.length} konten belum direview lebih dari ${STALE_AFTER_DAYS} hari:`);
  for (const item of stale) {
    console.log(`- ${item.file}\n    terakhir dicek: ${item.lastChecked ?? "-"}; ${item.reason}`);
    if (process.env.GITHUB_ACTIONS === "true") {
      console.log(
        `::warning file=${item.file}::Perlu dicek ulang: ${item.reason}. Cek ulang fakta/versi lalu isi reviewDate.`,
      );
    }
  }
  console.log("Setelah fakta/versi dicek ulang, isi reviewDate (Keystatic: Terakhir Direview).");
}

process.exit(strict && stale.length > 0 ? 1 : 0);
