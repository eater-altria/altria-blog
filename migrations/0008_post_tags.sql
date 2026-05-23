-- Topic tags for posts, sourced from each post's frontmatter `tags` at publish time
-- (see src/app/api/admin/posts/[id]/publish/route.ts). post_id cascades from posts, so
-- deleting a post clears its tags automatically. Public tag pages join post_published, so
-- tags only surface for currently-published posts.
-- D1 manages the per-migration txn itself; do not open one here (keep that keyword out of the file).

CREATE TABLE post_tags (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (post_id, tag)
);

CREATE INDEX idx_post_tags_tag ON post_tags(tag);
