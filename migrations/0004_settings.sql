-- Cài đặt bật/tắt tức thì từ dashboard (không cần build lại web), vd hiệu ứng tuyết mùa đông.
CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
