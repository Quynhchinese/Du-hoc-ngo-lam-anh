"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteExamAction, saveExamAction, uploadExamMediaAction } from "@/app/quan-tri/actions";
import { ExamPlayer } from "@/components/sites/ngoc-lam-anh/pages/de-thi/ExamPlayer";
import { parseExamDraft, type ExamDraft } from "@/components/sites/ngoc-lam-anh/pages/de-thi/exam-schema";
import { LEVELS, findLevel, type ExamSection, type Question, type QuestionGroup } from "@/components/sites/ngoc-lam-anh/pages/de-thi/exams";
import "@/components/sites/ngoc-lam-anh/pages/de-thi/de-thi.css";
import { compressImage } from "./image";

type Status = "draft" | "published";
export type ExamEditorInitial = { id?: number; levelId: string; status: Status; sort: number; draft: ExamDraft | null };

const LETTERS = "ABCDEF";
const KIND_LABEL: Record<ExamSection["kind"], string> = { listening: "Nghe", reading: "Đọc", writing: "Viết", speaking: "Nói" };
const SECTION_PRESET: Record<ExamSection["kind"], { zh: string; title: string; instructions: string }> = {
  listening: { zh: "一、听力", title: "Phần nghe", instructions: "Bấm 🔊 để nghe. Mỗi đoạn được nghe tối đa 2 lần, như khi thi thật." },
  reading: { zh: "二、阅读", title: "Phần đọc", instructions: "Đọc kỹ đề rồi chọn đáp án đúng." },
  writing: { zh: "三、书写", title: "Phần viết", instructions: "Gõ câu trả lời bằng chữ Hán." },
  speaking: { zh: "口语", title: "Phần nói", instructions: "Nghe đề rồi bấm Ghi âm để trả lời." },
};

function blankQuestion(kind: ExamSection["kind"]): Question {
  if (kind === "speaking") return { type: "speak", prompt: "", recordSeconds: 60, sample: "" };
  if (kind === "writing") return { type: "write", prompt: "", accept: [], sample: "" };
  return { type: "choice", prompt: "", options: ["", "", ""], answer: 0, explain: "" };
}
function blankSection(kind: ExamSection["kind"]): ExamSection {
  return { kind, ...SECTION_PRESET[kind], groups: [{ instructions: "", questions: [blankQuestion(kind)] }] };
}
function blankExam(levelId: string): ExamDraft {
  const lv = findLevel(levelId);
  if (lv?.speaking) return { title: "Đề luyện số 1", minutes: 20, sections: [blankSection("speaking")] };
  const kinds: ExamSection["kind"][] = levelId === "hsk30-1" || levelId === "hsk20-1" || levelId === "hsk20-2" ? ["listening", "reading"] : ["listening", "reading", "writing"];
  return { title: "Đề luyện số 1", minutes: 40, sections: kinds.map(blankSection) };
}

async function uploadFile(file: File): Promise<string> {
  const fd = new FormData();
  if (file.type.startsWith("image/")) {
    const { blob, w, h } = await compressImage(file);
    const name = file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/gif" ? ".gif" : ".webp");
    fd.append("file", new File([blob], name, { type: blob.type || "image/webp" }));
    fd.append("w", String(w));
    fd.append("h", String(h));
  } else fd.append("file", file);
  const r = await uploadExamMediaAction(fd);
  if (!r.url) throw new Error(r.error || "Tải tệp chưa được.");
  return r.url;
}

