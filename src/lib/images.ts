import "server-only";
import sharp, { type OutputInfo } from "sharp";
import { db, s } from "@/db";

const MAX_BYTES = 10 * 1024 * 1024;

/** Validates, resizes and stores an uploaded photo. Returns the image id, or null if no file was sent. */
export async function saveUpload(file: FormDataEntryValue | null, alt: string | null, opts: { maxWidth?: number } = {}): Promise<string | null> {
  const maxWidth = opts.maxWidth ?? 1600;
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > MAX_BYTES) throw new Error("That photo is too big. Please use one under 10 MB.");
  if (!["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(file.type)) throw new Error("Please upload a JPG, PNG or WebP photo.");
  const input = Buffer.from(await file.arrayBuffer());
  let out: { data: Buffer; info: OutputInfo };
  try {
    out = await sharp(input, { failOn: "error" }).rotate().resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error("We couldn't read that photo. Try a different file.");
  }
  const id = crypto.randomUUID();
  await db.insert(s.images).values({ id, mime: "image/webp", data: out.data, width: out.info.width, height: out.info.height, alt });
  return id;
}
