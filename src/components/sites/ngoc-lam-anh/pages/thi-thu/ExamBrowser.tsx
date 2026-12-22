"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { REGISTER_HREF, ZALO_HREF, href } from "../../data";
import { RESULTS_KEY, parseJSON, useStored, type ResultRow } from "../de-thi/storage";
import type { ExamSummary, LevelEntry, SystemEntry, SystemId } from "./catalog";

const SYSTEM_IDS: SystemId[] = ["hsk20", "hskk", "hsk30", "hskk30"];
const SEAL: Record<SystemId, string> = { hsk20: "汉", hskk: "说", hsk30: "新", hskk30: "口" };

// Hệ thi đang chọn đi theo #hash trên URL, để menu con "Thi thử HSK" (#hsk20, #hsk30…) mở đúng hệ.
function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
function useHashSystem(): SystemId {
  const h = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1),
    () => "",
  );
  return (SYSTEM_IDS as string[]).includes(h) ? (h as SystemId) : "hsk20";
}

const examCount = (s: SystemEntry) => s.levels.reduce((n, l) => n + l.exams.length, 0);
const firstReady = (s: SystemEntry) => (s.levels.find((l) => l.exams.length) ?? s.levels[0]).name;

type Filter = "all" | "todo" | "done";

// Bấm menu con (#hsk30…) hoặc mở trang kèm #hash thì cuộn tới kho đề.
function useScrollToBank() {
  useEffect(() => {
    const go = () => {
      if ((SYSTEM_IDS as string[]).includes(window.location.hash.slice(1)))
        window.setTimeout(() => document.getElementById("kho-de")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
}

export function ExamBrowser({ catalog }: { catalog: SystemEntry[] }) {
  const sysId = useHashSystem();
  useScrollToBank();
  const system = catalog.find((s) => s.id === sysId) ?? catalog[0];
  const [levelBySys, setLevelBySys] = useState<Partial<Record<SystemId, string>>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const results = parseJSON<Record<string, ResultRow[]>>(useStored(RESULTS_KEY), {});

  const levelName = levelBySys[system.id] ?? firstReady(system);
  const level = system.levels.find((l) => l.name === levelName) ?? system.levels[0];
  const keyOf = (e: ExamSummary) => `${level.levelId}/${e.id}`;
  const shown = level.exams.filter((e) => {
    const done = (results[keyOf(e)]?.length ?? 0) > 0;
    return filter === "all" || (filter === "done" ? done : !done);
  });
  const doneCount = level.exams.filter((e) => results[keyOf(e)]?.length).length;

  return (
    <section className="block light tt-kho" id="kho-de">
      <div className="wrap">
        <div className="head">
          <div className="zh">汉语考试题库</div>
          <h2>Kho đề thi thử</h2>
          <p>Chọn hệ thi và cấp độ, bấm “Vào thi” để làm bài có giờ như thi thật.</p>
        </div>

        <nav className="tt-sys" aria-label="Hệ thi">
          {catalog.map((s) => {
            const on = s.id === system.id;
            return (
              <a key={s.id} href={`#${s.id}`} className={on ? "on" : undefined} aria-current={on ? "true" : undefined}>
                <span className="seal">{SEAL[s.id]}</span>
                <span className="tx">
                  <b>{s.label}</b>
                  <small>
                    {s.levels.length} cấp · {examCount(s) ? `${examCount(s)} đề` : "đề đang soạn"}
                  </small>
                </span>
              </a>
            );
          })}
        </nav>

        <div className="tt-sys-intro">
          <span className="zh">{system.zh}</span>
          <div>
            <b>{system.title}</b>
            <p>{system.intro}</p>
          </div>
        </div>

        <div className="tt-levels" role="tablist" aria-label="Cấp độ">
          {system.levels.map((l) => {
            const on = l.name === level.name;
            return (
              <button
                key={l.name}
                type="button"
                role="tab"
                aria-selected={on}
                className={on ? "on" : undefined}
                onClick={() => {
                  setLevelBySys((m) => ({ ...m, [system.id]: l.name }));
                  setFilter("all");
                }}
              >
                <small>{l.band}</small>
                <b>{l.name}</b>
                <i>{l.exams.length ? `${l.exams.length} đề` : "sắp có"}</i>
              </button>
            );
          })}
        </div>

        <div className="tt-bar">
          <div className="tt-lvinfo">
            <b>{level.name}</b>
            <span>{level.format ?? level.note}</span>
          </div>
          {level.exams.length > 0 && (
            <div className="tt-filter" role="group" aria-label="Lọc đề">
              {(
                [
                  ["all", `Tất cả (${level.exams.length})`],
                  ["todo", `Chưa làm (${level.exams.length - doneCount})`],
                  ["done", `Đã làm (${doneCount})`],
                ] as const
              ).map(([k, t]) => (
                <button key={k} type="button" className={filter === k ? "on" : undefined} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        {level.exams.length === 0 ? (
          <Empty level={level} />
        ) : shown.length === 0 ? (
          <p className="tt-none">{filter === "done" ? "Bạn chưa làm đề nào ở cấp này." : "Bạn đã làm hết các đề ở cấp này 🎉"}</p>
        ) : (
          <div className="tt-grid">
            {shown.map((e) => (
              <ExamCard
                key={e.id}
                no={level.exams.indexOf(e) + 1}
                exam={e}
                level={level}
                seal={SEAL[system.id]}
                std={system.id.includes("30") ? "3.0" : "2.0"}
                rows={results[keyOf(e)] ?? []}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function scoreText(r: ResultRow) {
  return r.speaking ? `${r.correct}/${r.total} câu` : `${r.score}/${r.max}`;
}

function ExamCard({
  no,
  exam,
  level,
  seal,
  std,
  rows,
}: {
  no: number;
  exam: ExamSummary;
  level: LevelEntry;
  seal: string;
  std: string;
  rows: ResultRow[];
}) {
  const best = rows.length ? rows.reduce((a, b) => (b.score / b.max > a.score / a.max ? b : a)) : null;
  const pct = best ? Math.round((best.score / Math.max(1, best.max)) * 100) : 0;
  const go = href(`de-thi?l=${level.levelId}&de=${exam.id}`);
  return (
    <article className="tt-card">
      <div className="rib" />
      <div className="top">
        <div className="cover" aria-hidden>
          <span className="s">{seal}</span>
          <b>{level.name}</b>
          <i>{std}</i>
        </div>
        <div className="info">
          <div className="tags">
            <span className="t band">{level.band}</span>
            <span className={exam.source ? "t off" : "t own"}>{exam.source ? "Đề mẫu chính thức" : "Đề luyện trung tâm"}</span>
            <span className="t free">Miễn phí</span>
          </div>
          <h3>
            Đề số {no} · {exam.title}
          </h3>
          <p className="meta">
            ⏱ {exam.minutes} phút · ✎ {exam.questions} câu
          </p>
          <div className="prog">
            <span className={best ? "done" : undefined}>
              {best ? `Đã thi ${rows.length} lần · cao nhất ${scoreText(best)}` : "Chưa làm"}
            </span>
            <span>{best ? `${pct}%` : "0%"}</span>
          </div>
          <div className="bar">
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <div className="parts">
        {exam.parts.map((p) => (
          <span key={p.title}>
            <b>{p.title}</b>
            <small>{p.count} câu</small>
          </span>
        ))}
      </div>
      <a className="btn pri sm go" href={go}>
        {best ? "↻ Thi lại" : level.speaking ? "🎙 Vào thi nói" : "▶ Vào thi"}
      </a>
    </article>
  );
}

function Empty({ level }: { level: LevelEntry }) {
  return (
    <div className="tt-empty">
      <div className="s">待</div>
      <b>Đề {level.name} đang được giáo viên biên soạn</b>
      <p>Trong lúc chờ, bạn có thể làm đề cấp khác hoặc nhắn trung tâm để được tư vấn lộ trình ôn thi.</p>
      <div className="acts">
        <a className="btn sm" href={ZALO_HREF} target="_blank" rel="noopener noreferrer">
          💬 Nhắn tư vấn
        </a>
        <a className="btn pri sm" href={href(REGISTER_HREF)}>
          Đăng ký học
        </a>
      </div>
    </div>
  );
}
