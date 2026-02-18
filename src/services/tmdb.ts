import type { Movie, CastMember } from '../types'
import { supabase } from './supabase'

const TMDB_BASE = 'https://api.themoviedb.org/3'
const IMAGE_BASE = 'https://image.tmdb.org/t/p'

function getApiKey(): string {
  const key = import.meta.env.VITE_TMDB_API_KEY
  if (!key) throw new Error('VITE_TMDB_API_KEY is not set')
  return key
}

export function posterUrl(path: string | null, size: 'w92' | 'w154' | 'w185' | 'w342' | 'w500' = 'w342'): string | null {
  if (!path) return null
  return `${IMAGE_BASE}/${size}${path}`
}

interface TMDBMovieResult {
  id: number
  title: string
  poster_path: string | null
  overview: string | null
  release_date: string | null
}

interface TMDBMovieDetails extends TMDBMovieResult {
  runtime: number | null
}

interface TMDBCredits {
  cast: Array<{
    id: number
    name: string
    character?: string
    profile_path: string | null
  }>
}

export async function searchMovies(query: string): Promise<TMDBMovieResult[]> {
  const key = getApiKey()
  const res = await fetch(
    `${TMDB_BASE}/search/movie?api_key=${key}&query=${encodeURIComponent(query)}`
  )
  if (!res.ok) throw new Error('TMDB search failed')
  const data = await res.json()
  return data.results ?? []
}

export async function getMovieDetails(tmdbId: number): Promise<TMDBMovieDetails | null> {
  const key = getApiKey()
  const res = await fetch(
    `${TMDB_BASE}/movie/${tmdbId}?api_key=${key}`
  )
  if (!res.ok) return null
  return res.json()
}

export async function getMovieCredits(tmdbId: number): Promise<TMDBCredits | null> {
  const key = getApiKey()
  const res = await fetch(
    `${TMDB_BASE}/movie/${tmdbId}/credits?api_key=${key}`
  )
  if (!res.ok) return null
  return res.json()
}

function mapCast(credits: TMDBCredits | null): CastMember[] {
  if (!credits?.cast) return []
  return credits.cast.slice(0, 10).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character,
    profile_path: c.profile_path,
  }))
}

/** Fetch from TMDB and upsert into Supabase (including runtime). Returns our Movie. */
export async function fetchAndCacheMovie(tmdbId: number): Promise<Movie | null> {
  // #region agent log
  if (import.meta.env.DEV) {
    fetch('http://127.0.0.1:7242/ingest/25dcd667-fb3c-43ca-a596-95bf7441a758',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'tmdb.ts:fetchAndCacheMovie',message:'entry',data:{tmdbId},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
  }
  // #endregion
  const [details, credits] = await Promise.all([
    getMovieDetails(tmdbId),
    getMovieCredits(tmdbId),
  ])
  // #region agent log
  if (import.meta.env.DEV) {
    fetch('http://127.0.0.1:7242/ingest/25dcd667-fb3c-43ca-a596-95bf7441a758',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'tmdb.ts:fetchAndCacheMovie after TMDB',message:'details result',data:{detailsNull:!details},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
  }
  // #endregion
  if (!details) return null

  const cast_members = mapCast(credits)
  const row = {
    tmdb_id: details.id,
    title: details.title,
    poster_path: details.poster_path,
    overview: details.overview ?? null,
    release_date: details.release_date || null,
    runtime: details.runtime ?? null,
    cast_members,
    metadata: {
      tagline: (details as unknown as Record<string, unknown>).tagline,
      vote_average: (details as unknown as Record<string, unknown>).vote_average,
    },
  }

  const { data: existing } = await supabase
    .from('movies')
    .select('id, tmdb_id, title, poster_path, overview, release_date, runtime, cast_members, metadata, created_at')
    .eq('tmdb_id', tmdbId)
    .single()

  if (existing) {
    await supabase
      .from('movies')
      .update({
        title: row.title,
        poster_path: row.poster_path,
        overview: row.overview,
        release_date: row.release_date,
        runtime: row.runtime,
        cast_members: row.cast_members,
        metadata: row.metadata,
      })
      .eq('id', existing.id)
    return { ...existing, ...row } as Movie
  }

  const { data: inserted, error } = await supabase
    .from('movies')
    .insert(row)
    .select('id, tmdb_id, title, poster_path, overview, release_date, runtime, cast_members, metadata, created_at')
    .single()

  // #region agent log
  if (import.meta.env.DEV) {
    fetch('http://127.0.0.1:7242/ingest/25dcd667-fb3c-43ca-a596-95bf7441a758',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'tmdb.ts:fetchAndCacheMovie insert',message:'supabase insert',data:{insertError:error?.message,insertCode:error?.code,hasInserted:!!inserted},timestamp:Date.now(),hypothesisId:'H3'})}).catch(()=>{});
  }
  // #endregion
  if (error || !inserted) return null
  return inserted as Movie
}

/** Get movie by our uuid (from Supabase only). */
export async function getMovieById(id: string): Promise<Movie | null> {
  const { data, error } = await supabase
    .from('movies')
    .select('id, tmdb_id, title, poster_path, overview, release_date, runtime, cast_members, metadata, created_at')
    .eq('id', id)
    .single()
  if (error || !data) return null
  return data as Movie
}

/** Get or create movie in our DB by tmdb_id (fetches from TMDB if missing). */
export async function ensureMovie(tmdbId: number): Promise<Movie | null> {
  // #region agent log
  if (import.meta.env.DEV) {
    fetch('http://127.0.0.1:7242/ingest/25dcd667-fb3c-43ca-a596-95bf7441a758',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'tmdb.ts:ensureMovie',message:'entry',data:{tmdbId},timestamp:Date.now(),hypothesisId:'H4'})}).catch(()=>{});
  }
  // #endregion
  const { data, error } = await supabase
    .from('movies')
    .select('id, tmdb_id, title, poster_path, overview, release_date, runtime, cast_members, metadata, created_at')
    .eq('tmdb_id', tmdbId)
    .single()
  // #region agent log
  if (import.meta.env.DEV) {
    fetch('http://127.0.0.1:7242/ingest/25dcd667-fb3c-43ca-a596-95bf7441a758',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'tmdb.ts:ensureMovie after select',message:'supabase select',data:{foundInSupabase:!!data,errorCode:error?.code,errorMessage:error?.message},timestamp:Date.now(),hypothesisId:'H4'})}).catch(()=>{});
  }
  // #endregion
  if (data) return data as Movie
  const fetched = await fetchAndCacheMovie(tmdbId)
  // #region agent log
  if (import.meta.env.DEV) {
    fetch('http://127.0.0.1:7242/ingest/25dcd667-fb3c-43ca-a596-95bf7441a758',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'tmdb.ts:ensureMovie after fetch',message:'fetchAndCacheMovie result',data:{hasMovie:!!fetched},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
  }
  // #endregion
  return fetched
}
