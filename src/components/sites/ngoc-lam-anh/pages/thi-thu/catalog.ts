// Danh mục đề cho trang Thi thử: ghép cấu trúc hệ thi (data.ts) với đề có sẵn (de-thi/exams.ts)
// và đề giáo viên đăng trong quản trị. Chỉ giữ phần tóm tắt để gửi xuống trình duyệt cho nhẹ.

import { countQuestions, findLevel, type Exam } from "../de-thi/exams";
import { HSK20, HSK30, HSKK, HSKK30, type LevelCard } from "./data";

export type SystemId = "hsk20" | "hskk" | "hsk30" | "hskk30";

export type ExamSummary = {
  id: string;
  title: string;
  minutes: number;
  questions: number;
  source?: string;
  parts: { title: string; count: number; kind: string }[];
};

export type LevelEntry = {
  levelId?: string;
  name: string;
  band: string;
  note: string;
  format?: string;
  speaking: boolean;
  exams: ExamSummary[];
};

export type SystemEntry = { id: SystemId; label: string; zh: string; title: string; intro: string; levels: LevelEntry[] };

function summarize(e: Exam): ExamSummary {
  return {
    id: e.id,
    title: e.title,
    minutes: e.minutes,
    questions: countQuestions(e),
    source: e.source,
    parts: e.sections.map((s) => ({
      title: s.title.replace(/^Phần\s+/i, ""),
      kind: s.kind,
      count: s.groups.reduce((n, g) => n + g.questions.length, 0),
    })),
  };
}

function entry(card: LevelCard, extra: Record<string, Exam[]>): LevelEntry {
  const level = findLevel(card.levelId);
  const exams = level ? [...level.exams, ...(extra[level.id] ?? [])] : [];
  return {
    levelId: level?.id,
    name: card.name,
    band: card.band,
    note: card.note,
    format: level?.format,
    speaking: !!level?.speaking,
    exams: exams.map(summarize),
  };
}

export function buildCatalog(extra: Record<string, Exam[]>): SystemEntry[] {
  return [
    { id: "hsk20", label: "HSK 2.0", ...pick(HSK20), levels: HSK20.cards.map((c) => entry(c, extra)) },
    { id: "hskk", label: "HSKK (thi nói)", ...pick(HSKK), levels: HSKK.cards.map((c) => entry(c, extra)) },
    {
      id: "hsk30",
      label: "HSK 3.0",
      ...pick(HSK30),
      levels: HSK30.columns.flatMap((col) => col.cards.map((c) => entry(c, extra))),
    },
    { id: "hskk30", label: "Thi nói HSK 3.0", ...pick(HSKK30), levels: HSKK30.cards.map((c) => entry(c, extra)) },
  ];
}

function pick(s: { zh: string; title: string; intro: string }) {
  return { zh: s.zh, title: s.title, intro: s.intro };
}
