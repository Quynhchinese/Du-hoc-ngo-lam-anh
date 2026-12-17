"""
Dựng đề mẫu chính thức HSK 3.0 (样卷, do 中外语言交流合作中心 biên soạn) thành đề thi thử tương tác.

Mỗi câu được cắt thành ảnh đúng như đề gốc (giữ pinyin, hình, bố cục) — không chép lại hay sửa nội dung.
Đáp án lấy từ file đáp án chính thức đi kèm.

Chạy:  uv run --with pymupdf --with pillow python scripts/build-hsk30-samples.py <thư mục chứa PDF>
Ra:    public/sites/ngoc-lam-anh/de-thi/hsk30-mau-c1|c2/*.webp
       src/components/sites/ngoc-lam-anh/pages/de-thi/official-samples.ts
(File nghe nghe.mp3 nén sẵn bằng ffmpeg: -ac 1 -ar 22050 -b:a 48k)
"""

import io
import json
import re
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public/sites/ngoc-lam-anh/de-thi"
OUT_TS = ROOT / "src/components/sites/ngoc-lam-anh/pages/de-thi/official-samples.ts"
DPI = 150
X0, X1 = 60, 548  # lề trái/phải vùng nội dung (điểm PDF)

ABC = "ABCDEF"


def anchors(page):
    """Vị trí số câu (vd "12．") trên trang: {số: y}"""
    out = {}
    for w in page.get_text("words"):
        x0, y0, _, _, t = w[:5]
        m = re.match(r"^(\d{1,2})[．.]", t)
        if m and x0 < 120:
            out[int(m.group(1))] = y0
    return out


def heading_y(page):
    for w in page.get_text("words"):
        if re.match(r"第\d+～\d+", w[4]):
            return w[3]
    return None


def footer_y(page):
    for w in page.get_text("words"):
        if w[4].startswith("HSK（") and w[1] > 700:
            return w[1]
    return page.rect.height - 50


def trim(img):
    bg = Image.new(img.mode, img.size, (255, 255, 255))
    box = ImageChops.difference(img, bg).convert("L").point(lambda p: 255 if p > 18 else 0).getbbox()
    if not box:
        return img
    l, t, r, b = box
    pad = 10
    return img.crop((max(0, l - pad), max(0, t - pad), min(img.width, r + pad), min(img.height, b + pad)))


def crop(page, rect, path):
    pix = page.get_pixmap(dpi=DPI, clip=pymupdf.Rect(*rect))
    img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    img = trim(img)
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "WEBP", quality=80, method=6)
    return img.size


def parse_answers(pdf):
    t = "".join(p.get_text() for p in pymupdf.open(pdf))
    return {int(n): a for n, a in re.findall(r"(\d{1,2})[．.]\s*([A-F]|[一-鿿])", t)}


