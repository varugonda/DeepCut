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

## Database schema

Tables: `movies` (with `runtime`), `shared_list` (max 7 items), `watched_movies`, `ratings` (1–10, 0.5 steps). See `supabase/migrations/20240216000001_initial_schema.sql`.
