-- Private watchlist: one per user, no global cap
CREATE TABLE IF NOT EXISTS private_watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  movie_id uuid NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  position integer NOT NULL,
  added_at timestamptz DEFAULT now(),
  UNIQUE(user_id, movie_id)
);

CREATE INDEX IF NOT EXISTS private_watchlist_user_position ON private_watchlist (user_id, position);

ALTER TABLE private_watchlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "private_watchlist_select_own" ON private_watchlist
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "private_watchlist_insert_own" ON private_watchlist
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "private_watchlist_update_own" ON private_watchlist
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "private_watchlist_delete_own" ON private_watchlist
  FOR DELETE USING (auth.uid() = user_id);
