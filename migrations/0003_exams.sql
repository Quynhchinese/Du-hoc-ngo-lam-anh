-- Đề thi thử do giáo viên soạn trong dashboard (mục Đề thi). Nội dung đề lưu dạng JSON (xem pages/de-thi/exams.ts).
CREATE TABLE exams (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  level_id    TEXT    NOT NULL,
  title       TEXT    NOT NULL,
  data        TEXT    NOT NULL,
  -- draft: nháp (chỉ thấy trong dashboard) · published: hiện trên trang Thi thử
  status      TEXT    NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  sort        INTEGER NOT NULL DEFAULT 0,
  author_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_exams_level ON exams(level_id, status, sort, id);
