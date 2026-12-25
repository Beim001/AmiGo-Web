-- 社交动态墙：公开异步动态与举报审核

CREATE TABLE IF NOT EXISTS social_posts (
  id             TEXT PRIMARY KEY,
  author_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name    TEXT NOT NULL,
  text           TEXT NOT NULL,
  game_year      INTEGER,
  game_month     INTEGER,
  event_category TEXT,
  event_summary  TEXT,
  visibility     TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public')),
  hidden         INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_posts_feed
  ON social_posts(hidden, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_author
  ON social_posts(author_id, created_at DESC);

-- 动态举报：同一举报人对同一条动态只保留一条记录，管理员处理后 resolved = 1
CREATE TABLE IF NOT EXISTS social_post_reports (
  post_id     TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  resolved    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_social_post_reports_open
  ON social_post_reports(resolved, created_at DESC);
