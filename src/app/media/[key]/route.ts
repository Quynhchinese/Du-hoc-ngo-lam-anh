import { readImage } from "@/lib/admin/media";

/** Ảnh / file nghe tải lên từ dashboard (lưu trong D1). Tên tệp là duy nhất nên cache lâu được.
 *  File nghe hỗ trợ Range (206) vì Safari trên iPhone chỉ phát audio khi máy chủ trả từng đoạn. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!/^[a-z0-9-]+\.(webp|jpg|png|gif|mp3|m4a|ogg)$/.test(key)) return new Response("Not found", { status: 404 });
  const file = await readImage(key);
  if (!file) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": file.mime,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  const size = file.data.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    end = Math.min(end, size - 1);
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    start = Math.max(0, start);
    return new Response(file.data.slice(start, end + 1), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(file.data, { headers: { ...headers, "Content-Length": String(size) } });
}
