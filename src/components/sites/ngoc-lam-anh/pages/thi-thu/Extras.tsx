"use client";

import { useState } from "react";

const OPTS = [
  ["A", "06:00"],
  ["B", "07:00"],
  ["C", "07:30"],
  ["D", "08:00"],
] as const;

/** Câu nghe mẫu + phiếu điểm minh họa: cho học viên thấy phòng thi trước khi vào thi thật. */
export function DemoRoom() {
  const [pick, setPick] = useState<string>("D");
  const right = pick === "D";
  return (
    <div className="tt-demo">
      <div className="q">
        <span className="pill">🎧 Câu mẫu · Nghe HSK 1</span>
        <div className="say">
          <b className="han">男：明天八点见面吧。</b>
          <small>Nán: Míngtiān bā diǎn jiànmiàn ba.</small>
        </div>
        <p className="ask">
          <span>?</span> Hai người hẹn gặp nhau lúc mấy giờ?
        </p>
        <div className="opts">
          {OPTS.map(([k, v]) => (
            <button
              key={k}
              type="button"
              aria-pressed={pick === k}
              className={pick === k ? (k === "D" ? "ok" : "bad") : undefined}
              onClick={() => setPick(k)}
            >
              {k}. {v} {pick === k && k === "D" && "✓"}
            </button>
          ))}
        </div>
        <p className={`exp ${right ? "ok" : "bad"}`}>
          <b>Giải thích:</b>{" "}
          {right
            ? "Chính xác! “八点 (bā diǎn)” nghĩa là 08:00 — hai người hẹn gặp lúc 08:00."
            : "Chưa đúng. Nghe lại “八点 (bā diǎn)” — tám giờ nhé."}
        </p>
      </div>
      <div className="score">
        <p className="lb">
          Phiếu điểm tự động · <span>ĐẠT</span>
        </p>
        <p className="big">
          254<small> / 300</small>
        </p>
        {(
          [
            ["Nghe hiểu", 92],
            ["Đọc hiểu", 84],
            ["Viết", 78],
          ] as const
        ).map(([n, v]) => (
          <div className="sk" key={n}>
            <span>
              {n}
              <b>{v}/100</b>
            </span>
            <i>
              <em style={{ width: `${v}%` }} />
            </i>
          </div>
        ))}
        <ul>
          <li>Chấm điểm ngay khi nộp bài</li>
          <li>Xem lại đáp án &amp; giải thích từng câu</li>
          <li>Lưu lịch sử thi trên trình duyệt</li>
        </ul>
        <a className="btn gold" href="#kho-de">
          Vào phòng thi ngay →
        </a>
      </div>
    </div>
  );
}

export function Faq({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="tt-faq">
      {items.map(([q, a], i) => {
        const on = open === i;
        return (
          <div key={q} className={on ? "it on" : "it"}>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? -1 : i)}>
              <span className="qm">问</span>
              <span className="qt">{q}</span>
              <span className="cv" aria-hidden>
                ▾
              </span>
            </button>
            {on && <p>{a}</p>}
          </div>
        );
      })}
    </div>
  );
}
