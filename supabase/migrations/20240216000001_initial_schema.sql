-- Movies: cached metadata from TMDB (includes runtime)
CREATE TABLE IF NOT EXISTS movies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tmdb_id integer UNIQUE NOT NULL,
  title text NOT NULL,
  poster_path text,
  overview text,
  release_date date,
  runtime integer, -- duration in minutes
  cast_members jsonb DEFAULT '[]',
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Shared watchlist (max 7 items enforced by trigger)
CREATE TABLE IF NOT EXISTS shared_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id uuid NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  added_by uuid NOT NULL REFERENCES auth.users(id),
  added_at timestamptz DEFAULT now(),
  position integer NOT NULL
);

CREATE TABLE IF NOT EXISTS watched_movies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id uuid NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  watched_at timestamptz DEFAULT now()
);

-- Ratings: 1-10 scale, 0.5 increments (stored as numeric)
CREATE TABLE IF NOT EXISTS ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id uuid NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  rating numeric(3,1) NOT NULL CHECK (rating >= 1 AND rating <= 10),
  rated_at timestamptz DEFAULT now(),
  UNIQUE(movie_id, user_id)
);

-- Enforce 7-item cap on shared_list
CREATE OR REPLACE FUNCTION check_list_capacity()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM shared_list) >= 7 THEN
    RAISE EXCEPTION 'Shared list is full (max 7 items)';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_list_capacity ON shared_list;
CREATE TRIGGER enforce_list_capacity
BEFORE INSERT ON shared_list
FOR EACH ROW EXECUTE FUNCTION check_list_capacity();

-- Average rating per movie
CREATE OR REPLACE FUNCTION get_average_rating(p_movie_id uuid)
RETURNS numeric AS $$
  SELECT ROUND(AVG(rating)::numeric, 1) FROM ratings WHERE movie_id = p_movie_id;
$$ LANGUAGE sql STABLE;

-- RLS
ALTER TABLE movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE watched_movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "movies_select" ON movies FOR SELECT USING (true);
CREATE POLICY "movies_insert" ON movies FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "shared_list_select" ON shared_list FOR SELECT USING (true);
CREATE POLICY "shared_list_insert" ON shared_list FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "shared_list_delete" ON shared_list FOR DELETE USING (auth.uid() IS NOT NULL);

CREATE POLICY "watched_movies_select" ON watched_movies FOR SELECT USING (true);
CREATE POLICY "watched_movies_insert" ON watched_movies FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "ratings_select" ON ratings FOR SELECT USING (true);
CREATE POLICY "ratings_insert" ON ratings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "ratings_update" ON ratings FOR UPDATE USING (auth.uid() = user_id);
