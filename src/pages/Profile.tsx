import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { useAuth } from '../hooks/useAuth'
import { useRemoveFromWatched } from '../hooks/useRemoveFromWatched'
import { posterUrl } from '../services/tmdb'
import { Link } from 'react-router-dom'

interface RatingRow {
  id: string
  movie_id: string
  rating: number
  rated_at: string
  movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
}

interface WatchedRow {
  id: string
  movie_id: string
  watched_at: string
  movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
}

export default function Profile() {
  const { userId } = useParams<{ userId?: string }>()
  const { user, updateDisplayName } = useAuth()
  const profileUserId = userId ?? user?.id ?? ''
  const [displayNameEdit, setDisplayNameEdit] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const currentDisplayName = (user?.user_metadata?.display_name as string) ?? ''

  const { data: profileDisplayName } = useQuery({
    queryKey: ['profileDisplayName', profileUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', profileUserId)
        .single()
      if (error) return null
      return (data?.display_name as string) ?? null
    },
    enabled: !!profileUserId && !!userId && userId !== user?.id,
  })

  const { data: ratings = [], isLoading: ratingsLoading } = useQuery({
    queryKey: ['profileRatings', profileUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('id, movie_id, rating, rated_at, movies(id, title, poster_path, runtime)')
        .eq('user_id', profileUserId)
        .order('rated_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as RatingRow[]
    },
    enabled: !!profileUserId,
  })

  const { data: watched = [], isLoading: watchedLoading } = useQuery({
    queryKey: ['profileWatched', profileUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('watched_movies')
        .select('id, movie_id, watched_at, movies(id, title, poster_path, runtime)')
        .eq('user_id', profileUserId)
        .order('watched_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as WatchedRow[]
    },
    enabled: !!profileUserId,
  })

  const isOwnProfile = !userId || userId === user?.id
  const removeFromWatched = useRemoveFromWatched(isOwnProfile ? user?.id ?? null : null)
  const [showStatsModal, setShowStatsModal] = useState(false)
  const totalRated = ratings.length
  const numericRatings = ratings.filter((r) => r.rating >= 0)
  const avgRating =
    numericRatings.length > 0
      ? numericRatings.reduce((s, r) => s + r.rating, 0) / numericRatings.length
      : null

  const totalWatchTimeMinutes = watched.reduce(
    (sum, w) => sum + (w.movies?.runtime ?? 0),
    0
  )
  const hit = numericRatings.length > 0
    ? numericRatings.reduce((best, r) => (r.rating > best.rating ? r : best), numericRatings[0])
    : null
  const shit = numericRatings.length > 0
    ? numericRatings.reduce((worst, r) => (r.rating < worst.rating ? r : worst), numericRatings[0])
    : null

  function formatRuntime(minutes: number): string {
    if (minutes < 60) return `${minutes} min`
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m ? `${h}h ${m}m` : `${h}h`
  }

  const handleSaveDisplayName = async () => {
    if (!isOwnProfile) return
    const value = displayNameEdit.trim()
    setSavingName(true)
    setNameError(null)
    try {
      await updateDisplayName(value)
      setDisplayNameEdit('')
    } catch (e) {
      setNameError(e instanceof Error ? e.message : 'Failed to update name')
    } finally {
      setSavingName(false)
    }
  }

  return (
    <div>
      <h1 className="text-xl font-semibold mb-4 text-gray-100">
        {isOwnProfile ? 'My profile' : (profileDisplayName ?? 'User profile')}
      </h1>
      {isOwnProfile && user?.email && (
        <p className="text-deep-muted mb-4">{user.email}</p>
      )}

      {isOwnProfile && (
        <section className="mb-6">
          <h2 className="text-lg font-medium mb-2 text-gray-100">Display name</h2>
          <p className="text-sm text-deep-muted mb-2">
            Shown in the nav and on your profile. Leave blank to use your email.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={displayNameEdit !== '' ? displayNameEdit : currentDisplayName}
              onChange={(e) => setDisplayNameEdit(e.target.value)}
              placeholder="Display name"
              className="rounded-lg border border-deep-border bg-deep-input text-gray-100 px-3 py-3 text-base w-full sm:w-64 min-h-[44px] placeholder-deep-muted"
            />
            <button
              type="button"
              onClick={handleSaveDisplayName}
              disabled={savingName}
              className="touch-target min-h-[44px] px-4 py-3 border border-accent-muted text-accent rounded-lg hover:bg-deep-input active:bg-deep-input disabled:opacity-50 shrink-0"
            >
              {savingName ? 'Saving…' : 'Save'}
            </button>
          </div>
          {nameError && <p className="text-sm text-red-400 mt-1">{nameError}</p>}
        </section>
      )}

      <div className="mb-6">
        <button
          type="button"
          onClick={() => setShowStatsModal(true)}
          className="touch-target min-h-[44px] px-3 py-2 rounded-lg border border-deep-border bg-deep-surface text-gray-300 hover:text-gray-100 hover:bg-deep-input active:bg-deep-input"
        >
          {isOwnProfile ? 'Your Stats' : 'Stats'}
        </button>
      </div>

      {showStatsModal && (
        <div
          className="fixed inset-0 z-10 flex flex-col justify-end sm:justify-center sm:p-4 bg-black/70"
          style={{
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div
            className="bg-deep-surface border border-deep-border rounded-t-xl sm:rounded-lg sm:max-w-md sm:mx-auto overflow-auto max-h-[90vh] sm:max-h-[85vh] flex flex-col"
            role="dialog"
            aria-modal
            aria-label={isOwnProfile ? 'Your stats' : 'Stats'}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-deep-border shrink-0">
              <h3 className="font-semibold text-gray-100">{isOwnProfile ? 'Your Stats' : 'Stats'}</h3>
              <button
                type="button"
                onClick={() => setShowStatsModal(false)}
                className="touch-target min-w-[44px] min-h-[44px] flex items-center justify-center text-deep-muted hover:text-gray-100 rounded-lg active:bg-deep-input"
                aria-label="Close"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-auto flex-1 min-h-0 space-y-4">
              <div>
                <p className="text-sm text-deep-muted mb-0.5">Total rated movies</p>
                <p className="text-gray-100 font-medium">{totalRated}</p>
              </div>
              <div>
                <p className="text-sm text-deep-muted mb-0.5">Average rating given</p>
                <p className="text-gray-100 font-medium">
                  {avgRating != null ? `${avgRating.toFixed(1)}/10` : '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-deep-muted mb-0.5">Total time watched</p>
                <p className="text-gray-100 font-medium">
                  {totalWatchTimeMinutes > 0 ? formatRuntime(totalWatchTimeMinutes) : '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-deep-muted mb-0.5">Hit</p>
                <p className="text-gray-100 font-medium">
                  {hit?.movies ? `${hit.movies.title} (${hit.rating}/10)` : '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-deep-muted mb-0.5">Shit</p>
                <p className="text-gray-100 font-medium">
                  {shit?.movies ? `${shit.movies.title} (${shit.rating}/10)` : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <section className="mb-8">
        <h2 className="text-lg font-medium mb-3 text-gray-100">Rated movies</h2>
        {ratingsLoading ? (
          <p className="text-deep-muted">Loading...</p>
        ) : ratings.length === 0 ? (
          <p className="text-deep-muted">No ratings yet.</p>
        ) : (
          <ul className="space-y-3">
            {ratings.map((r) => (
              <li key={r.id} className="flex items-center gap-3 bg-deep-surface border border-deep-border rounded-lg p-3">
                {r.movies && (
                  <>
                    <div className="w-12 h-18 flex-shrink-0 rounded overflow-hidden bg-deep-input">
                      {r.movies.poster_path ? (
                        <img
                          src={posterUrl(r.movies.poster_path) ?? ''}
                          alt={r.movies.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link to={`/movie/${r.movies.id}`} className="font-medium text-accent-muted hover:text-accent truncate block">
                        {r.movies.title}
                      </Link>
                      <p className="text-sm text-deep-muted">
                        {r.rating === -1 ? (
                          'DNF'
                        ) : (
                          <>
                            {isOwnProfile ? 'Your rating' : 'Rating'}: {r.rating}/10
                          </>
                        )}
                      </p>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-lg font-medium mb-3 text-gray-100">Watched movies</h2>
        {watchedLoading ? (
          <p className="text-deep-muted">Loading...</p>
        ) : watched.length === 0 ? (
          <p className="text-deep-muted">No watched movies yet.</p>
        ) : (
          <ul className="space-y-3">
            {watched.map((w) => (
              <li key={w.id} className="flex items-center gap-3 bg-deep-surface border border-deep-border rounded-lg p-3">
                {w.movies && (
                  <>
                    <div className="w-12 h-18 flex-shrink-0 rounded overflow-hidden bg-deep-input">
                      {w.movies.poster_path ? (
                        <img
                          src={posterUrl(w.movies.poster_path) ?? ''}
                          alt={w.movies.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link to={`/movie/${w.movies.id}`} className="font-medium text-accent-muted hover:text-accent truncate block">
                        {w.movies.title}
                      </Link>
                      <p className="text-sm text-deep-muted">
                        Watched {new Date(w.watched_at).toLocaleDateString()}
                      </p>
                      {isOwnProfile && (
                        <button
                          type="button"
                          onClick={() => removeFromWatched.mutate({ watchedRowId: w.id, movieId: w.movie_id })}
                          disabled={removeFromWatched.isPending}
                          className="touch-target min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-sm rounded-lg border border-deep-border bg-deep-surface text-deep-muted hover:text-red-400 hover:border-red-400/50 disabled:opacity-50 mt-2"
                        >
                          {removeFromWatched.isPending ? '…' : 'Remove'}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
