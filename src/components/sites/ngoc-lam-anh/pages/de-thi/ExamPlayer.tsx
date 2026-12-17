"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BRAND, PHONE_LABEL } from "../../data";
import { SERVER_NOTICE, SPEAKING_NOTICE, saveResultOnline } from "./api";
import { flatQuestions, type Exam, type Level, type Question, type QuestionGroup, type WriteQuestion } from "./exams";
import { canRecord, canSpeak, speakZh, stopSpeaking } from "./speech";
import { addResult, parseJSON, progressKey, removeKey, useStored, writeJSON, type Progress } from "./storage";

const LETTERS = "ABCDEF";
const MAX_PLAYS = 2;

type Phase = "intro" | "doing" | "done";

type SectionScore = { title: string; speaking: boolean; correct: number; total: number; points: number };

type Summary = {
  auto: boolean;
  sec: number;
  sections: SectionScore[];
  score: number;
  max: number;
  correct: number;
  total: number;
  speakingOnly: boolean;
};

const noopSubscribe = () => () => {};

/** Thời điểm hiện tại (ms) — chỉ gọi trong trình xử lý sự kiện / bộ đếm giờ */
function nowMs(): number {
  return Date.now();
}

/** So khớp câu viết: bỏ khoảng trắng và dấu câu Trung/Việt */
function norm(v: string): string {
  return v.replace(/[\s，。！？、；：,.!?;:“”"'‘’（）()《》〈〉…—\-]/g, "").toLowerCase();
}
function writeOk(q: WriteQuestion, v: string | undefined): boolean {
  return q.accept.length > 0 && Boolean(v?.trim()) && q.accept.some((a) => norm(a) === norm(v ?? ""));
}
/** Câu có được tính điểm không (câu viết không có đáp án chuẩn thì tự đối chiếu bài mẫu) */
function graded(q: Question): boolean {
  return q.type !== "write" || q.accept.length > 0;
}

function mmss(s: number): string {
  const v = Math.max(0, Math.round(s));
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
}

export function ExamPlayer({ level, exam, examKey }: { level: Level; exam: Exam; examKey: string }) {
  const items = useMemo(() => flatQuestions(exam), [exam]);
  const choiceCount = items.filter((i) => i.q.type !== "speak").length;
  const speakingOnly = choiceCount === 0;

  const tts = useSyncExternalStore(noopSubscribe, canSpeak, () => true);
  const mic = useSyncExternalStore(noopSubscribe, canRecord, () => true);
  const savedProgress = parseJSON<Progress | null>(useStored(progressKey(examKey)), null);

  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState<string | null>(null);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [recs, setRecs] = useState<Record<number, string>>({});
  const [recording, setRecording] = useState<{ no: number; until: number } | null>(null);
  const [micError, setMicError] = useState("");
  const [armed, setArmed] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);

  const topRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recTimer = useRef<number | undefined>(undefined);
  const urlsRef = useRef<string[]>([]);
  const finishRef = useRef<(auto: boolean) => void>(() => {});
  const armTimer = useRef<number | undefined>(undefined);

  const limit = exam.minutes * 60;
  const left = limit - (now - start) / 1000;

  // Đồng hồ: cập nhật mỗi giây, hết giờ thì tự nộp bài
  useEffect(() => {
    if (phase !== "doing") return;
    const id = window.setInterval(() => {
      const t = nowMs();
      setNow(t);
      if (limit - (t - start) / 1000 <= 0) finishRef.current(true);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, start, limit]);

  // Dọn dẹp khi đóng đề: dừng đọc, dừng ghi âm, giải phóng bản ghi
  useEffect(() => {
    const urls = urlsRef;
    return () => {
      stopSpeaking();
      audioRef.current?.pause();
      window.clearTimeout(recTimer.current);
      window.clearTimeout(armTimer.current);
      const r = recRef.current;
      if (r && r.state !== "inactive") r.stop();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  function begin(resume: boolean) {
    const t = nowMs();
    const valid = resume && savedProgress && t - savedProgress.start < limit * 1000;
    const st = valid ? savedProgress.start : t;
    const ans = valid ? savedProgress.answers : {};
    const txt = valid ? (savedProgress.texts ?? {}) : {};
    setStart(st);
    setNow(t);
    setAnswers(ans);
    setTexts(txt);
    setPlays({});
    setShown({});
    setSummary(null);
    setArmed(false);
    writeJSON(progressKey(examKey), { start: st, answers: ans, texts: txt } satisfies Progress);
    setPhase("doing");
    topRef.current?.scrollIntoView({ block: "start" });
  }

  function choose(no: number, i: number) {
    if (phase !== "doing") return;
    const next = { ...answers, [no]: i };
    setAnswers(next);
    writeJSON(progressKey(examKey), { start, answers: next, texts } satisfies Progress);
  }

  function typeText(no: number, v: string) {
    if (phase !== "doing") return;
    const next = { ...texts, [no]: v.slice(0, 2000) };
    setTexts(next);
    writeJSON(progressKey(examKey), { start, answers, texts: next } satisfies Progress);
  }

  /** Phát lời nghe: file mp3 nếu có, không thì giọng máy. Khi đang thi mỗi đoạn nghe tối đa MAX_PLAYS lần. */
  function listen(key: string, text: string | undefined, src: string | undefined) {
    const used = plays[key] ?? 0;
    if (phase === "doing" && used >= MAX_PLAYS) return;
    if (phase === "doing") setPlays({ ...plays, [key]: used + 1 });
    stopSpeaking();
    audioRef.current?.pause();
    setPlaying(key);
    const end = () => setPlaying((p) => (p === key ? null : p));
    if (src) {
      const a = new Audio(src);
      audioRef.current = a;
      a.onended = end;
      a.onerror = end;
      void a.play().catch(end);
    } else if (text) speakZh(text, end);
    else end();
  }

  function answered(no: number, q: Question): boolean {
    if (q.type === "choice") return answers[no] != null;
    if (q.type === "speak") return Boolean(recs[no]);
    return Boolean(texts[no]?.trim());
  }
  function correct(no: number, q: Question): boolean {
    if (q.type === "choice") return answers[no] === q.answer;
    if (q.type === "speak") return Boolean(recs[no]);
    return writeOk(q, texts[no]);
  }

  function stopRec() {
    window.clearTimeout(recTimer.current);
    const r = recRef.current;
    if (r && r.state !== "inactive") r.stop();
  }

  async function startRec(no: number, seconds: number) {
    if (phase !== "doing") return;
    stopRec();
    stopSpeaking();
    setMicError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMicError("Không mở được micro. Hãy cho phép trình duyệt dùng micro rồi bấm Ghi âm lại.");
      return;
    }
    const mr = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
      const url = URL.createObjectURL(blob);
      urlsRef.current.push(url);
      setRecs((prev) => ({ ...prev, [no]: url }));
      setRecording((r) => (r && r.no === no ? null : r));
      if (recRef.current === mr) recRef.current = null;
    };
    recRef.current = mr;
    mr.start();
    const t = nowMs();
    setNow(t);
    setRecording({ no, until: t + seconds * 1000 });
    recTimer.current = window.setTimeout(() => {
      if (mr.state !== "inactive") mr.stop();
    }, seconds * 1000);
  }

  function finish(auto: boolean) {
    if (phase !== "doing") return;
    stopSpeaking();
    audioRef.current?.pause();
    stopRec();
    const sec = Math.min(limit, Math.round((nowMs() - start) / 1000));
    const sections: SectionScore[] = exam.sections.map((s, si) => {
      const qs = items.filter((i) => i.section === si && graded(i.q));
      const speaking = s.kind === "speaking";
      const right = qs.filter((i) => correct(i.no, i.q)).length;
      const points = qs.length ? Math.round((right / qs.length) * 100) : 0;
      return { title: `${s.zh} · ${s.title}`, speaking, correct: right, total: qs.length, points };
    });
    const scored = sections.filter((s) => !s.speaking && s.total > 0);
    const score = speakingOnly ? sections.reduce((n, s) => n + s.correct, 0) : scored.reduce((n, s) => n + s.points, 0);
    const max = speakingOnly ? items.length : scored.length * 100;
    const right = scored.reduce((n, s) => n + s.correct, 0);
    const total = scored.reduce((n, s) => n + s.total, 0);
    const sum: Summary = { auto, sec, sections, score, max, correct: right, total, speakingOnly };
    const row = { score, max, correct: right, total, sec, at: nowMs(), speaking: speakingOnly };
    addResult(examKey, row);
    void saveResultOnline(examKey, row);
    removeKey(progressKey(examKey));
    setSummary(sum);
    setPhase("done");
    setArmed(false);
    topRef.current?.scrollIntoView({ block: "start" });
  }

  useEffect(() => {
    finishRef.current = finish;
  });

  function askSubmit() {
    if (!armed) {
      setArmed(true);
      window.clearTimeout(armTimer.current);
      armTimer.current = window.setTimeout(() => setArmed(false), 5000);
      const miss = items.find((i) => !answered(i.no, i.q));
      if (miss) document.getElementById(`${examKey}-q${miss.no}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    finish(false);
  }

  const missing = items.filter((i) => !answered(i.no, i.q)).length;
  const doneCount = items.length - missing;
  const done = phase === "done";

  const paperHead = (
    <div className="dx-hd">
      <p>
        <b>{BRAND.fullName.toUpperCase()}</b> · {PHONE_LABEL}
      </p>
      <h1>
        {level.name} · {exam.title}
      </h1>
      <p>{level.speaking ? "THI NÓI · ghi âm trên máy" : "MÔN: TIẾNG TRUNG QUỐC"} · Thời gian: {exam.minutes} phút</p>
      {exam.source && <p className="xv-src">{exam.source}</p>}
    </div>
  );

  if (phase === "intro") {
    const hasProgress = Boolean(savedProgress);
    return (
      <div className="dx" ref={topRef}>
        <div className="dx-paper" style={{ textAlign: "center" }}>
          {paperHead}
          <p style={{ fontSize: 18 }}>
            ⏱ Thời gian làm bài: <b>{exam.minutes} phút</b> · <b>{items.length} câu</b>
            {speakingOnly ? " thi nói" : " trắc nghiệm"}
            {exam.scale ? ` · thang điểm ${exam.scale}` : ""}
            {exam.pass ? ` · đạt từ ${exam.pass} điểm` : ""}
          </p>
          <p className="muted" style={{ marginTop: 6 }}>
            Đồng hồ bắt đầu chạy khi bấm “Bắt đầu”. Hết giờ bài được nộp tự động. Sau khi nộp sẽ có điểm, đáp án và giải
            thích từng câu.
          </p>
          {!tts && (
            <p className="xv-warn">
              Trình duyệt này không có giọng đọc tiếng Trung, phần nghe sẽ hiện lời thoại dạng chữ. Nên dùng Chrome / Edge /
              Safari bản mới.
            </p>
          )}
          {level.speaking && (
            <p className="xv-warn">
              {mic
                ? "Phần thi nói dùng micro của máy để ghi âm, bản ghi chỉ nằm trên trình duyệt của bạn. "
                : "Trình duyệt này không hỗ trợ ghi âm – bạn vẫn có thể nghe đề và xem bài nói mẫu. "}
              Chấm điểm phát âm cần máy chủ – trung tâm sẽ bật sau.
            </p>
          )}
          <p style={{ marginTop: 16, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {hasProgress && (
              <button type="button" className="btn pri" onClick={() => begin(true)}>
                ▶ Làm tiếp bài đang làm
              </button>
            )}
            <button type="button" className={hasProgress ? "btn" : "btn pri"} onClick={() => begin(false)}>
              {hasProgress ? "↻ Làm lại từ đầu" : "▶ Bắt đầu làm bài"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  /** Nút nghe cho một câu (key "q12") hoặc cả nhóm (key "g1-0") */
  function playButton(key: string, text: string | undefined, src: string | undefined, label = "Nghe") {
    if (!text && !src) return null;
    const used = plays[key] ?? 0;
    if (!src && !tts) {
      return (
        <button type="button" className="xv-play" onClick={() => setShown({ ...shown, [key]: true })}>
          📄 Xem lời thoại
        </button>
      );
    }
    const on = playing === key;
    return (
      <button type="button" className={`xv-play${on ? " on" : ""}`} onClick={() => listen(key, text, src)} disabled={!done && used >= MAX_PLAYS}>
        🔊 {on ? "Đang phát…" : done ? `${label} lại` : used >= MAX_PLAYS ? "Hết lượt nghe" : `${label} (còn ${MAX_PLAYS - used} lượt)`}
      </button>
    );
  }

  function renderQuestion(no: number, q: Question) {
    const id = `${examKey}-q${no}`;
    const audioUrl = q.type === "speak" ? undefined : q.audioUrl;
    const image = q.type === "speak" ? undefined : q.image;
    const audioBtn = playButton(`q${no}`, q.audio, audioUrl);
    const transcript = q.audio && (done || (!tts && !audioUrl && shown[`q${no}`])) ? <div className="xv-tr">🎧 {q.audio}</div> : null;
    const pic = image ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="xv-img" src={image} alt={`Hình câu ${no}`} loading="lazy" />
    ) : null;

    if (q.type === "write") {
      const v = texts[no] ?? "";
      const auto = q.accept.length > 0;
      const ok = writeOk(q, v);
      return (
        <div className={`dx-q${done && auto ? (ok ? " ok" : " no") : ""}`} id={id} key={id}>
          <div className="qq">
            <b>Câu {no}.</b> {audioBtn}
          </div>
          {pic}
          {q.prompt && <div className="xv-p">{q.prompt}</div>}
          {q.pinyin && <div className="xv-py">{q.pinyin}</div>}
          {transcript}
          <textarea
            className="xv-write"
            value={v}
            disabled={done}
            rows={auto ? 2 : 5}
            placeholder="Gõ câu trả lời bằng chữ Hán…"
            onChange={(e) => typeText(no, e.target.value)}
            lang="zh"
          />
          {done && (
            <div className="dx-ex">
              <div>
                {auto ? (
                  <b style={{ color: ok ? "#2b8a3e" : "#c92a2a" }}>{ok ? "✓ Đúng" : v.trim() ? "✗ Chưa đúng" : "✗ Chưa làm"}</b>
                ) : (
                  <b style={{ color: "#8a5a00" }}>✎ Câu tự luận – tự đối chiếu với bài mẫu</b>
                )}{" "}
                · {auto ? "Đáp án" : "Bài mẫu"}:
              </div>
              <div className="xv-sample">{q.sample || q.accept[0]}</div>
              {q.explain && <div style={{ margin: "4px 0" }}>{q.explain}</div>}
            </div>
          )}
        </div>
      );
    }

    if (q.type === "choice") {
      const me = answers[no];
      const ok = me === q.answer;
      return (
        <div className={`dx-q${done ? (ok ? " ok" : " no") : ""}`} id={id} key={id}>
          <div className="qq">
            <b>Câu {no}.</b> {audioBtn}
          </div>
          {pic}
          {q.prompt && <div className="xv-p">{q.prompt}</div>}
          {q.pinyin && <div className="xv-py">{q.pinyin}</div>}
          {transcript}
          <div className={`dx-o${q.options.every((o) => !o) ? " xv-abc" : ""}`}>
            {q.options.map((o, i) => {
              let cls = "";
              if (done) cls = i === q.answer ? "right" : i === me ? "wrong" : "";
              else if (me === i) cls = "sel";
              return (
                <label className={cls} key={i}>
                  <input type="radio" name={id} checked={me === i} disabled={done} onChange={() => choose(no, i)} />
                  <span>
                    <b>{LETTERS[i]}.</b> {o}
                  </span>
                </label>
              );
            })}
          </div>
          {done && (
            <div className="dx-ex">
              <div>
                <b style={{ color: ok ? "#2b8a3e" : "#c92a2a" }}>
                  {ok ? "✓ Đúng" : me == null ? "✗ Chưa làm" : `✗ Sai – bạn chọn ${LETTERS[me]}`}
                </b>{" "}
                · Đáp án đúng: <b>{LETTERS[q.answer]}</b>
              </div>
              <div style={{ margin: "4px 0" }}>{q.explain}</div>
            </div>
          )}
        </div>
      );
    }

    const isRec = recording?.no === no;
    const recLeft = isRec && recording ? Math.max(0, Math.ceil((recording.until - now) / 1000)) : 0;
    return (
      <div className={`dx-q${done ? (recs[no] ? " ok" : " no") : ""}`} id={id} key={id}>
        <div className="qq">
          <b>Câu {no}.</b> {audioBtn}
        </div>
        {q.prompt && <div className="xv-p">{q.prompt}</div>}
        {q.pinyin && <div className="xv-py">{q.pinyin}</div>}
        {transcript}
        <div className="xv-rec">
          {!done &&
            (mic ? (
              isRec ? (
                <button type="button" className="btn sm pri xv-recbtn on" onClick={stopRec}>
                  ⏹ Dừng ghi ({recLeft}s)
                </button>
              ) : (
                <button type="button" className="btn sm xv-recbtn" onClick={() => void startRec(no, q.recordSeconds)}>
                  🎙 {recs[no] ? "Ghi âm lại" : "Ghi âm"} (tối đa {q.recordSeconds}s)
                </button>
              )
            ) : (
              <span className="muted">Trình duyệt không hỗ trợ ghi âm.</span>
            ))}
          {recs[no] && !isRec && (
            <audio controls src={recs[no]}>
              <track kind="captions" />
            </audio>
          )}
        </div>
        {done && (
          <div className="dx-ex">
            <div>
              <b style={{ color: recs[no] ? "#2b8a3e" : "#c92a2a" }}>{recs[no] ? "✓ Đã ghi âm" : "✗ Chưa ghi âm"}</b> · Bài
              nói mẫu:
            </div>
            <div className="xv-sample">{q.sample}</div>
            {q.sampleVi && <div className="w">{q.sampleVi}</div>}
          </div>
        )}
      </div>
    );
  }

  function renderGroupMedia(key: string, g: QuestionGroup) {
    if (!g.audioUrl && !g.image && !g.passage) return null;
    return (
      <div className="xv-grp">
        {g.audioUrl && g.fullAudio && (
          <div className="xv-full">
            <b>🎧 Bài nghe đầy đủ</b>
            <span>Bấm ▶ và làm bài theo đúng thứ tự như khi thi thật.</span>
            <audio controls preload="metadata" src={g.audioUrl} onPlay={() => stopSpeaking()} />
          </div>
        )}
        {g.audioUrl && !g.fullAudio && <p>{playButton(key, undefined, g.audioUrl, "Nghe đoạn ghi âm")}</p>}
        {g.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="xv-img" src={g.image} alt="Hình của nhóm câu hỏi" loading="lazy" />
        )}
        {g.passage && <div className="xv-passage">{g.passage}</div>}
      </div>
    );
  }

  return (
    <div className="dx" ref={topRef}>
      <div className="dx-top">
        <b className="t">
          {exam.title} · {items.length} câu
        </b>
        <span className={`dx-clock${!done && left < 300 ? " low" : ""}`}>{done ? "Đã nộp" : mmss(left)}</span>
        <span>
          {speakingOnly ? "Đã ghi" : "Đã làm"} {doneCount}/{items.length}
        </span>
        {!done && (
          <button type="button" className="btn pri sm" onClick={askSubmit}>
            {armed ? (missing ? `Còn ${missing} câu chưa làm – bấm lần nữa để nộp` : "Bấm lần nữa để nộp bài") : "📤 Nộp bài"}
          </button>
        )}
        <div className="dx-nav">
          {items.map((i) => {
            let cls = "";
            if (done) cls = !graded(i.q) ? "d" : correct(i.no, i.q) ? "ok" : "no";
            else if (answered(i.no, i.q)) cls = "d";
            return (
              <button
                type="button"
                key={i.no}
                className={cls}
                onClick={() =>
                  document.getElementById(`${examKey}-q${i.no}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              >
                {i.no}
              </button>
            );
          })}
        </div>
      </div>

      <div className="dx-paper">
        {paperHead}
        {done && summary && (
          <div className="dx-res">
            {summary.auto && <p>⏰ Hết giờ – bài đã được nộp tự động.</p>}
            {summary.speakingOnly ? (
              <>
                <div className="sc">
                  {summary.score}/{summary.max}
                </div>
                <p>câu đã ghi âm · thời gian {mmss(summary.sec)}</p>
                <p className="xv-note">{SPEAKING_NOTICE}</p>
              </>
            ) : (
              <>
                <div className="sc">
                  {summary.score} / {summary.max} điểm
                </div>
                <p>
                  Đúng <b>{summary.correct}/{summary.total}</b> câu · thời gian làm {mmss(summary.sec)}
                  {exam.pass && summary.max === exam.scale
                    ? summary.score >= exam.pass
                      ? ` · ĐẠT (từ ${exam.pass} điểm)`
                      : ` · CHƯA ĐẠT (cần ${exam.pass} điểm)`
                    : ""}
                </p>
                <div className="xv-secs">
                  {summary.sections.map((s) => (
                    <span key={s.title}>
                      {s.title}: <b>{s.speaking ? `${s.correct}/${s.total} câu đã ghi` : `${s.points} điểm (${s.correct}/${s.total})`}</b>
                    </span>
                  ))}
                </div>
              </>
            )}
            <p className="xv-note">
              Kết quả được lưu trên trình duyệt này. Lưu điểm vào tài khoản học viên: {SERVER_NOTICE.toLowerCase()}
            </p>
            <p style={{ marginTop: 10 }}>
              <button type="button" className="btn gold" onClick={() => begin(false)}>
                ↻ Làm lại đề này
              </button>
            </p>
          </div>
        )}
        {micError && <p className="xv-warn">{micError}</p>}

        {exam.sections.map((s, si) => (
          <div className="dx-part" key={s.zh}>
            <div className="dx-ins">
              {s.zh} · {s.title}
            </div>
            <p className="muted xv-si">{s.instructions}</p>
            {s.groups.map((g, gi) => (
              <div key={gi}>
                <p className="xv-gi">{g.instructions}</p>
                {renderGroupMedia(`g${si}-${gi}`, g)}
                {items.filter((i) => i.section === si && i.group === gi).map((i) => renderQuestion(i.no, i.q))}
              </div>
            ))}
          </div>
        ))}

        {!done && (
          <p style={{ textAlign: "center", marginTop: 20 }}>
            <button type="button" className="btn pri" onClick={askSubmit}>
              {armed ? "Bấm lần nữa để nộp bài" : "📤 Nộp bài"}
            </button>
          </p>
        )}
        <p className="muted" style={{ textAlign: "center" }}>
          ------ HẾT ------
        </p>
      </div>
    </div>
  );
}
