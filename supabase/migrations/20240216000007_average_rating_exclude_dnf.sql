-- Exclude DNF (-1) and other negative ratings from average rating calculation
CREATE OR REPLACE FUNCTION get_average_rating(p_movie_id uuid)
RETURNS numeric AS $$
  SELECT ROUND(AVG(rating)::numeric, 1) FROM ratings WHERE movie_id = p_movie_id AND rating >= 0;
$$ LANGUAGE sql STABLE;
