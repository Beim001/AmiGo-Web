-- 云端存档历史快照：每个账号最多保留最近 5 份旧版本，用于误覆盖或冲突后的手动回退

CREATE TABLE IF NOT EXISTS save_history (
  user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version  INTEGER NOT NULL,
  data     TEXT NOT NULL,
  saved_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, version)
);

CREATE INDEX IF NOT EXISTS idx_save_history_user
  ON save_history(user_id, version DESC);