/** Ô nhập link ảnh / file nghe kèm nút tải lên */
function MediaField({ label, kind, value, onChange }: { label: string; kind: "image" | "audio"; value?: string; onChange: (v: string | undefined) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <label className="f">
      <span>
        {label} <small>{kind === "image" ? "(ảnh JPG/PNG, tự nén)" : "(MP3/M4A ≤ 1,8 MB, hoặc dán link https://)"}</small>
      </span>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input type="text" value={value ?? ""} placeholder="/media/… hoặc https://…" onChange={(e) => onChange(e.target.value.trim() || undefined)} />
        <input
          ref={ref}
          type="file"
          hidden
          accept={kind === "image" ? "image/*" : "audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,.mp3,.m4a"}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setBusy(true);
            setErr("");
            try {
              onChange(await uploadFile(f));
            } catch (x) {
              setErr(x instanceof Error ? x.message : "Tải tệp chưa được.");
            } finally {
              setBusy(false);
            }
          }}
        />
        <button type="button" className="btn sm sec" disabled={busy} onClick={() => ref.current?.click()}>
          {busy ? "Đang tải…" : "⬆ Tải lên"}
        </button>
      </div>
      {err && <small style={{ color: "#c53030" }}>{err}</small>}
      {value && kind === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" style={{ maxHeight: 120, marginTop: 6, borderRadius: 8, border: "1px solid #ecdfd0" }} />
      )}
      {value && kind === "audio" && (
        <audio controls src={value} style={{ marginTop: 6, width: "100%" }}>
          <track kind="captions" />
        </audio>
      )}
    </label>
  );
}

