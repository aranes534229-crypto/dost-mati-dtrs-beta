/**
 * Uploads a built frontend (Vite `dist/`) to an S3 bucket.
 *
 * Usage (from the `backend` directory):
 *   node --env-file=<creds.env> scripts/upload-frontend.mjs "C:\path\to\frontend\dist"
 *
 * Required env:
 *   S3_BUCKET                  target bucket name
 *   AWS_ACCESS_KEY_ID          (or AWS_ACCESS_KEY_ID via env file)
 *   AWS_SECRET_ACCESS_KEY
 * Optional env:
 *   AWS_REGION                 default ap-southeast-2
 *   S3_PREFIX                  key prefix (default: none -> bucket root)
 */
import { readdir, stat } from "node:fs/promises";
import { join, relative, sep, extname } from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const region = process.env.AWS_REGION || "ap-southeast-2";
const bucket = process.env.S3_BUCKET;
const prefix = (process.env.S3_PREFIX || "").replace(/^\/+|\/+$/g, "");
const distDir = process.argv[2];

if (!bucket) throw new Error("S3_BUCKET is not set");
if (!distDir) throw new Error("Pass the dist directory as the first argument");
if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
  throw new Error("AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY are not set");
}

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".cjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
  ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm",
};

async function* walk(dir) {
  for (const entry of await readdir(dir)) {
    const full = join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) yield* walk(full);
    else yield full;
  }
}

function cacheControlFor(key) {
  // Vite emits fingerprinted filenames under assets/ -> safe to cache forever.
  if (key.startsWith("assets/")) return "public, max-age=31536000, immutable";
  return "no-cache";
}

const s3 = new S3Client({ region });

let count = 0;
let bytes = 0;
for await (const file of walk(distDir)) {
  const rel = relative(distDir, file).split(sep).join("/");
  const key = prefix ? `${prefix}/${rel}` : rel;
  const { readFile } = await import("node:fs/promises");
  const body = await readFile(file);
  const contentType = CONTENT_TYPES[extname(file).toLowerCase()] || "application/octet-stream";

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: cacheControlFor(key),
    }),
  );

  count++;
  bytes += body.length;
  if (count % 25 === 0) console.log(`  uploaded ${count} files...`);
}

console.log(`Done. Uploaded ${count} files (${(bytes / 1024 / 1024).toFixed(2)} MB) to s3://${bucket}${prefix ? "/" + prefix : ""}`);
