import "server-only";
import { findLevel, type Exam } from "@/components/sites/ngoc-lam-anh/pages/de-thi/exams";
import { parseExamDraft, type ExamDraft } from "@/components/sites/ngoc-lam-anh/pages/de-thi/exam-schema";
import { db, nowIso } from "./env";

export type ExamStatus = "draft" | "published";
export const EXAM_STATUS_LABEL: Record<ExamStatus, string> = { draft: "Bản nháp", published: "Đã đăng" };

export type ExamRow = {
  id: number;
  level_id: string;
  title: string;
  status: ExamStatus;
  sort: number;
  questions: number;
  author_name: string | null;
  updated_at: string;
};

export type ExamRecord = { id: number; levelId: string; status: ExamStatus; sort: number; draft: ExamDraft };

function countQ(d: ExamDraft): number {
  return d.sections.reduce((n, s) => n + s.groups.reduce((m, g) => m + g.questions.length, 0), 0);
}

export async function listExams(levelId?: string): Promise<ExamRow[]> {
  const sql = `SELECT e.id, e.level_id, e.title, e.status, e.sort, e.data, e.updated_at, u.name AS author_name
     FROM exams e LEFT JOIN users u ON u.id = e.author_id
     ${levelId ? "WHERE e.level_id = ?" : ""} ORDER BY e.level_id, e.sort, e.id`;
  const st = (await db()).prepare(sql);
  const { results } = await (levelId ? st.bind(levelId) : st).all<Omit<ExamRow, "questions"> & { data: string }>();
  return results.map(({ data, ...r }) => {
    let questions = 0;
    try {
      questions = countQ(JSON.parse(data) as ExamDraft);
    } catch {
      /* dữ liệu hỏng: hiện 0 câu */
    }
    return { ...r, questions };
  });
}

export async function getExam(id: number): Promise<ExamRecord | null> {
  const r = await (await db())
    .prepare("SELECT id, level_id, status, sort, data FROM exams WHERE id = ?")
    .bind(id)
    .first<{ id: number; level_id: string; status: ExamStatus; sort: number; data: string }>();
  if (!r) return null;
  const p = parseExamDraft(JSON.parse(r.data));
  if (!p.ok) return null;
  return { id: r.id, levelId: r.level_id, status: r.status, sort: r.sort, draft: p.exam };
}

export type ExamInput = { id?: number; levelId: string; status: ExamStatus; sort: number; draft: unknown };

export async function saveExam(userId: number, input: ExamInput): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  if (!findLevel(input.levelId)) return { ok: false, error: "Cấp thi không hợp lệ." };
  const p = parseExamDraft(input.draft);
  if (!p.ok) return p;
  const data = JSON.stringify(p.exam);
  if (data.length > 900_000) return { ok: false, error: "Đề quá dài (tối đa ~900 KB). Hãy tách thành nhiều đề." };
  const status: ExamStatus = input.status === "published" ? "published" : "draft";
  const sort = Number.isFinite(input.sort) ? Math.round(input.sort) : 0;
  const d = await db();
  if (input.id) {
    const r = await d
      .prepare("UPDATE exams SET level_id = ?, title = ?, data = ?, status = ?, sort = ?, updated_at = ? WHERE id = ?")
      .bind(input.levelId, p.exam.title, data, status, sort, nowIso(), input.id)
      .run();
    if (!r.meta.changes) return { ok: false, error: "Không tìm thấy đề." };
    return { ok: true, id: input.id };
  }
  const r = await d
    .prepare("INSERT INTO exams (level_id, title, data, status, sort, author_id) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
    .bind(input.levelId, p.exam.title, data, status, sort, userId)
    .first<{ id: number }>();
  return r ? { ok: true, id: r.id } : { ok: false, error: "Chưa lưu được đề." };
}

export async function deleteExam(id: number): Promise<void> {
  await (await db()).prepare("DELETE FROM exams WHERE id = ?").bind(id).run();
}

/** Đề đã đăng của một cấp, dùng cho trang /de-thi. Lỗi cơ sở dữ liệu thì trả về rỗng để trang vẫn chạy. */
export async function publishedExams(levelId: string): Promise<Exam[]> {
  try {
    const { results } = await (await db())
      .prepare("SELECT id, data FROM exams WHERE level_id = ? AND status = 'published' ORDER BY sort, id")
      .bind(levelId)
      .all<{ id: number; data: string }>();
    const out: Exam[] = [];
    for (const r of results) {
      const p = parseExamDraft(JSON.parse(r.data));
      if (p.ok) out.push({ id: `db${r.id}`, ...p.exam });
    }
    return out;
  } catch {
    return [];
  }
}

/** Toàn bộ đề đã đăng, gom theo cấp (cho trang Thi thử). */
export async function publishedExamsAll(): Promise<Record<string, Exam[]>> {
  try {
    const { results } = await (await db())
      .prepare("SELECT id, level_id, data FROM exams WHERE status = 'published' ORDER BY level_id, sort, id")
      .all<{ id: number; level_id: string; data: string }>();
    const out: Record<string, Exam[]> = {};
    for (const r of results) {
      const p = parseExamDraft(JSON.parse(r.data));
      if (p.ok) (out[r.level_id] ??= []).push({ id: `db${r.id}`, ...p.exam });
    }
    return out;
  } catch {
    return {};
  }
}

/** Số đề đã đăng theo từng cấp (cho trang Thi thử). */
export async function publishedCounts(): Promise<Record<string, number>> {
  try {
    const { results } = await (await db())
      .prepare("SELECT level_id, COUNT(*) AS n FROM exams WHERE status = 'published' GROUP BY level_id")
      .all<{ level_id: string; n: number }>();
    return Object.fromEntries(results.map((r) => [r.level_id, r.n]));
  } catch {
    return {};
  }
}
