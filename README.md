# DeepCut - Movie List PWA

Track and rate movies with friends. Progressive Web App with offline support and multi-device sync.

## Setup

1. **Environment**

   Create `.env` in the project root:

   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_TMDB_API_KEY=your-tmdb-api-key
   ```

2. **Supabase**

   - Create a project at [supabase.com](https://supabase.com).
   - Run the migration in `supabase/migrations/20240216000001_initial_schema.sql` in the SQL Editor (Dashboard → SQL Editor → New query → paste → Run).
   - **Enable Realtime (replication)** so the app gets live updates when others change the list or ratings:
     - In the dashboard, go to **Database** → **Replication** (or **Database** → **Publications** in some versions).
     - Find the **supabase_realtime** publication.
     - Click it (or "Edit" / "Manage") and add these tables to the publication: **shared_list**, **watched_movies**, **ratings**.
     - Save. Only tables in this publication broadcast changes over Realtime; the app subscribes to those tables for multi-device sync.

3. **TMDB**

   - Get an API key at [themoviedb.org](https://www.themoviedb.org/settings/api).

4. **Install and run**

   ```bash
   npm install
   npm run dev
   ```

## Deployment

This app is deployed on **Vercel**. Configure the same env vars in the Vercel project (Settings → Environment Variables): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TMDB_API_KEY`. Build command: `npm run build`; output directory: `dist`.

## Adding an existing list of ranked movies

You need rows in `movies` (metadata) and `ratings` (user_id, movie_id, rating). Options:

**Option 1: Supabase SQL (small list, one-time)**  
1. Ensure each movie exists in `movies` (e.g. add it once in the app so TMDB is cached, or insert manually with `tmdb_id`, `title`, `poster_path`, etc.).  
2. In Dashboard → SQL Editor, insert ratings:

   ```sql
   INSERT INTO ratings (movie_id, user_id, rating, rated_at)
   SELECT m.id, 'your-auth-user-uuid-here', 7.5, now()
   FROM movies m WHERE m.tmdb_id = 12345;
   ```  
   Repeat or use a batch of `VALUES` with movie IDs.

**Option 2: Seed migration (reproducible)**  
Create a new migration file (e.g. `supabase/migrations/YYYYMMDD_seed_ranked.sql`) that:  
1. Inserts into `movies` for any TMDB IDs you want (or relies on app having cached them).  
2. Inserts into `ratings` with the correct `movie_id` (from `movies`) and `user_id` (existing `auth.users.id`).  
Run the migration so the seed runs in every environment that applies it.

**Option 3: Script or admin UI (large list, CSV/JSON)**  
- Export your list as CSV/JSON with columns like `tmdb_id` (or movie id), `user_id` (or email to look up), `rating`.  
- Run a one-off script (Node or Supabase client) that: (1) calls your app’s movie-ensure logic (or inserts into `movies`) so each movie exists; (2) inserts into `ratings` for each row.  
- Alternatively, add a small “Import rankings” admin page that accepts a file and does the same, restricted to an admin role if you have one.

**Recommendation:** For a one-time import of a few dozen movies, use Option 1 (SQL Editor). For many movies or repeatable setup (e.g. per environment), use Option 2 (seed migration). For ongoing or very large imports, use Option 3 (script or admin UI).

### Using real TMDB IDs in the seed script

The seed file `supabase/seed_ranked_movies.sql` inserts movies with placeholder `tmdb_id` values (-1, -2, …). To get posters and metadata from TMDB, use real IDs:

**Option A: Script (recommended)**  
From the project root (with `VITE_TMDB_API_KEY` in `.env`):

```bash
node scripts/lookup-tmdb-ids.mjs
```

The script fetches full metadata from TMDB (poster, overview, release_date, runtime, cast, tagline, vote_average) and prints: (1) a new `INSERT INTO movies (tmdb_id, title, poster_path, overview, release_date, runtime, cast_members, metadata) ...` with real IDs and all fields, and (2) find-replace pairs for the ratings section. Replace the movies INSERT in `seed_ranked_movies.sql` with the printed one, then apply the suggested replacements. If you had already run the seed with placeholder IDs, add `DELETE FROM movies WHERE tmdb_id < 0;` before the new INSERT (so old placeholder rows don’t stay). If a title has no match, the script leaves the placeholder and notes it for manual fix.

**Option B: Manual**  
1. Go to [themoviedb.org](https://www.themoviedb.org) and search for the movie.  
2. Open the movie page; the ID is in the URL: `https://www.themoviedb.org/movie/**12345**-title` → `12345`.  
3. In the seed file, replace the placeholder `tmdb_id` for that movie (e.g. change `(-1, 'Zathura')` to `(12345, 'Zathura')`) and in the ratings section replace every `m.tmdb_id = -1` with `m.tmdb_id = 12345`.

## Database schema

Tables: `movies` (with `runtime`), `shared_list` (max 7 items), `watched_movies`, `ratings` (1–10, 0.5 steps). See `supabase/migrations/20240216000001_initial_schema.sql`.
