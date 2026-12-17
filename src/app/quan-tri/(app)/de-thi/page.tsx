import type { Metadata } from "next";
import Link from "next/link";
import { fmtDateTime } from "@/components/admin/format";
import { LEVELS } from "@/components/sites/ngoc-lam-anh/pages/de-thi/exams";
import { EXAM_STATUS_LABEL, listExams } from "@/lib/admin/exams";
import { requireUser } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Đề thi thử" };

export default async function ExamsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("exams");
  const sp = await searchParams;
  const level = LEVELS.find((l) => l.id === sp.cap)?.id;
  const exams = await listExams(level);
  const levelName = (id: string) => LEVELS.find((l) => l.id === id)?.name ?? id;

  return (
    <>
      <div className="top">
        <h1>Đề thi thử</h1>
        <span className="sp" />
        <Link className="btn" href={`/quan-tri/de-thi/moi${level ? `?cap=${level}` : ""}`}>
          ＋ Soạn đề mới
        </Link>
      </div>
      <div className="flash info">
        Đề <b>Đã đăng</b> hiện ngay trên trang Thi thử HSK (sau đề mẫu có sẵn của cấp đó). Chỉ đăng đề do trung tâm tự soạn hoặc đã có
        văn bản cho phép đăng lên website.
      </div>
      <nav className="tabs">
        <Link href="/quan-tri/de-thi" className={!level ? "on" : undefined}>
          Tất cả
        </Link>
        {LEVELS.filter((l) => l.id.startsWith("hsk30") || l.id.startsWith("hskk30")).map((l) => (
          <Link key={l.id} href={`/quan-tri/de-thi?cap=${l.id}`} className={level === l.id ? "on" : undefined}>
            {l.name.replace(" · chuẩn 3.0", " (3.0)").replace("Thi nói HSK 3.0 · ", "Nói ")}
          </Link>
        ))}
        <Link href="/quan-tri/de-thi?cap=hsk20-1" className={level?.startsWith("hsk20") || level?.startsWith("hskk-") ? "on" : undefined}>
          HSK 2.0…
        </Link>
      </nav>
      <div className="card">
        {exams.length === 0 ? (
          <p className="muted">Chưa có đề nào{level ? " ở cấp này" : ""}. Bấm “Soạn đề mới” để bắt đầu.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>Tên đề</th>
                  <th>Cấp</th>
                  <th>Số câu</th>
                  <th>Trạng thái</th>
                  <th>Người soạn</th>
                  <th>Cập nhật</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {exams.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <b>{e.title}</b>
                    </td>
                    <td>{levelName(e.level_id)}</td>
                    <td>{e.questions}</td>
                    <td>
                      <span className={`pill ${e.status}`}>{EXAM_STATUS_LABEL[e.status]}</span>
                    </td>
                    <td>{e.author_name || "—"}</td>
                    <td>{fmtDateTime(e.updated_at)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <Link className="btn sm sec" href={`/quan-tri/de-thi/${e.id}`}>
                        Sửa
                      </Link>{" "}
                      {e.status === "published" && (
                        <a className="btn sm ghost" href={`/de-thi?l=${e.level_id}&de=db${e.id}`} target="_blank" rel="noopener">
                          Xem ↗
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
