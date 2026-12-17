import "server-only";
import { db } from "./env";

export const MAX_IMAGE_BYTES = 900 * 1024;
const MIMES = ["image/webp", "image/jpeg", "image/png", "image/gif"];

export async function saveImage(file: File, uploaderId: number, size?: { w: number; h: number }): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!MIMES.includes(file.type)) return { ok: false, error: "Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Ảnh quá lớn (tối đa 900 KB sau khi nén)." };
  const b = new Uint8Array(9);
  crypto.getRandomValues(b);
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const key = `${Date.now().toString(36)}-${Array.from(b, (x) => x.toString(36)).join("").slice(0, 10)}.${ext}`;
  await (await db())
    .prepare("INSERT INTO media (key, mime, size, width, height, data, uploader_id) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(key, file.type, file.size, size?.w ?? null, size?.h ?? null, await file.arrayBuffer(), uploaderId)
    .run();
  return { ok: true, url: `/media/${key}` };
}

export async function readImage(key: string): Promise<{ mime: string; data: ArrayBuffer } | null> {
  const r = await (await db()).prepare("SELECT mime, data FROM media WHERE key = ?").bind(key).first<{ mime: string; data: ArrayBuffer | number[] }>();
  if (!r) return null;
  const data = r.data instanceof ArrayBuffer ? r.data : new Uint8Array(r.data).buffer;
  return { mime: r.mime, data };
}

export const MAX_AUDIO_BYTES = 1800 * 1024;
const AUDIO_MIMES: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "m4a", "audio/ogg": "ogg" };

/** File nghe cho đề thi (lưu trong D1, mỗi file ≤ 1,8 MB — D1 giới hạn ~2 MB/dòng). */
export async function saveAudio(file: File, uploaderId: number): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const ext = AUDIO_MIMES[file.type] ?? (/\.mp3$/i.test(file.name) ? "mp3" : /\.m4a$/i.test(file.name) ? "m4a" : "");
  if (!ext) return { ok: false, error: "Chỉ nhận file nghe MP3, M4A hoặc OGG." };
  if (file.size > MAX_AUDIO_BYTES) return { ok: false, error: "File nghe quá lớn (tối đa 1,8 MB). Hãy cắt nhỏ theo từng câu / từng đoạn hoặc dán link https://." };
  const b = new Uint8Array(9);
  crypto.getRandomValues(b);
  const key = `${Date.now().toString(36)}-${Array.from(b, (x) => x.toString(36)).join("").slice(0, 10)}.${ext}`;
  const mime = ext === "mp3" ? "audio/mpeg" : ext === "m4a" ? "audio/mp4" : "audio/ogg";
  await (await db())
    .prepare("INSERT INTO media (key, mime, size, data, uploader_id) VALUES (?, ?, ?, ?, ?)")
    .bind(key, mime, file.size, await file.arrayBuffer(), uploaderId)
    .run();
  return { ok: true, url: `/media/${key}` };
}
