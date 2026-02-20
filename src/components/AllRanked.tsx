import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { posterUrl } from '../services/tmdb'
import { movieDetailPath } from '../utils/routes'

interface RatingRow {
  movie_id: string
  rating: number
  movies: { id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null } | null
}

interface RankedMovie {
  movieId: string
  tmdbId: number
  title: string
  poster_path: string | null
  runtime: number | null
  avgRating: number
  ratingCount: number
}

export default function AllRanked() {
  const [showDNFModal, setShowDNFModal] = useState(false)
  const clickCountRef = useRef(0)
  const clickTimerRef = useRef<NodeJS.Timeout | null>(null)

  const { data: ranked = [], isLoading } = useQuery({
    queryKey: ['allRanked'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('movie_id, rating, movies(id, tmdb_id, title, poster_path, runtime)')
        .order('rated_at', { ascending: false })
      if (error) throw error
      const rows = (data ?? []) as unknown as RatingRow[]
      const byMovie = new Map<string, { ratings: number[]; movie: RatingRow['movies'] }>()
      for (const r of rows) {
        if (!r.movies) continue
        const existing = byMovie.get(r.movie_id)
        if (existing) {
          existing.ratings.push(r.rating)
        } else {
          byMovie.set(r.movie_id, { ratings: [r.rating], movie: r.movies })
        }
      }
      const result: RankedMovie[] = []
      byMovie.forEach(({ ratings, movie }) => {
        const numericRatings = ratings.filter((r) => r >= 0)
        const sum = numericRatings.reduce((a, b) => a + b, 0)
        const avgRating = numericRatings.length > 0 ? sum / numericRatings.length : 0
        result.push({
          movieId: movie!.id,
          tmdbId: movie!.tmdb_id,
          title: movie!.title,
          poster_path: movie!.poster_path,
          runtime: movie!.runtime,
          avgRating,
          ratingCount: ratings.length,
        })
      })
      result.sort((a, b) => b.avgRating - a.avgRating)
      return result
    },
  })

  const { data: dnfByUser = [], isLoading: dnfLoading } = useQuery({
    queryKey: ['dnfByUser'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('user_id, movie_id, movies(id, tmdb_id, title, poster_path, runtime)')
        .eq('rating', -1)
      if (error) throw error
      const rows = (data ?? []) as unknown as Array<{
        user_id: string
        movie_id: string
        movies: { id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null } | null
      }>
      
      // Get unique user IDs and fetch their profiles
      const userIds = [...new Set(rows.map(r => r.user_id))]
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, display_name')
        .in('id', userIds)
      const profileMap = new Map((profiles ?? []).map(p => [p.id, p.display_name]))
      
      const byUser = new Map<string, {
        userId: string
        displayName: string | null
        movies: Array<{ id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null }>
      }>()
      for (const r of rows) {
        if (!r.movies) continue
        const existing = byUser.get(r.user_id)
        const displayName = profileMap.get(r.user_id) ?? null
        if (existing) {
          existing.movies.push(r.movies)
        } else {
          byUser.set(r.user_id, {
            userId: r.user_id,
            displayName,
            movies: [r.movies],
          })
        }
      }
      const result = Array.from(byUser.values())
      result.sort((a, b) => {
        const nameA = (a.displayName ?? '').trim().toLowerCase()
        const nameB = (b.displayName ?? '').trim().toLowerCase()
        return nameA.localeCompare(nameB)
      })
      return result
    },
    enabled: showDNFModal,
  })

  const handleSleepingIconClick = () => {
    clickCountRef.current++
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current)
    }
    clickTimerRef.current = setTimeout(() => {
      if (clickCountRef.current >= 3) {
        setShowDNFModal(true)
      }
      clickCountRef.current = 0
    }, 500)
  }

  if (isLoading) return <p className="text-deep-muted">Loading…</p>

  return (
    <div>
      <p className="text-sm text-deep-muted mb-4">
        Every movie that has been rated by anyone, sorted by average rating.
      </p>
      {ranked.length === 0 ? (
        <p className="text-deep-muted">No movies have been ranked yet.</p>
      ) : (
        <ul className="space-y-4">
          {ranked.map((m) => (
            <li key={m.movieId}>
              <Link
                to={movieDetailPath(m.title, m.tmdbId)}
                className="flex gap-3 sm:gap-4 p-4 bg-deep-surface border border-deep-border rounded-lg hover:bg-deep-input active:bg-deep-input"
              >
                <div className="w-16 h-24 flex-shrink-0 rounded overflow-hidden bg-deep-input">
                  {m.poster_path ? (
                    <img
                      src={posterUrl(m.poster_path, 'w154') ?? ''}
                      alt={m.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-gray-100 block truncate">{m.title}</span>
                  {m.runtime != null && m.runtime > 0 && (
                    <p className="text-sm text-deep-muted">
                      {m.runtime < 60 ? `${m.runtime} min` : `${Math.floor(m.runtime / 60)}h ${m.runtime % 60}m`}
                    </p>
                  )}
                  <p className="text-sm text-deep-muted mt-1">
                    <strong className="text-gray-200">{m.avgRating.toFixed(1)}</strong>/10
                    {m.ratingCount > 1 && (
                      <span className="ml-1">({m.ratingCount} ratings)</span>
                    )}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={handleSleepingIconClick}
          className="text-deep-muted hover:text-gray-300 transition-colors cursor-pointer"
          aria-label="Triple-click to view DNF list"
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-12 h-12"
          >
            {/* Sleeping person - simple vector graphic */}
            <circle cx="12" cy="8" r="3" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path
              d="M 8 11 Q 12 13 16 11"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
            {/* Closed eyes */}
            <line x1="10.5" y1="7.5" x2="11.5" y2="7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="12.5" y1="7.5" x2="13.5" y2="7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            {/* Zzz */}
            <text x="16" y="6" fontSize="8" fill="currentColor" fontFamily="monospace">Z</text>
            <text x="17.5" y="7.5" fontSize="8" fill="currentColor" fontFamily="monospace">Z</text>
            <text x="19" y="9" fontSize="8" fill="currentColor" fontFamily="monospace">Z</text>
          </svg>
        </button>
      </div>

      {showDNFModal && (
        <div
          className="fixed inset-0 z-10 flex flex-col justify-end sm:justify-center sm:p-4 bg-black/70"
          style={{
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
          onClick={() => setShowDNFModal(false)}
        >
          <div
            className="bg-deep-surface border border-deep-border rounded-t-xl sm:rounded-lg sm:max-w-2xl sm:mx-auto overflow-auto max-h-[90vh] sm:max-h-[85vh] flex flex-col"
            role="dialog"
            aria-modal
            aria-label="DNF Movies"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-deep-border shrink-0">
              <h3 className="font-semibold text-gray-100">Snoozers</h3>
              <button
                type="button"
                onClick={() => setShowDNFModal(false)}
                className="touch-target min-w-[44px] min-h-[44px] flex items-center justify-center text-deep-muted hover:text-gray-100 rounded-lg active:bg-deep-input"
                aria-label="Close"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-auto flex-1 min-h-0">
              {dnfLoading ? (
                <p className="text-deep-muted">Loading…</p>
              ) : dnfByUser.length === 0 ? (
                <p className="text-deep-muted">No movies have been marked as DNF yet.</p>
              ) : (
                <ul className="space-y-3">
                  {dnfByUser.map((user) => (
                    <li
                      key={user.userId}
                      className="flex items-center justify-between p-3 bg-deep-input border border-deep-border rounded-lg"
                    >
                      <span className="font-medium text-gray-100">
                        {user.displayName || 'Anonymous'}
                      </span>
                      <span className="text-sm text-deep-muted">
                        {user.movies.length}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
