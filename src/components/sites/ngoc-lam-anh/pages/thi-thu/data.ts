// Nội dung trang Thi thử HSK. Số đề lấy tự động từ dữ liệu đề thi (pages/de-thi/exams.ts).

export type LevelCard = {
  /** Mã cấp trong pages/de-thi/exams.ts — có mã thì hiện nút vào thi */
  levelId?: string;
  band: string;
  name: string;
  /** Ghi chú dưới tên cấp, vd "chuẩn 2.0" */
  note: string;
  cta?: string;
};

export const PAGE = {
  zh: "模拟考试",
  title: "Thi thử HSK online",
  intro: "Làm bài như thi thật, chấm điểm tự động, xem đáp án và giải thích từng câu.",
};

/** (Không còn dùng trên trang mới; giữ để link cũ không vỡ) */
export const JUMPS = [
  { label: "HSK 2.0", href: "#hsk20" },
  { label: "HSKK (thi nói)", href: "#hskk" },
  { label: "HSK 3.0", href: "#hsk30" },
  { label: "Thi nói HSK 3.0", href: "#hskk30" },
];

export const HSK20 = {
  zh: "汉语水平考试",
  title: "Đề thi HSK 2.0 · 6 cấp",
  intro: "Hình thức thi HSK đang phổ biến: HSK1 – HSK6, kèm HSKK (thi nói) sơ – trung – cao cấp.",
  cards: [
    { levelId: "hsk20-1", band: "Sơ cấp", name: "HSK 1", note: "chuẩn 2.0" },
    { levelId: "hsk20-2", band: "Sơ cấp", name: "HSK 2", note: "chuẩn 2.0" },
    { levelId: "hsk20-3", band: "Trung cấp", name: "HSK 3", note: "chuẩn 2.0" },
    { levelId: "hsk20-4", band: "Trung cấp", name: "HSK 4", note: "chuẩn 2.0" },
    { levelId: "hsk20-5", band: "Cao cấp", name: "HSK 5", note: "chuẩn 2.0" },
    { band: "Cao cấp", name: "HSK 6", note: "Đề chuẩn 2.0" },
  ] satisfies LevelCard[],
};

export const HSKK = {
  zh: "汉语水平口语考试",
  title: "Đề thi nói HSKK · 3 cấp",
  intro:
    "Thi nói trên máy như thi thật: nghe – nhắc lại, nghe – trả lời, trả lời câu hỏi. Micro ghi âm để bạn nghe lại bài nói và đối chiếu bài nói mẫu.",
  cards: [
    { levelId: "hskk-1", band: "Sơ cấp", name: "HSKK sơ cấp", note: "có ghi âm" },
    { levelId: "hskk-2", band: "Trung cấp", name: "HSKK trung cấp", note: "có ghi âm" },
    { band: "Cao cấp", name: "HSKK cao cấp", note: "Đề chuẩn 2.0" },
  ] satisfies LevelCard[],
};

export const HSK30 = {
  zh: "新汉语水平考试",
  title: "Đề thi HSK 3.0 · 9 cấp",
  intro: "Chuẩn trình độ tiếng Trung quốc tế mới: 3 giai đoạn sơ – trung – cao, gồm 9 cấp. Đề do giáo viên trung tâm soạn theo đúng cấu trúc đề thi thật.",
  columns: [
    {
      zh: "初等",
      title: "Sơ cấp",
      cards: [
        { levelId: "hsk30-1", band: "Sơ cấp", name: "Cấp 1", note: "500 từ · chuẩn 3.0" },
        { levelId: "hsk30-2", band: "Sơ cấp", name: "Cấp 2", note: "1.272 từ · chuẩn 3.0" },
        { levelId: "hsk30-3", band: "Sơ cấp", name: "Cấp 3", note: "2.245 từ · chuẩn 3.0" },
      ],
    },
    {
      zh: "中等",
      title: "Trung cấp",
      cards: [
        { levelId: "hsk30-4", band: "Trung cấp", name: "Cấp 4", note: "3.245 từ · chuẩn 3.0" },
        { levelId: "hsk30-5", band: "Trung cấp", name: "Cấp 5", note: "4.316 từ · chuẩn 3.0" },
        { levelId: "hsk30-6", band: "Trung cấp", name: "Cấp 6", note: "5.456 từ · chuẩn 3.0" },
      ],
    },
    {
      zh: "高等",
      title: "Cao cấp",
      cards: [{ levelId: "hsk30-7", band: "Cao cấp", name: "Cấp 7 – 9", note: "11.092 từ · chuẩn 3.0" }],
    },
  ] satisfies { zh: string; title: string; cards: LevelCard[] }[],
};

