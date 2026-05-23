-- Full-text search over published posts (D1 FTS5, trigram tokenizer for CJK substring search).
-- D1 manages the per-migration txn itself; do not open one here (and keep that keyword out of
-- this file entirely — wrangler scans the raw text for it). Trigger bodies necessarily use
-- BEGIN/END; that is FTS sync, not a transaction.
-- Search reads post_published only, preserving the draft/publish invariant: drafts never surface.
-- `title` is denormalized in from the posts table; there is no title-edit path today, so title
-- changes (none currently possible) would not reindex — acceptable known limitation.

CREATE VIRTUAL TABLE posts_fts USING fts5(
  post_id UNINDEXED,
  title,
  body,
  tokenize = 'trigram'
);

-- Backfill posts already published before this migration.
INSERT INTO posts_fts (post_id, title, body)
SELECT p.id, p.title, pp.markdown
FROM post_published pp
JOIN posts p ON p.id = pp.post_id;

-- Publish: add the new snapshot to the index.
CREATE TRIGGER posts_fts_after_insert AFTER INSERT ON post_published
BEGIN
  INSERT INTO posts_fts (post_id, title, body)
  VALUES (NEW.post_id, (SELECT title FROM posts WHERE id = NEW.post_id), NEW.markdown);
END;

-- Republish: replace the indexed body with the new snapshot.
CREATE TRIGGER posts_fts_after_update AFTER UPDATE ON post_published
BEGIN
  DELETE FROM posts_fts WHERE post_id = NEW.post_id;
  INSERT INTO posts_fts (post_id, title, body)
  VALUES (NEW.post_id, (SELECT title FROM posts WHERE id = NEW.post_id), NEW.markdown);
END;

-- Unpublish / post deletion (cascade): drop the row from the index.
CREATE TRIGGER posts_fts_after_delete AFTER DELETE ON post_published
BEGIN
  DELETE FROM posts_fts WHERE post_id = OLD.post_id;
END;
