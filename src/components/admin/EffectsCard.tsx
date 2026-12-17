"use client";

import { useState, useTransition } from "react";
import { setSnowAction } from "@/app/quan-tri/actions";

/** Bật/tắt hiệu ứng trang trí theo mùa — có hiệu lực ngay (không cần build lại web). */
export function EffectsCard({ snow }: { snow: boolean }) {
  const [on, setOn] = useState(snow);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h2>❄ Trang trí mùa đông</h2>
      <label className="check" style={{ fontSize: 15.5 }}>
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            start(async () => {
              const r = await setSnowAction(next);
              if (r.ok) setMsg({ ok: true, text: r.message ?? "Đã lưu." });
              else {
                setOn(!next);
                setMsg({ ok: false, text: r.error ?? "Chưa lưu được." });
              }
            });
          }}
        />
        <span>
          Tuyết rơi trên web
          <small>Tuyết rơi nhẹ khắp trang, phủ trắng mái ngói, đọng dày trên mép các khung, nút và chân trang. Lưu ngay, web cập nhật sau khoảng 1 phút.</small>
        </span>
      </label>
      {msg && <div className={`flash ${msg.ok ? "ok" : "err"}`} style={{ marginTop: 10, marginBottom: 0 }}>{msg.text}</div>}
    </div>
  );
}
