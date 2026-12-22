import { PageShell } from "../../PageShell";
import { REGISTER_HREF, href } from "../../data";
import type { Exam } from "../de-thi/exams";
import { buildCatalog } from "./catalog";
import { FAQS, OFFICIAL, PAGE, PERKS } from "./data";
import { ExamBrowser } from "./ExamBrowser";
import { DemoRoom, Faq } from "./Extras";
import "./thi-thu.css";

function Head({ zh, title, intro }: { zh: string; title: string; intro?: string }) {
  return (
    <div className="head">
      <div className="zh">{zh}</div>
      <h2>{title}</h2>
      {intro && <p>{intro}</p>}
    </div>
  );
}

export function ThiThuPage({ extra = {} }: { extra?: Record<string, Exam[]> }) {
  const catalog = buildCatalog(extra);
  const total = catalog.reduce((n, s) => n + s.levels.reduce((m, l) => m + l.exams.length, 0), 0);
  const levels = catalog.reduce((n, s) => n + s.levels.length, 0);
  return (
    <PageShell active="thi-thu">
      <div className="pg-thi-thu">
        <section className="tt-hero">
          <div className="wrap">
            <div className="tx">
              <nav className="crumb" aria-label="Breadcrumb">
                <a href={href("index.html")}>Trang chủ</a> › <span>Thi thử HSK</span>
              </nav>
              <div className="zh">{PAGE.zh}</div>
              <h1>{PAGE.title}</h1>
              <p>{PAGE.intro}</p>
              <div className="cta">
                <a className="btn gold" href="#kho-de">
                  Chọn đề ngay →
                </a>
                <a className="btn ghost" href="#hsk30">
                  Thử đề HSK 3.0
                </a>
              </div>
            </div>
            <div className="tt-stats" aria-label="Số liệu kho đề">
              <div>
                <b>{total}</b>
                <small>đề luyện</small>
              </div>
              <div>
                <b>{levels}</b>
                <small>cấp độ</small>
              </div>
              <div>
                <b>4</b>
                <small>hệ thi</small>
              </div>
              <div>
                <b>0đ</b>
                <small>miễn phí</small>
              </div>
            </div>
          </div>
        </section>

        <ExamBrowser catalog={catalog} />

        <section className="block red">
          <div className="wrap">
            <Head zh="机考体验" title="Phòng thi máy & phiếu điểm" intro="Thử một câu nghe mẫu để quen giao diện trước khi vào thi." />
            <DemoRoom />
          </div>
        </section>

        <section className="block light">
          <div className="wrap">
            <Head zh="学员权益" title="Quyền lợi khi thi thử" />
            <div className="tt-perks">
              {PERKS.map((p) => (
                <div className={p.hl ? "pk hl" : "pk"} key={p.title}>
                  <span className="ic">{p.icon}</span>
                  <b>{p.title}</b>
                  <p>{p.body}</p>
                  <a className={p.hl ? "btn gold sm" : "btn pri sm"} href={href(p.href)}>
                    {p.cta}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="block light tt-offsec" id="chinh-thuc">
          <div className="wrap">
            <Head zh={OFFICIAL.zh} title={OFFICIAL.title} intro={OFFICIAL.intro} />
            <div className="tt-off">
              {OFFICIAL.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                  <b>{l.label} ↗</b>
                  <small>{l.note}</small>
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="block light tt-faqsec">
          <div className="wrap">
            <Head zh="常见问题" title="Câu hỏi thường gặp" />
            <Faq items={FAQS} />
            <p className="tt-more">
              Muốn ôn thi có lộ trình và giáo viên kèm?{" "}
              <a className="btn pri sm" href={href(REGISTER_HREF)}>
                Đăng ký khóa luyện thi HSK
              </a>
            </p>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