def build(level, pdf, ans_pdf, groups, answer_fix=None):
    doc = pymupdf.open(pdf)
    answers = parse_answers(ans_pdf)
    if answer_fix:
        answers.update(answer_fix)
    folder = PUB / f"hsk30-mau-c{level}"
    url = f"/sites/ngoc-lam-anh/de-thi/hsk30-mau-c{level}"
    sections = {}
    for g in groups:
        nums = list(range(g["from"], g["to"] + 1))
        # trang chứa từng câu
        where = {}
        for pi in g["pages"]:
            for n, y in anchors(doc[pi - 1]).items():
                if n in nums:
                    where[n] = (pi, y)
        missing = [n for n in nums if n not in where]
        if missing:
            raise SystemExit(f"Cấp {level}: không tìm thấy câu {missing}")
        group = {"instructions": g["ins"], "questions": []}
        # ảnh chung của nhóm: mặc định cắt từ tiêu đề "第x～y题" tới trước câu đầu (gồm tranh A–F, từ cho sẵn, câu ví dụ)
        shared = g.get("shared", "auto")
        if shared:
            pi = g["pages"][0]
            page = doc[pi - 1]
            if shared == "auto":
                top = (heading_y(page) or 60) + 4
                first_y = where[nums[0]][1]
                if g["mode"] == "center":
                    second = where[nums[1]][1]
                    bottom = first_y - (second - first_y) / 2
                else:
                    bottom = first_y - 16
                shared = (X0, top, X1, bottom)
            name = f"g{g['from']:02d}.webp"
            crop(page, shared, folder / name)
            group["image"] = f"{url}/{name}"
        if g.get("audio"):
            group["audioUrl"] = f"{url}/nghe.mp3"
            group["fullAudio"] = True
        for i, n in enumerate(nums):
            pi, y = where[n]
            page = doc[pi - 1]
            same = [where[m][1] for m in nums if where[m][0] == pi]
            prev_y = max([v for v in same if v < y], default=None)
            next_y = min([v for v in same if v > y], default=None)
            qx0, qx1 = g.get("qx", (X0, X1))
            if g["mode"] == "center":
                half = ((next_y - y) if next_y else (y - prev_y)) / 2
                top, bottom = y - half + 1, y + half + 1
            else:
                top = y - 16
                bottom = (next_y - 16) if next_y else min(footer_y(page) - 6, y + g.get("maxh", 200))
            q = {"type": "choice", "options": [""] * g["opts"]}
            if not g.get("blank"):
                name = f"q{n:02d}.webp"
                crop(page, (qx0, top, qx1, bottom), folder / name)
                q["image"] = f"{url}/{name}"
            else:
                q["prompt"] = g["blank"]
            a = answers.get(n)
            if g.get("write"):
                q = {"type": "write", "image": q["image"], "accept": [a], "sample": a, "explain": f"Đáp án chính thức: {a}"}
            else:
                if a not in ABC[: g["opts"]]:
                    raise SystemExit(f"Cấp {level} câu {n}: đáp án '{a}' không hợp lệ")
                q["answer"] = ABC.index(a)
                q["explain"] = "Theo đáp án chính thức của đề mẫu."
            group["questions"].append(q)
        sections.setdefault(g["sec"], []).append(group)
    return sections


SEC = {
    "listening": ("一、听力", "Phần nghe", "Bấm ▶ trên thanh phát để nghe toàn bộ bài nghe như khi thi thật, vừa nghe vừa chọn đáp án."),
    "reading": ("二、阅读", "Phần đọc", "Đọc đề và chọn đáp án đúng."),
    "writing": ("三、书写", "Phần viết", "Làm theo yêu cầu của từng phần."),
}

C1 = [
    dict(sec="listening", **{"from": 1, "to": 5}, pages=[3, 4], mode="center", opts=3, audio=True,
         ins="Phần 1 · Nghe, chọn hình đúng (A, B hoặc C)."),
    dict(sec="listening", **{"from": 6, "to": 10}, pages=[5], mode="top", opts=3, shared=None,
         ins="Phần 2 · Nghe câu nói, chọn câu đáp lại phù hợp."),
    dict(sec="listening", **{"from": 11, "to": 15}, pages=[6], mode="top", opts=6, blank="Chọn hình phù hợp với đoạn hội thoại vừa nghe.",
         ins="Phần 3 · Nghe hội thoại, chọn hình phù hợp (A – F)."),
    dict(sec="listening", **{"from": 16, "to": 20}, pages=[7], mode="top", opts=3, shared=None,
         ins="Phần 4 · Nghe đoạn nói và câu hỏi, chọn đáp án đúng."),
    dict(sec="reading", **{"from": 21, "to": 25}, pages=[10], mode="top", opts=6,
         ins="Phần 1 · Đọc câu, chọn hình phù hợp (A – F)."),
    dict(sec="reading", **{"from": 26, "to": 30}, pages=[11], mode="top", opts=6, qx=(X0, 345), shared=(370, 150, 548, 520),
         ins="Phần 2 · Chọn câu trả lời phù hợp (A – F) cho mỗi câu hỏi."),
    dict(sec="reading", **{"from": 31, "to": 35}, pages=[12], mode="top", opts=6,
         ins="Phần 3 · Chọn từ thích hợp (A – F) điền vào chỗ trống."),
    dict(sec="reading", **{"from": 36, "to": 40}, pages=[13], mode="top", opts=3, shared=None,
         ins="Phần 4 · Đọc câu, trả lời câu hỏi có dấu ★."),
]