function QuestionEditor({ q, no, onChange, onRemove, onMove }: { q: Question; no: number; onChange: (q: Question) => void; onRemove: () => void; onMove: (d: -1 | 1) => void }) {
  const set = (patch: Partial<Question>) => onChange({ ...q, ...patch } as Question);
  const changeType = (t: Question["type"]) => {
    if (t === q.type) return;
    const keep = { prompt: q.prompt, pinyin: q.pinyin, audio: q.audio };
    if (t === "choice") onChange({ type: "choice", ...keep, options: ["", "", ""], answer: 0, explain: "" });
    else if (t === "write") onChange({ type: "write", ...keep, accept: [], sample: "" });
    else onChange({ type: "speak", ...keep, recordSeconds: 60, sample: "" });
  };
  return (
    <div className="xe-q">
      <div className="row xe-qh">
        <b>Câu {no}</b>
        <select value={q.type} onChange={(e) => changeType(e.target.value as Question["type"])} style={{ width: "auto" }}>
          <option value="choice">Trắc nghiệm / Đúng–Sai</option>
          <option value="write">Viết (gõ chữ)</option>
          <option value="speak">Nói (ghi âm)</option>
        </select>
        <span className="sp" style={{ flex: 1 }} />
        <button type="button" className="btn sm ghost" onClick={() => onMove(-1)} title="Lên">
          ↑
        </button>
        <button type="button" className="btn sm ghost" onClick={() => onMove(1)} title="Xuống">
          ↓
        </button>
        <button type="button" className="btn sm danger" onClick={onRemove}>
          Xóa câu
        </button>
      </div>
      <div className="cols2">
        <label className="f">
          <span>
            Câu hỏi / đề bài <small>(chữ Hán)</small>
          </span>
          <textarea rows={2} value={q.prompt ?? ""} onChange={(e) => set({ prompt: e.target.value })} lang="zh" />
        </label>
        <label className="f">
          <span>
            Phiên âm <small>(không bắt buộc)</small>
          </span>
          <textarea rows={2} value={q.pinyin ?? ""} onChange={(e) => set({ pinyin: e.target.value })} />
        </label>
        <label className="f">
          <span>
            Lời nghe <small>(máy đọc nếu không có file; hiện ra khi xem đáp án)</small>
          </span>
          <textarea rows={2} value={q.audio ?? ""} onChange={(e) => set({ audio: e.target.value })} lang="zh" placeholder="女：…男：…问：…" />
        </label>
        {q.type !== "speak" && (
          <div>
            <MediaField label="File nghe của câu" kind="audio" value={q.audioUrl} onChange={(v) => set({ audioUrl: v })} />
            <MediaField label="Ảnh của câu" kind="image" value={q.image} onChange={(v) => set({ image: v })} />
          </div>
        )}
      </div>

      {q.type === "choice" && (
        <>
          <div className="xe-opts">
            {q.options.map((o, i) => (
              <div className="row" key={i} style={{ flexWrap: "nowrap" }}>
                <label className="check" style={{ margin: 0 }} title="Đáp án đúng">
                  <input type="radio" checked={q.answer === i} onChange={() => set({ answer: i })} />
                  <b>{LETTERS[i]}</b>
                </label>
                <input type="text" value={o} onChange={(e) => set({ options: q.options.map((x, j) => (j === i ? e.target.value : x)) })} lang="zh" />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    className="btn sm ghost"
                    onClick={() => set({ options: q.options.filter((_, j) => j !== i), answer: q.answer === i ? 0 : q.answer > i ? q.answer - 1 : q.answer })}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <div className="row">
              {q.options.length < 6 && (
                <button type="button" className="btn sm sec" onClick={() => set({ options: [...q.options, ""] })}>
                  ＋ Thêm đáp án
                </button>
              )}
              <button type="button" className="btn sm sec" onClick={() => set({ options: ["✔ Đúng", "✘ Sai"], answer: 0 })}>
                Dạng Đúng / Sai
              </button>
              <small className="muted">Chấm tròn = đáp án đúng</small>
            </div>
          </div>
          <label className="f">
            <span>Giải thích (tiếng Việt)</span>
            <textarea rows={2} value={q.explain} onChange={(e) => set({ explain: e.target.value })} />
          </label>
        </>
      )}

      {q.type === "write" && (
        <div className="cols2">
          <label className="f">
            <span>
              Đáp án được chấp nhận <small>(mỗi dòng một đáp án; để trống = câu tự luận, không tự chấm)</small>
            </span>
            <textarea rows={3} value={q.accept.join("\n")} onChange={(e) => set({ accept: e.target.value.split("\n") })} lang="zh" />
          </label>
          <label className="f">
            <span>Bài mẫu / đáp án tham khảo</span>
            <textarea rows={3} value={q.sample} onChange={(e) => set({ sample: e.target.value })} lang="zh" />
          </label>
          <label className="f">
            <span>Giải thích</span>
            <textarea rows={2} value={q.explain ?? ""} onChange={(e) => set({ explain: e.target.value })} />
          </label>
        </div>
      )}

      {q.type === "speak" && (
        <div className="cols2">
          <label className="f">
            <span>Thời gian ghi âm tối đa (giây)</span>
            <input type="text" inputMode="numeric" value={q.recordSeconds} onChange={(e) => set({ recordSeconds: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
          </label>
          <label className="f">
            <span>Bài nói mẫu (chữ Hán)</span>
            <textarea rows={3} value={q.sample} onChange={(e) => set({ sample: e.target.value })} lang="zh" />
          </label>
          <label className="f">
            <span>Dịch bài nói mẫu</span>
            <textarea rows={2} value={q.sampleVi ?? ""} onChange={(e) => set({ sampleVi: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function ExamEditor({ initial }: { initial: ExamEditorInitial }) {
  const router = useRouter();
  const [levelId, setLevelId] = useState(initial.levelId);
  const [status, setStatus] = useState<Status>(initial.status);
  const [sort, setSort] = useState(initial.sort);
  const [exam, setExam] = useState<ExamDraft>(initial.draft ?? blankExam(initial.levelId));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<ExamDraft | null>(null);
  const [json, setJson] = useState("");
  const [pending, start] = useTransition();

  const level = findLevel(levelId);
  // Số thứ tự câu đầu tiên của từng nhóm (đánh số liên tục cả đề)
  const firstNo: number[][] = [];
  exam.sections.reduce((n, s, si) => {
    firstNo[si] = [];
    return s.groups.reduce((m, g, gi) => {
      firstNo[si][gi] = m;
      return m + g.questions.length;
    }, n);
  }, 1);

  const setSection = (si: number, s: ExamSection) => setExam({ ...exam, sections: exam.sections.map((x, i) => (i === si ? s : x)) });
  const setGroup = (si: number, gi: number, g: QuestionGroup) => {
    const s = exam.sections[si];
    setSection(si, { ...s, groups: s.groups.map((x, i) => (i === gi ? g : x)) });
  };

  function save(next: Status) {
    const p = parseExamDraft(exam);
    if (!p.ok) {
      setMsg({ ok: false, text: p.error });
      return;
    }
    start(async () => {
      const r = await saveExamAction({ id: initial.id, levelId, status: next, sort, draft: p.exam });
      if (r.error) {
        setMsg({ ok: false, text: r.error });
        return;
      }
      setStatus(next);
      setMsg({ ok: true, text: r.message ?? "Đã lưu." });
      if (!initial.id && r.id) router.replace(`/quan-tri/de-thi/${r.id}`);
      else router.refresh();
    });
  }

  function openPreview() {
    const p = parseExamDraft(exam);
    if (!p.ok) setMsg({ ok: false, text: p.error });
    else setPreview(p.exam);
  }

  function importJson() {
    try {
      const p = parseExamDraft(JSON.parse(json));
      if (!p.ok) throw new Error(p.error);
      setExam(p.exam);
      setMsg({ ok: true, text: "Đã nhập đề từ JSON – kiểm tra lại rồi bấm Lưu." });
    } catch (x) {
      setMsg({ ok: false, text: `JSON chưa đúng: ${x instanceof Error ? x.message : ""}` });
    }
  }

  return (
    <>
      <div className="top">
        <Link href="/quan-tri/de-thi" className="btn sm ghost">
          ← Danh sách đề
        </Link>
        <h1>{initial.id ? "Sửa đề thi" : "Soạn đề mới"}</h1>
        <span className="sp" />
        <span className={`pill ${status}`}>{status === "published" ? "Đã đăng" : "Bản nháp"}</span>
        <button type="button" className="btn sec" onClick={openPreview}>
          👁 Xem thử
        </button>
        <button type="button" className="btn sec" disabled={pending} onClick={() => save("draft")}>
          {status === "published" ? "Gỡ xuống & lưu nháp" : "Lưu nháp"}
        </button>
        <button type="button" className="btn ok" disabled={pending} onClick={() => save("published")}>
          {pending ? "Đang lưu…" : status === "published" ? "Lưu thay đổi" : "Lưu & đăng"}
        </button>
      </div>
      {msg && <div className={`flash ${msg.ok ? "ok" : "err"}`}>{msg.text}</div>}

      <div className="card">
        <div className="cols2">
          <label className="f">
            <span>Tên đề</span>
            <input type="text" value={exam.title} onChange={(e) => setExam({ ...exam, title: e.target.value })} />
          </label>
          <label className="f">
            <span>Cấp thi</span>
            <select value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid4">
          <label className="f">
            <span>Thời gian (phút)</span>
            <input type="text" inputMode="numeric" value={exam.minutes} onChange={(e) => setExam({ ...exam, minutes: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
          </label>
          <label className="f">
            <span>
              Thang điểm <small>(trống = 100/phần)</small>
            </span>
            <input type="text" inputMode="numeric" value={exam.scale ?? ""} onChange={(e) => setExam({ ...exam, scale: Number(e.target.value.replace(/\D/g, "")) || undefined })} />
          </label>
          <label className="f">
            <span>Điểm đạt</span>
            <input type="text" inputMode="numeric" value={exam.pass ?? ""} onChange={(e) => setExam({ ...exam, pass: Number(e.target.value.replace(/\D/g, "")) || undefined })} />
          </label>
          <label className="f">
            <span>
              Thứ tự <small>(số nhỏ đứng trước)</small>
            </span>
            <input type="text" inputMode="numeric" value={sort} onChange={(e) => setSort(Number(e.target.value.replace(/[^\d-]/g, "")) || 0)} />
          </label>
        </div>
        {level && <p className="muted">Cấu trúc đề thật: {level.format}</p>}
      </div>

      {exam.sections.map((s, si) => (
        <div className="card xe-sec" key={si}>
          <div className="row">
            <h2 style={{ margin: 0 }}>
              Phần {si + 1} · {KIND_LABEL[s.kind]}
            </h2>
            <span style={{ flex: 1 }} />
            <button type="button" className="btn sm ghost" onClick={() => setExam({ ...exam, sections: move(exam.sections, si, -1) })}>
              ↑
            </button>
            <button type="button" className="btn sm ghost" onClick={() => setExam({ ...exam, sections: move(exam.sections, si, 1) })}>
              ↓
            </button>
            <button
              type="button"
              className="btn sm danger"
              onClick={() => confirm(`Xóa cả phần ${si + 1}?`) && setExam({ ...exam, sections: exam.sections.filter((_, i) => i !== si) })}
            >
              Xóa phần
            </button>
          </div>
          <div className="grid4" style={{ marginTop: 10 }}>
            <label className="f">
              <span>Loại phần</span>
              <select value={s.kind} onChange={(e) => setSection(si, { ...s, kind: e.target.value as ExamSection["kind"] })}>
                {(Object.keys(KIND_LABEL) as ExamSection["kind"][]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              <span>Tên tiếng Trung</span>
              <input type="text" value={s.zh} onChange={(e) => setSection(si, { ...s, zh: e.target.value })} lang="zh" />
            </label>
            <label className="f">
              <span>Tên phần</span>
              <input type="text" value={s.title} onChange={(e) => setSection(si, { ...s, title: e.target.value })} />
            </label>
            <label className="f">
              <span>Hướng dẫn chung</span>
              <input type="text" value={s.instructions} onChange={(e) => setSection(si, { ...s, instructions: e.target.value })} />
            </label>
          </div>

          {s.groups.map((g, gi) => (
            <div className="xe-grp" key={gi}>
              <div className="row">
                <b>
                  Nhóm {gi + 1} <small className="muted">(một dạng bài)</small>
                </b>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn sm ghost" onClick={() => setSection(si, { ...s, groups: move(s.groups, gi, -1) })}>
                  ↑
                </button>
                <button type="button" className="btn sm ghost" onClick={() => setSection(si, { ...s, groups: move(s.groups, gi, 1) })}>
                  ↓
                </button>
                <button
                  type="button"
                  className="btn sm danger"
                  onClick={() => confirm(`Xóa nhóm ${gi + 1}?`) && setSection(si, { ...s, groups: s.groups.filter((_, i) => i !== gi) })}
                >
                  Xóa nhóm
                </button>
              </div>
              <label className="f" style={{ marginTop: 8 }}>
                <span>Hướng dẫn dạng bài</span>
                <input type="text" value={g.instructions} onChange={(e) => setGroup(si, gi, { ...g, instructions: e.target.value })} placeholder="Ví dụ: Nghe đoạn hội thoại, chọn đáp án đúng." />
              </label>
              <details className="xe-more" open={Boolean(g.passage || g.image || g.audioUrl)}>
                <summary>Bài đọc / ảnh / file nghe dùng chung cho cả nhóm</summary>
                <label className="f">
                  <span>Bài đọc (đoạn văn)</span>
                  <textarea rows={4} value={g.passage ?? ""} onChange={(e) => setGroup(si, gi, { ...g, passage: e.target.value || undefined })} lang="zh" />
                </label>
                <div className="cols2">
                  <MediaField label="Ảnh chung (vd 6 tranh A–F)" kind="image" value={g.image} onChange={(v) => setGroup(si, gi, { ...g, image: v })} />
                  <MediaField label="File nghe chung" kind="audio" value={g.audioUrl} onChange={(v) => setGroup(si, gi, { ...g, audioUrl: v })} />
                </div>
              </details>
              {g.questions.map((q, qi) => {
                return (
                  <QuestionEditor
                    key={qi}
                    q={q}
                    no={firstNo[si][gi] + qi}
                    onChange={(nq) => setGroup(si, gi, { ...g, questions: g.questions.map((x, i) => (i === qi ? nq : x)) })}
                    onRemove={() => setGroup(si, gi, { ...g, questions: g.questions.filter((_, i) => i !== qi) })}
                    onMove={(d) => setGroup(si, gi, { ...g, questions: move(g.questions, qi, d) })}
                  />
                );
              })}
              <button
                type="button"
                className="btn sm sec"
                onClick={() => {
                  const last = g.questions[g.questions.length - 1];
                  const nq: Question =
                    last?.type === "choice" ? { type: "choice", prompt: "", options: last.options.map(() => ""), answer: 0, explain: "" } : blankQuestion(s.kind);
                  if (last?.type === "choice" && last.options[0] === "✔ Đúng" && nq.type === "choice") nq.options = [...last.options];
                  setGroup(si, gi, { ...g, questions: [...g.questions, nq] });
                }}
              >
                ＋ Thêm câu
              </button>
            </div>
          ))}
          <button type="button" className="btn sm sec" onClick={() => setSection(si, { ...s, groups: [...s.groups, { instructions: "", questions: [blankQuestion(s.kind)] }] })}>
            ＋ Thêm nhóm (dạng bài mới)
          </button>
        </div>
      ))}

      <div className="card">
        <div className="row">
          {(Object.keys(KIND_LABEL) as ExamSection["kind"][]).map((k) => (
            <button key={k} type="button" className="btn sm sec" onClick={() => setExam({ ...exam, sections: [...exam.sections, blankSection(k)] })}>
              ＋ Thêm phần {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <details className="xe-more" style={{ marginTop: 14 }}>
          <summary>Nhập / xuất đề dạng JSON (sao chép đề, soạn nhanh)</summary>
          <p className="muted">Bấm “Xuất” để lấy JSON của đề đang soạn; dán JSON vào ô rồi bấm “Nhập” để thay toàn bộ nội dung.</p>
          <textarea rows={8} value={json} onChange={(e) => setJson(e.target.value)} style={{ fontFamily: "monospace", fontSize: 13 }} />
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" className="btn sm sec" onClick={() => setJson(JSON.stringify(exam, null, 2))}>
              Xuất
            </button>
            <button type="button" className="btn sm sec" onClick={importJson} disabled={!json.trim()}>
              Nhập
            </button>
          </div>
        </details>
      </div>

      {initial.id && (
        <p style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn danger"
            disabled={pending}
            onClick={() => {
              if (!confirm("Xóa hẳn đề này? Không khôi phục được.")) return;
              start(async () => {
                const r = await deleteExamAction(initial.id ?? 0);
                if (r.ok) router.replace("/quan-tri/de-thi");
                else setMsg({ ok: false, text: r.error ?? "Chưa xóa được." });
              });
            }}
          >
            🗑 Xóa đề
          </button>
        </p>
      )}

      {preview && level && (
        <div className="xe-prev" role="dialog" aria-modal="true" aria-label="Xem thử đề">
          <div className="xe-prev-bar">
            <b>Xem thử · {preview.title}</b>
            <span style={{ flex: 1 }} />
            <button type="button" className="btn sm gold" onClick={() => setPreview(null)}>
              Đóng ✕
            </button>
          </div>
          <div className="xe-prev-body pg-de-thi">
            <ExamPlayer level={level} exam={{ id: "preview", ...preview }} examKey={`preview/${initial.id ?? "new"}`} />
          </div>
        </div>
      )}
    </>
  );
}
