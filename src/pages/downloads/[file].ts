import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { buildAssetDownload, DOWNLOADS_PREFIX, isLocalDownload, type DownloadFile } from "../../lib/downloads";

export const prerender = true;

// Satu file statis per aset yang downloadUrl-nya /downloads/*. Build gagal
// kalau downloadUrl tidak cocok dengan file yang dihasilkan, supaya tombol
// download tidak pernah mengarah ke 404.
export const getStaticPaths = (async () => {
  const assets = await getCollection("digitalAssets");
  return assets
    .filter((asset) => isLocalDownload(asset.data.downloadUrl))
    .map((asset) => {
      const file = buildAssetDownload(asset);
      const expected = DOWNLOADS_PREFIX + file.filename;
      if (asset.data.downloadUrl !== expected) {
        throw new Error(
          `[downloads] ${asset.id}: downloadUrl "${asset.data.downloadUrl}" harus "${expected}".`,
        );
      }
      return { params: { file: file.filename }, props: { file } };
    });
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ file: DownloadFile }> = ({ props }) =>
  new Response(props.file.bytes as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": props.file.contentType },
  });