C2 = [
    dict(sec="listening", **{"from": 1, "to": 5}, pages=[3, 4], mode="center", opts=3, audio=True,
         ins="Phần 1 · Nghe, chọn hình đúng (A, B hoặc C)."),
    dict(sec="listening", **{"from": 6, "to": 10}, pages=[5], mode="top", opts=6, blank="Chọn hình phù hợp với đoạn hội thoại vừa nghe.",
         ins="Phần 2 · Nghe hội thoại, chọn hình phù hợp (A – F)."),
    dict(sec="listening", **{"from": 11, "to": 15}, pages=[6], mode="top", opts=5, blank="Chọn hình phù hợp với đoạn hội thoại vừa nghe.",
         ins="Phần 2 (tiếp) · Nghe hội thoại, chọn hình phù hợp (A – E)."),
    dict(sec="listening", **{"from": 16, "to": 25}, pages=[7], mode="top", opts=3, shared=None,
         ins="Phần 3 · Nghe hội thoại và câu hỏi, chọn đáp án đúng."),
    dict(sec="reading", **{"from": 26, "to": 30}, pages=[10], mode="top", opts=6,
         ins="Phần 1 · Đọc câu, chọn hình phù hợp (A – F)."),
    dict(sec="reading", **{"from": 31, "to": 35}, pages=[11], mode="top", opts=6,
         ins="Phần 2 · Chọn từ thích hợp (A – F) điền vào chỗ trống."),
    dict(sec="reading", **{"from": 36, "to": 40}, pages=[12], mode="top", opts=6,
         ins="Phần 3 · Chọn câu (A – F) nối tiếp / đáp lại phù hợp."),
    dict(sec="reading", **{"from": 41, "to": 45}, pages=[13], mode="top", opts=5,
         ins="Phần 3 (tiếp) · Chọn câu trả lời phù hợp (A – E)."),
    dict(sec="reading", **{"from": 46, "to": 50}, pages=[14, 15], mode="top", opts=3, shared=None,
         ins="Phần 4 · Đọc đoạn văn, trả lời câu hỏi có dấu ★."),
    dict(sec="writing", **{"from": 51, "to": 55}, pages=[18], mode="center", opts=6,
         shared=(X0, 158, X1, 300),
         ins="Phần 1 · Chọn bộ phận (A – F) ghép với phần cho sẵn thành chữ Hán đúng."),
    dict(sec="writing", **{"from": 56, "to": 60}, pages=[19], mode="top", opts=0, write=True, shared=None,
         ins="Phần 2 · Gõ một chữ Hán thích hợp vào chỗ trống."),
]


def exam(level, sections, minutes, ids):
    return {
        "id": "mau-2026",
        "title": "Đề mẫu chính thức HSK 3.0 (样卷)",
        "minutes": minutes,
        "source": "Đề mẫu chính thức do 中外语言交流合作中心 (CLEC) biên soạn – nguồn: chinesetest.cn",
        "sections": [
            {"kind": k, "zh": SEC[k][0], "title": SEC[k][1], "instructions": SEC[k][2], "groups": sections[k]}
            for k in ("listening", "reading", "writing")
            if k in sections
        ],
    }


def main():
    src = Path(sys.argv[1])
    c1 = build(1, src / "HSK30-C1-01_exam.pdf", src / "HSK30-C1-01_answer.pdf", C1)
    # File đáp án cấp 2 đánh số nhầm phần viết (54–58, 59–63) — map lại đúng câu 51–60.
    fix2 = {51: "B", 52: "D", 53: "C", 54: "A", 55: "F", 56: "的", 57: "可", 58: "好", 59: "学", 60: "洗"}
    c2 = build(2, src / "HSK30-C2-01_exam.pdf", src / "HSK30-C2-01_answer.pdf", C2, fix2)
    data = {"hsk30-1": [exam(1, c1, 40, None)], "hsk30-2": [exam(2, c2, 60, None)]}
    OUT_TS.write_text(
        "// TỰ SINH bởi scripts/build-hsk30-samples.py — đừng sửa tay.\n"
        "// Đề mẫu chính thức HSK 3.0 (样卷) của 中外语言交流合作中心: mỗi câu là ảnh cắt từ đề gốc, đáp án theo file đáp án chính thức.\n\n"
        'import type { Exam } from "./exams";\n\n'
        f"export const OFFICIAL_SAMPLES: Record<string, Exam[]> = {json.dumps(data, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )
    print("ok", OUT_TS)


if __name__ == "__main__":
    main()
