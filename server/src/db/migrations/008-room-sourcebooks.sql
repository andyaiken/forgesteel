-- The sourcebooks the GM has turned off for players (sourcebook-rules.ts): a JSON array of { id, name }. The name
-- is kept so the server can name a built-in sourcebook, which it doesn't have, when it refuses a save.
ALTER TABLE rooms ADD COLUMN disabled_sourcebooks TEXT NOT NULL DEFAULT '[]';
