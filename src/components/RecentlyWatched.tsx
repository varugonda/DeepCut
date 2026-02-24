import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { posterUrl } from '../services/tmdb'
import { movieDetailPath } from '../utils/routes'
import { useAuth } from '../hooks/useAuth'
import { useRemoveFromWatched } from '../hooks/useRemoveFromWatched'
import Rating from './Rating'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

interface WatchedRow {
  id: string
  movie_id: string
  user_id: string
  watched_at: string
  movies: { id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null } | null
}

function daysAgo(date: string): number {
  const d = new Date(date)
  const now = new Date()
  return Math.floor((now.getTime() - d.getTime()) / (24 * 60 * 60 * 1000))
}

export default function RecentlyWatched() {
  const { user } = useAuth()
  const removeFromWatched = useRemoveFromWatched(user?.id ?? null)
  const since = useMemo(() => new Date(Date.now() - SEVEN_DAYS_MS).toISOString(), [])

  const { data: watched = [], isLoading } = useQuery({
    queryKey: ['recentlyWatchedAll', since],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('watched_movies')
        .select('id, movie_id, user_id, watched_at, movies(id, tmdb_id, title, poster_path, runtime)')
        .gte('watched_at', since)
        .order('watched_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as WatchedRow[]
    },
    enabled: true,
  })

  if (isLoading) return <p className="text-deep-muted">Loading…</p>

  return (
    <div>
      <p className="text-sm text-deep-muted mb-4">
        Movies marked as watched in the last 7 days. Rate any movie or remove your own.
      </p>
      {watched.length === 0 ? (
        <p className="text-deep-muted">No movies watched in the last 7 days.</p>
      ) : (
        <ul className="space-y-4">
          {watched.map((w) => {
            const movie = w.movies
            if (!movie) return null
            const days = daysAgo(w.watched_at)
            const isOwn = user?.id === w.user_id
            return (
              <li
                key={w.id}
                className="flex flex-col sm:flex-row gap-3 sm:gap-4 p-4 bg-deep-surface border border-deep-border rounded-lg"
              >
                <Link
                  to={movieDetailPath(movie.title, movie.tmdb_id)}
                  className="flex items-center gap-3 shrink-0 min-w-0"
                >
                  <div className="w-16 h-24 flex-shrink-0 rounded overflow-hidden bg-deep-input">
                    {movie.poster_path ? (
                      <img
                        src={posterUrl(movie.poster_path, 'w154') ?? ''}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="font-medium text-gray-100 block truncate">{movie.title}</span>
                    <span className="text-sm text-deep-muted">
                      Watched {days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}
                    </span>
                  </div>
                </Link>
                <div className="sm:ml-auto flex flex-col items-stretch sm:items-end gap-2 sm:min-w-[140px]">
                  <Rating movieId={movie.id} userId={user?.id ?? null} />
                  {isOwn && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm(`Remove "${movie.title}" from your watched list?`)) return
                        removeFromWatched.mutate({ watchedRowId: w.id, movieId: movie.id })
                      }}
                      disabled={removeFromWatched.isPending}
                      className="touch-target min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-sm rounded-lg border border-deep-border bg-deep-surface text-deep-muted hover:text-red-400 hover:border-red-400/50 disabled:opacity-50"
                    >
                      {removeFromWatched.isPending ? '…' : 'Remove'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
