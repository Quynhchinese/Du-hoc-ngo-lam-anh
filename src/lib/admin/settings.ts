import "server-only";
import { db, nowIso } from "./env";

/** Hiệu ứng trang trí theo mùa — bật/tắt trong Nội dung trang, có hiệu lực sau ~1 phút. */
export type Effects = { snow: boolean };

export async function readEffects(): Promise<Effects> {
  try {
    const r = await (await db()).prepare("SELECT value FROM settings WHERE key = 'effects'").first<{ value: string }>();
    const v = JSON.parse(r?.value ?? "{}") as Partial<Effects>;
    return { snow: v.snow === true };
  } catch {
    return { snow: false };
  }
}

export async function writeEffects(e: Effects): Promise<void> {
  await (await db())
    .prepare("INSERT INTO settings (key, value, updated_at) VALUES ('effects', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(JSON.stringify(e), nowIso())
    .run();
}
