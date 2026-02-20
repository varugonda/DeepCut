-- Allow users to delete their own watch history rows
CREATE POLICY "watched_movies_delete" ON watched_movies FOR DELETE USING (auth.uid() = user_id);
