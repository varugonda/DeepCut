-- When a user removes a movie from watch history, delete their rating for that movie
CREATE OR REPLACE FUNCTION delete_rating_on_watched_remove()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM ratings
  WHERE movie_id = OLD.movie_id AND user_id = OLD.user_id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_watched_movie_deleted ON watched_movies;
CREATE TRIGGER on_watched_movie_deleted
  AFTER DELETE ON watched_movies
  FOR EACH ROW EXECUTE FUNCTION delete_rating_on_watched_remove();