export const HSKK30 = {
  zh: "HSK 口语考试 · 3.0",
  title: "Thi nói HSK 3.0 · cấp 3 – 6",
  intro:
    "Theo cấu trúc thi nói HSK 3.0: nghe nhắc lại / nghe kể lại – nhìn tranh nói – trả lời câu hỏi. Micro ghi âm và có bài nói mẫu để đối chiếu.",
  cards: [
    { levelId: "hskk30-3", band: "Sơ cấp", name: "Nói cấp 3", note: "HSK三级口语", cta: "Vào thi nói" },
    { levelId: "hskk30-4", band: "Trung cấp", name: "Nói cấp 4", note: "HSK四级口语", cta: "Vào thi nói" },
    { levelId: "hskk30-5", band: "Trung cấp", name: "Nói cấp 5", note: "HSK五级口语", cta: "Vào thi nói" },
    { levelId: "hskk30-6", band: "Trung cấp", name: "Nói cấp 6", note: "HSK六级口语", cta: "Vào thi nói" },
  ] satisfies LevelCard[],
};

/** Tài liệu chính thức của Trung tâm Khảo thí Hán ngữ quốc tế (CTI) — chỉ dẫn link, không sao chép đề lên web. */
export const OFFICIAL = {
  zh: "官方资源",
  title: "Đề mẫu & phòng thi thử chính thức HSK 3.0",
  intro: "Bạn có thể làm thêm đề mẫu do CTI công bố trên trang chính thức (trang tiếng Trung / tiếng Anh).",
  links: [
    { label: "Phòng thi thử HSK 3.0 trên máy (cấp 1 – 9)", note: "hsk3demo-intl.chinesetest.cn", href: "https://hsk3demo-intl.chinesetest.cn/" },
    { label: "Đề mẫu HSK 3.0 · đề thi + file nghe", note: "chinesetest.cn · mục HSK", href: "https://www.chinesetest.cn/HSK/1?type=1" },
    { label: "Đại cương thi HSK 3.0 (bản 11/2025)", note: "PDF · từ vựng, chữ Hán, ngữ pháp", href: "https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf" },
  ],
};

/** Ba khối quyền lợi dưới phòng thi mẫu */
export const PERKS = [
  {
    icon: "考",
    title: "Thi miễn phí, không cần tài khoản",
    body: "Vào thi ngay, làm bài có giờ, nộp bài là có điểm và giải thích từng câu. Kết quả lưu trên trình duyệt này.",
    cta: "Chọn đề thi",
    href: "#kho-de",
  },
  {
    icon: "录",
    title: "Đăng nhập tài khoản học viên",
    body: "Đã là học viên của trung tâm? Đăng nhập bằng tài khoản được cấp để dùng các mục dành riêng cho học viên.",
    cta: "Đăng nhập",
    href: "dang-nhap.html?next=thi-thu",
  },
  {
    icon: "师",
    title: "Khóa luyện thi HSK 1 – 9",
    body: "Ôn theo lộ trình với giáo viên Trung tâm Du học Ngọc Lâm Anh, chữa đề và luyện nói HSKK trực tiếp.",
    cta: "Đăng ký học",
    href: "dang-ky.html",
    hl: true,
  },
];

export const FAQS: [string, string][] = [
  [
    "Thi thử trên web có mất phí không?",
    "Không. Tất cả đề trên trang đều miễn phí, không cần đăng nhập. Bấm “Vào thi” là làm bài ngay, nộp bài là có điểm và đáp án.",
  ],
  [
    "HSK 2.0 khác HSK 3.0 thế nào?",
    "HSK 2.0 gồm 6 cấp (150 – 5.000 từ). HSK 3.0 là chuẩn mới 9 cấp chia 3 giai đoạn sơ – trung – cao, tăng phần viết, dịch và khẩu ngữ theo đại cương mới của CTI.",
  ],
  [
    "Điểm bao nhiêu thì đạt HSK?",
    "HSK 1–2 thang 200 điểm, đạt từ 120. HSK 3–6 thang 300 điểm, đạt từ 180. Phòng thi quy đổi điểm từng phần ngay khi bạn nộp bài.",
  ],
  [
    "Phần nghe không phát ra tiếng?",
    "Nhiều câu nghe dùng giọng đọc tiếng Trung của trình duyệt. Nếu máy chưa có giọng này, hãy mở bằng Edge hoặc Chrome, hoặc cài giọng Chinese trong Windows: Settings → Time & language → Speech → Add voices.",
  ],
  [
    "Thi nói HSKK trên web chấm thế nào?",
    "Bạn nghe đề rồi ghi âm câu trả lời bằng micro, sau đó nghe lại bài nói của mình và đối chiếu với bài nói mẫu. Muốn được chấm chi tiết, hãy nhắn giáo viên trung tâm.",
  ],
  [
    "Kết quả thi được lưu ở đâu?",
    "Kết quả lưu trên trình duyệt bạn đang dùng (thẻ đề hiện số lần thi và điểm cao nhất). Đổi máy hoặc xóa dữ liệu trình duyệt thì lịch sử sẽ mất.",
  ],
];
