// Kiểm tra & làm sạch dữ liệu đề thi soạn trong trang quản trị (dùng chung cho trình duyệt và máy chủ).
// Chỉ giữ đúng các trường đã khai báo trong exams.ts, cắt độ dài để tránh dữ liệu rác.

import type { Exam, ExamSection, Question, QuestionGroup } from "./exams";

export type ExamDraft = Omit<Exam, "id">;

const KINDS: ExamSection["kind"][] = ["listening", "reading", "writing", "speaking"];

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function opt(v: unknown, max: number): string | undefined {
  const s = str(v, max);
  return s || undefined;
}
/** Link ảnh / âm thanh: chỉ nhận /media/… của trang hoặc https:// */
function url(v: unknown): string | undefined {
  const s = str(v, 500);
  return /^(\/media\/[a-z0-9-]+\.[a-z0-9]+|https:\/\/\S+)$/.test(s) ? s : undefined;
}
function num(v: unknown, min: number, max: number): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : undefined;
}

function cleanQuestion(raw: unknown, where: string): Question {
  const q = (raw ?? {}) as Record<string, unknown>;
  const base = { prompt: opt(q.prompt, 2000), pinyin: opt(q.pinyin, 2000), audio: opt(q.audio, 3000), audioUrl: url(q.audioUrl), image: url(q.image) };
  if (q.type === "speak") {
    return {
      type: "speak",
      prompt: base.prompt,
      pinyin: base.pinyin,
      audio: base.audio,
      recordSeconds: num(q.recordSeconds, 5, 600) ?? 60,
      sample: str(q.sample, 3000),
      sampleVi: opt(q.sampleVi, 3000),
    };
  }
  if (q.type === "write") {
    const accept = Array.isArray(q.accept) ? q.accept.map((a) => str(a, 500)).filter(Boolean).slice(0, 20) : [];
    return { type: "write", ...base, accept, sample: str(q.sample, 3000), explain: opt(q.explain, 3000) };
  }
  const options = Array.isArray(q.options) ? q.options.map((o) => str(o, 500)).slice(0, 6) : [];
  if (options.length < 2 || options.some((o) => !o)) throw new Error(`${where}: cần ít nhất 2 đáp án và không để trống đáp án nào.`);
  const answer = num(q.answer, 0, options.length - 1);
  if (answer == null) throw new Error(`${where}: chưa chọn đáp án đúng.`);
  if (!base.prompt && !base.audio && !base.audioUrl && !base.image) throw new Error(`${where}: cần có câu hỏi, lời nghe, file nghe hoặc ảnh.`);
  return { type: "choice", ...base, options, answer, explain: str(q.explain, 3000) };
}

function cleanGroup(raw: unknown, where: string): QuestionGroup {
  const g = (raw ?? {}) as Record<string, unknown>;
  const qs = Array.isArray(g.questions) ? g.questions : [];
  if (!qs.length) throw new Error(`${where}: chưa có câu hỏi nào.`);
  return {
    instructions: str(g.instructions, 1000),
    passage: opt(g.passage, 8000),
    image: url(g.image),
    audioUrl: url(g.audioUrl),
    questions: qs.slice(0, 200).map((q, i) => cleanQuestion(q, `${where}, câu ${i + 1}`)),
  };
}

/** Trả về đề đã làm sạch, hoặc báo lỗi bằng tiếng Việt chỉ rõ chỗ sai. */
export function parseExamDraft(raw: unknown): { ok: true; exam: ExamDraft } | { ok: false; error: string } {
  try {
    const e = (raw ?? {}) as Record<string, unknown>;
    const title = str(e.title, 160);
    if (!title) throw new Error("Chưa nhập tên đề.");
    const minutes = num(e.minutes, 1, 300);
    if (minutes == null) throw new Error("Thời gian làm bài phải từ 1 đến 300 phút.");
    const secs = Array.isArray(e.sections) ? e.sections : [];
    if (!secs.length) throw new Error("Đề chưa có phần thi nào.");
    const sections: ExamSection[] = secs.slice(0, 10).map((raw2, si) => {
      const s = (raw2 ?? {}) as Record<string, unknown>;
      const where = `Phần ${si + 1}`;
      const kind = KINDS.includes(s.kind as ExamSection["kind"]) ? (s.kind as ExamSection["kind"]) : "reading";
      const groups = Array.isArray(s.groups) ? s.groups : [];
      if (!groups.length) throw new Error(`${where}: chưa có nhóm câu hỏi nào.`);
      return {
        kind,
        zh: str(s.zh, 40),
        title: str(s.title, 80) || where,
        instructions: str(s.instructions, 1000),
        groups: groups.slice(0, 30).map((g, gi) => cleanGroup(g, `${where}, nhóm ${gi + 1}`)),
      };
    });
    const scale = num(e.scale, 10, 1000);
    const pass = num(e.pass, 1, 1000);
    return { ok: true, exam: { title, minutes, scale, pass: scale && pass && pass <= scale ? pass : undefined, sections } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Dữ liệu đề không hợp lệ." };
  }
}
