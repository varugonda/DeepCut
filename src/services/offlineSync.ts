import { db } from './db'
import { supabase } from './supabase'
import type { Movie } from '../types'
import { processSyncQueue } from '../utils/syncQueue'

/** Cache a movie to IndexedDB */
export async function cacheMovie(movie: Movie): Promise<void> {
  await db.movies.put(movie)
}

/** Cache shared list items (replace all for simplicity) */
export async function cacheSharedList(
  items: { id: string; movie_id: string; added_by: string; added_at: string; position: number }[]
): Promise<void> {
  await db.sharedList.clear()
  await db.sharedList.bulkAdd(items)
}

/** Cache watched movies for a user or all */
export async function cacheWatchedMovies(
  items: { id: string; movie_id: string; user_id: string; watched_at: string }[]
): Promise<void> {
  await db.watchedMovies.clear()
  await db.watchedMovies.bulkAdd(items)
}

/** Cache ratings */
export async function cacheRatings(
  items: { id: string; movie_id: string; user_id: string; rating: number; rated_at: string }[]
): Promise<void> {
  await db.ratings.clear()
  await db.ratings.bulkAdd(items)
}

/** Pull latest from Supabase and fill IndexedDB */
export async function pullFromSupabase(): Promise<void> {
  const [moviesRes, listRes, watchedRes, ratingsRes] = await Promise.all([
    supabase.from('movies').select('*'),
    supabase.from('shared_list').select('*').order('position'),
    supabase.from('watched_movies').select('*'),
    supabase.from('ratings').select('*'),
  ])

  if (moviesRes.data?.length) {
    await db.movies.clear()
    await db.movies.bulkAdd(moviesRes.data as Movie[])
  }
  if (listRes.data?.length) {
    await db.sharedList.clear()
    await db.sharedList.bulkAdd(listRes.data)
  }
  if (watchedRes.data?.length) {
    await db.watchedMovies.clear()
    await db.watchedMovies.bulkAdd(watchedRes.data)
  }
  if (ratingsRes.data?.length) {
    await db.ratings.clear()
    await db.ratings.bulkAdd(ratingsRes.data)
  }
}

/** Process queue and pull; call when coming online */
export async function syncWhenOnline(): Promise<void> {
  await processSyncQueue()
  await pullFromSupabase()
}
