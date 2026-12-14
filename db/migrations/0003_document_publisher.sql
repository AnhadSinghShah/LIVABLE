-- Aggregators (GDELT) point at articles from many publishers. Keep the original
-- publisher so credit goes to them, not to the aggregator.
ALTER TABLE documents ADD COLUMN publisher text;

-- When an aggregator first saw the item. This is not the publication date and is
-- never shown as one.
ALTER TABLE documents ADD COLUMN source_seen_at timestamptz;
