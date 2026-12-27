import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
const root = resolve(".output/public");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!path.startsWith("/trip-canvas/")) throw Error();
    const file = resolve(
      root,
      decodeURIComponent(path.slice("/trip-canvas/".length)) || "index.html",
    );
    if (!file.startsWith(root + sep) || !types[extname(file)]) throw Error();
    const data = await readFile(file);
    res.setHeader("Content-Type", types[extname(file)]);
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4194, "127.0.0.1");
