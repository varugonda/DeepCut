-- Add cast_members and runtime to movies if missing (e.g. table created from older schema)
ALTER TABLE movies ADD COLUMN IF NOT EXISTS cast_members jsonb DEFAULT '[]';
ALTER TABLE movies ADD COLUMN IF NOT EXISTS runtime integer;
