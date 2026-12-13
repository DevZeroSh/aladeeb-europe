import { join, dirname, resolve } from "node:path";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { z } from "zod";
import { actor, audit, check, transaction, uuid } from "./db";
import { guard } from "./admin";
import { id } from "./commerce";
const directory = () =>
  join(
    dirname(resolve(process.env.LOCAL_DB_PATH || ".local/store.sqlite")),
    "media",
  );
function location(key: string) {
  return join(directory(), id.parse(key) + ".webp");
}
export function removeFile(key: string) {
  unlinkSync(location(key));
}
export function readFile(key: string) {
  return readFileSync(location(key));
}
export async function upload(request: Request, token: string) {
  const who = transaction((s) => {
    const u = actor(s, token);
    check(u, "Sign in required", 401);
    guard(s, u, "media.create");
    return u.id;
  }, false);
  const length = Number(request.headers.get("content-length"));
  check(length > 0 && length <= 9_000_000, "Maximum upload 8 MB", 413);
  const data = await request.formData();
  const file = data.get("file");
  check(file instanceof File && file.size <= 8_000_000, "Invalid image");
  const alt = z
    .string()
    .trim()
    .max(300)
    .parse(data.get("alt") || "");
  const folder = z
    .string()
    .trim()
    .max(120)
    .parse(data.get("folder") || "");
  const source = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 25000000,
    failOn: "warning",
  });
  const metadata = await source.metadata().catch(() => null);
  check(
    metadata &&
      ["jpeg", "png", "webp", "heif", "avif"].includes(metadata.format || ""),
    "Unsupported image",
  );
  const max = z.coerce
    .number()
    .int()
    .min(80)
    .max(3000)
    .parse(data.get("width") || 2000);
  const bytes = await source
    .rotate()
    .resize({
      width: max,
      height: max,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 86 })
    .toBuffer()
    .catch(() => null);
  check(bytes, "Invalid image data");
  const key = uuid();
  const media = { id: key, url: "/api/media/" + key, folder, alt };
  mkdirSync(directory(), { recursive: true });
  return transaction((s) => {
    const u = actor(s, token);
    check(u && u.id === who, "Sign in required", 401);
    guard(s, u, "media.create");
    writeFileSync(location(key), bytes, { flag: "wx" });
    s.media.unshift(media);
    audit(s, u, "media.upload", key);
    return media;
  });
}
