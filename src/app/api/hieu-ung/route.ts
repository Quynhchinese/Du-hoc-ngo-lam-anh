import { readEffects } from "@/lib/admin/settings";

export const dynamic = "force-dynamic";

/** Trang web hỏi xem có bật hiệu ứng (tuyết…) không. Cache 60 giây để không đọc D1 mỗi lượt xem. */
export async function GET() {
  return Response.json(await readEffects(), {
    headers: { "Cache-Control": "public, max-age=30, s-maxage=30" },
  });
}
