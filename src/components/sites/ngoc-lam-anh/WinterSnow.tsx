"use client";

import { useEffect, useRef, useState } from "react";

const CACHE = "nla_fx_snow";

type Flake = { x: number; y: number; r: number; vy: number; vx: number; phase: number; a: number };

/**
 * Tuyết rơi mùa đông (bật/tắt trong trang quản trị › Nội dung trang).
 * Vẽ bằng canvas, không chặn bấm chuột; tắt khi người dùng chọn giảm chuyển động; dừng khi ẩn tab.
 */
export function WinterSnow() {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    // Hiện ngay theo lần xem trước (đỡ chờ mạng), rồi cập nhật theo cài đặt mới nhất
    let cached = false;
    try {
      cached = window.localStorage.getItem(CACHE) === "1";
    } catch {
      /* chặn lưu trữ */
    }
    if (cached) void Promise.resolve().then(() => alive && setOn(true));
    fetch("/api/hieu-ung")
      .then((r) => (r.ok ? (r.json() as Promise<{ snow?: boolean }>) : null))
      .then((v: { snow?: boolean } | null) => {
        if (!alive || !v) return;
        setOn(v.snow === true);
        try {
          window.localStorage.setItem(CACHE, v.snow ? "1" : "0");
        } catch {
          /* bỏ qua */
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (on) root.dataset.winter = "1";
    else delete root.dataset.winter;
    if (!on) return;
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const make = (top: boolean): Flake => {
      const r = 1 + Math.random() * 2.6;
      return { x: Math.random() * w, y: top ? -10 : Math.random() * h, r, vy: 18 + r * 14 + Math.random() * 12, vx: -6 + Math.random() * 12, phase: Math.random() * 6.28, a: 0.55 + Math.random() * 0.4 };
    };
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(110, (w * h) / 14000));
      flakes = Array.from({ length: n }, (_, i) => flakes[i] ?? make(false));
    };
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.phase += dt * 1.4;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * 14) * dt;
        if (f.y > h + 8) Object.assign(f, make(true));
        if (f.x < -8) f.x = w + 8;
        else if (f.x > w + 8) f.x = -8;
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", vis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [on]);

  if (!on) return null;
  return <canvas ref={ref} className="nla-snow" aria-hidden="true" />;
}
