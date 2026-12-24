-- 社交动态墙扩展：好友可见性、表态回应、异步评论回复与好友关系

-- 放宽 social_posts.visibility 约束以支持 public 与 friends（先暂存引用它的举报表以安全重建）
CREATE TABLE social_post_reports_backup AS
SELECT post_id, reporter_id, reason, created_at, resolved FROM social_post_reports;

DROP TABLE social_post_reports;

CREATE TABLE social_posts_new (
  id             TEXT PRIMARY KEY,
  author_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name    TEXT NOT NULL,
  text           TEXT NOT NULL,
  game_year      INTEGER,
  game_month     INTEGER,
  event_category TEXT,
  event_summary  TEXT,
  visibility     TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'friends')),
  hidden         INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL
);

INSERT INTO social_posts_new (
  id, author_id, author_name, text, game_year, game_month, event_category, event_summary, visibility, hidden, created_at
)
SELECT
  id, author_id, author_name, text, game_year, game_month, event_category, event_summary, visibility, hidden, created_at
FROM social_posts;

DROP TABLE social_posts;
ALTER TABLE social_posts_new RENAME TO social_posts;

CREATE INDEX IF NOT EXISTS idx_social_posts_feed
  ON social_posts(hidden, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_author
  ON social_posts(author_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_category
  ON social_posts(event_category, hidden, created_at DESC);

CREATE TABLE social_post_reports (
  post_id     TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  resolved    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, reporter_id)
);

INSERT INTO social_post_reports (post_id, reporter_id, reason, created_at, resolved)
SELECT post_id, reporter_id, reason, created_at, resolved FROM social_post_reports_backup;

DROP TABLE social_post_reports_backup;

CREATE INDEX IF NOT EXISTS idx_social_post_reports_open
  ON social_post_reports(resolved, created_at DESC);

-- 动态表态回应：每位玩家对每条动态的每种回应可切换开启或取消
CREATE TABLE IF NOT EXISTS social_post_reactions (
  post_id    TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reaction   TEXT NOT NULL CHECK (reaction IN ('like', 'clap', 'wow')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, user_id, reaction)
);

CREATE INDEX IF NOT EXISTS idx_social_post_reactions_post
  ON social_post_reactions(post_id);

-- 动态异步回复：按时间正序分页展示
CREATE TABLE IF NOT EXISTS social_post_replies (
  id          TEXT PRIMARY KEY,
  post_id     TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  author_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  text        TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_post_replies_post
  ON social_post_replies(post_id, created_at ASC, id ASC);

-- 好友关系：按字典序存为 (user_low, user_high)，保证任意两名玩家间最多存在一条关系记录
CREATE TABLE IF NOT EXISTS social_friendships (
  user_low     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (user_low, user_high),
  CHECK (user_low < user_high)
);

CREATE INDEX IF NOT EXISTS idx_social_friendships_low
  ON social_friendships(user_low, status);
CREATE INDEX IF NOT EXISTS idx_social_friendships_high
  ON social_friendships(user_high, status);
