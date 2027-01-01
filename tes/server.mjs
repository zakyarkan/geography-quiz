/* Server statis kecil untuk tes.
   PORT=4173            alamatnya
   REF=<commit/branch>  kalau diisi, berkas diambil dari commit itu (bukan dari folder kerja),
                        jadi versi lama bisa dites tanpa mengganti branch. */
import http from "node:http";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const AKAR = resolve(import.meta.dirname, "..");
const REF = process.env.REF || "";
const PORT = +(process.env.PORT || 4173);
const JENIS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const PADAT = new Set([".html", ".css", ".js", ".json", ".webmanifest", ".svg"]);
const simpan = new Map();

async function ambil(p) {
  if (!REF) return readFile(join(AKAR, p));
  if (!simpan.has(p))
    simpan.set(p, execFileSync("git", ["show", `${REF}:${p}`], { cwd: AKAR, maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }));
  return simpan.get(p);
}

http
  .createServer(async (req, res) => {
    let p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^[/\\]+/, "");
    if (!p || p.endsWith("/")) p += "index.html";
    if (p.startsWith("..") || p.startsWith(".git/")) return res.writeHead(403).end();
    try {
      let isi = await ambil(p);
      const ext = extname(p),
        h = { "content-type": JENIS[ext] || "application/octet-stream", "cache-control": "max-age=600" };
      if (PADAT.has(ext) && /gzip/.test(req.headers["accept-encoding"] || "")) {
        isi = zlib.gzipSync(isi);
        h["content-encoding"] = "gzip";
      }
      h["content-length"] = isi.length;
      res.writeHead(200, h).end(isi);
    } catch {
      res.writeHead(404).end("404");
    }
  })
  .listen(PORT, () => console.log(`http://localhost:${PORT}  ${REF ? "(" + REF + ")" : "(folder kerja)"}`));
