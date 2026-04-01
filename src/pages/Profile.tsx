import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { useAuth } from '../hooks/useAuth'
import { useRemoveFromWatched } from '../hooks/useRemoveFromWatched'
import { useRemoveRating } from '../hooks/useRatings'
import { posterUrl } from '../services/tmdb'
import { movieDetailPath } from '../utils/routes'
import PushNotificationCard from '../components/PushNotificationCard'

interface RatingRow {
  id: string
  movie_id: string
  rating: number
  rated_at: string
  movies: { id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null } | null
}

interface WatchedRow {
  id: string
  movie_id: string
  watched_at: string
  movies: { id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null } | null
}

export default function Profile() {
  const { userId } = useParams<{ userId?: string }>()
  const { user, updateDisplayName } = useAuth()
  const profileUserId = userId ?? user?.id ?? ''
  const [displayNameEdit, setDisplayNameEdit] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const [editingDisplayName, setEditingDisplayName] = useState(false)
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
        .select('id, movie_id, rating, rated_at, movies(id, tmdb_id, title, poster_path, runtime)')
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
        .select('id, movie_id, watched_at, movies(id, tmdb_id, title, poster_path, runtime)')
        .eq('user_id', profileUserId)
        .order('watched_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as WatchedRow[]
    },
    enabled: !!profileUserId,
  })

  const isOwnProfile = !userId || userId === user?.id
  const removeFromWatched = useRemoveFromWatched(isOwnProfile ? user?.id ?? null : null)
  const removeRating = useRemoveRating(isOwnProfile ? user?.id ?? null : null)
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false)
  const [watchedModalEntry, setWatchedModalEntry] = useState<WatchedMovieEntry | null>(null)
  const [sortBy, setSortBy] = useState<'rating' | 'alpha'>('rating')
  const [ratingDir, setRatingDir] = useState<'asc' | 'desc'>('desc')
  const [alphaDir, setAlphaDir] = useState<'a-z' | 'z-a'>('a-z')
  const longPressEntryRef = useRef<WatchedMovieEntry | null>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navigate = useNavigate()
  const totalRated = ratings.length
  const numericRatings = ratings.filter((r) => r.rating >= 0)
  const avgRating =
    numericRatings.length > 0
      ? numericRatings.reduce((s, r) => s + r.rating, 0) / numericRatings.length
      : null

  const hit = numericRatings.length > 0
    ? numericRatings.reduce((best, r) => (r.rating > best.rating ? r : best), numericRatings[0])
    : null
  const shit = numericRatings.length > 0
    ? numericRatings.reduce((worst, r) => (r.rating < worst.rating ? r : worst), numericRatings[0])
    : null
  const hits = hit != null ? numericRatings.filter((r) => r.rating === hit.rating) : []
  const shits = shit != null ? numericRatings.filter((r) => r.rating === shit.rating) : []

  function formatRuntime(minutes: number): string {
    if (minutes < 60) return `${minutes} min`
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m ? `${h}h ${m}m` : `${h}h`
  }

  const ratingByMovieId = new Map(ratings.map((r) => [r.movie_id, r]))

  type WatchedMovieEntry = {
    movie_id: string
    movie: { id: string; tmdb_id: number; title: string; poster_path: string | null; runtime: number | null }
    date: string
    watchedRow: WatchedRow | null
    rating: RatingRow | undefined
  }
  const watchedMoviesMerged: WatchedMovieEntry[] = (() => {
    const byMovie = new Map<string, WatchedMovieEntry>()
    for (const w of watched) {
      if (!w.movies) continue
      byMovie.set(w.movie_id, {
        movie_id: w.movie_id,
        movie: w.movies,
        date: w.watched_at,
        watchedRow: w,
        rating: ratingByMovieId.get(w.movie_id),
      })
    }
    for (const r of ratings) {
      if (!r.movies || byMovie.has(r.movie_id)) continue
      byMovie.set(r.movie_id, {
        movie_id: r.movie_id,
        movie: r.movies,
        date: r.rated_at,
        watchedRow: null,
        rating: r,
      })
    }
    return [...byMovie.values()].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  })()

  const watchedMoviesSorted: WatchedMovieEntry[] = (() => {
    const list = [...watchedMoviesMerged]
    const ratingNum = (e: WatchedMovieEntry) =>
      e.rating === undefined ? -2 : e.rating.rating === -1 ? -1 : e.rating.rating
    const isDNF = (e: WatchedMovieEntry) => e.rating !== undefined && e.rating.rating === -1
    if (sortBy === 'rating') {
      list.sort((a, b) => {
        const aDnf = isDNF(a)
        const bDnf = isDNF(b)
        if (aDnf && !bDnf) return 1
        if (!aDnf && bDnf) return -1
        if (aDnf && bDnf) return 0
        return ratingDir === 'desc' ? ratingNum(b) - ratingNum(a) : ratingNum(a) - ratingNum(b)
      })
    } else {
      const cmp = (a: WatchedMovieEntry, b: WatchedMovieEntry) =>
        a.movie.title.localeCompare(b.movie.title, undefined, { sensitivity: 'base' })
      list.sort((a, b) => (alphaDir === 'a-z' ? cmp(a, b) : cmp(b, a)))
    }
    return list
  })()

  // Sum runtime once per movie (no dupes); include all entries (rated or unrated).
  const totalWatchTimeMinutes = (() => {
    const runtimeByMovieId = new Map<string, number>()
    for (const entry of watchedMoviesMerged) {
      const rt = entry.movie.runtime ?? 0
      if (rt > 0 && !runtimeByMovieId.has(entry.movie_id)) {
        runtimeByMovieId.set(entry.movie_id, rt)
      }
    }
    return [...runtimeByMovieId.values()].reduce((a, b) => a + b, 0)
  })()

  const handleSaveDisplayName = async () => {
    if (!isOwnProfile) return
    const value = displayNameEdit.trim()
    setSavingName(true)
    setNameError(null)
    try {
      await updateDisplayName(value)
      setDisplayNameEdit('')
      setEditingDisplayName(false)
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
          {editingDisplayName ? (
            <>
              <p className="text-sm text-deep-muted mb-2">
                Shown in the nav and on your profile. Leave blank to use your email.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={displayNameEdit}
                  onChange={(e) => setDisplayNameEdit(e.target.value)}
                  placeholder="Display name"
                  className="rounded-lg border border-deep-border bg-deep-input text-gray-100 px-3 py-3 text-base w-full sm:w-64 min-h-[44px] placeholder-deep-muted"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveDisplayName}
                    disabled={savingName}
                    className="touch-target min-h-[44px] px-4 py-3 border border-accent-muted text-accent rounded-lg hover:bg-deep-input active:bg-deep-input disabled:opacity-50 shrink-0"
                  >
                    {savingName ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDisplayName(false)
                      setDisplayNameEdit('')
                      setNameError(null)
                    }}
                    className="touch-target min-h-[44px] px-4 py-3 border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              {nameError && <p className="text-sm text-red-400 mt-1">{nameError}</p>}
            </>
          ) : (
            <div className="flex items-center gap-2">
              <p className="text-gray-100 font-medium">
                {currentDisplayName || <span className="text-deep-muted italic">No display name</span>}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDisplayNameEdit('')
                  setEditingDisplayName(true)
                  setNameError(null)
                }}
                className="touch-target min-w-[44px] min-h-[44px] flex items-center justify-center text-deep-muted hover:text-accent rounded-lg active:bg-deep-input"
                aria-label="Edit display name"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
            </div>
          )}
        </section>
      )}

      {isOwnProfile && (
        <section className="mb-6">
          <button
            type="button"
            id="profile-settings-trigger"
            onClick={() => setProfileSettingsOpen((o) => !o)}
            aria-expanded={profileSettingsOpen}
            aria-controls="profile-settings-panel"
            className="touch-target min-h-[44px] px-3 py-2 rounded-lg border border-deep-border bg-deep-surface text-gray-300 hover:text-gray-100 hover:bg-deep-input active:bg-deep-input inline-flex items-center gap-2"
          >
            Settings
            <svg
              className={`w-5 h-5 shrink-0 transition-transform ${profileSettingsOpen ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {profileSettingsOpen && (
            <div
              id="profile-settings-panel"
              role="region"
              aria-labelledby="profile-settings-trigger"
              className="mt-4 pt-4 border-t border-deep-border space-y-3"
            >
              <h2 className="text-lg font-medium text-gray-100">Notifications</h2>
              <PushNotificationCard userId={user?.id ?? null} compactSubscribed />
            </div>
          )}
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
                <div className="text-gray-100 font-medium">
                  {hits.length > 0 ? (
                    hits.map((r) => (
                      <p key={r.movie_id}>
                        {r.movies?.title ?? '—'} ({r.rating}/10)
                      </p>
                    ))
                  ) : (
                    <p>—</p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-sm text-deep-muted mb-0.5">Shit</p>
                <div className="text-gray-100 font-medium">
                  {shits.length > 0 ? (
                    shits.map((r) => (
                      <p key={r.movie_id}>
                        {r.movies?.title ?? '—'} ({r.rating}/10)
                      </p>
                    ))
                  ) : (
                    <p>—</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <section>
        <h2 className="text-lg font-medium mb-3 text-gray-100">Watched Movies</h2>
        {ratingsLoading || watchedLoading ? (
          <p className="text-deep-muted">Loading...</p>
        ) : watchedMoviesMerged.length === 0 ? (
          <p className="text-deep-muted">No watched movies yet.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  if (sortBy === 'rating') setRatingDir((d) => (d === 'desc' ? 'asc' : 'desc'))
                  else setSortBy('rating')
                }}
                className={`touch-target min-h-[40px] px-3 py-2 text-sm rounded-lg border font-medium ${
                  sortBy === 'rating'
                    ? 'border-accent text-accent bg-accent/10'
                    : 'border-deep-border text-deep-muted bg-deep-surface hover:text-gray-300'
                }`}
              >
                Rating {sortBy === 'rating' ? (ratingDir === 'desc' ? '↑' : '↓') : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (sortBy === 'alpha') setAlphaDir((d) => (d === 'a-z' ? 'z-a' : 'a-z'))
                  else setSortBy('alpha')
                }}
                className={`touch-target min-h-[40px] px-3 py-2 text-sm rounded-lg border font-medium ${
                  sortBy === 'alpha'
                    ? 'border-accent text-accent bg-accent/10'
                    : 'border-deep-border text-deep-muted bg-deep-surface hover:text-gray-300'
                }`}
              >
                Title {sortBy === 'alpha' ? (alphaDir === 'a-z' ? '↑' : '↓') : ''}
              </button>
            </div>
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {watchedMoviesSorted.map((entry) => (
              <div
                key={entry.movie_id}
                role="button"
                tabIndex={0}
                className="flex flex-col rounded-lg overflow-hidden bg-deep-surface border border-deep-border focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-deep-bg"
                onClick={() => {
                  if (longPressEntryRef.current === entry) {
                    longPressEntryRef.current = null
                    return
                  }
                  navigate(movieDetailPath(entry.movie.title, entry.movie.tmdb_id))
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setWatchedModalEntry(entry)
                }}
                onTouchStart={() => {
                  longPressTimerRef.current = setTimeout(() => {
                    longPressTimerRef.current = null
                    longPressEntryRef.current = entry
                    setWatchedModalEntry(entry)
                    if (navigator.vibrate) navigator.vibrate(50)
                  }, 500)
                }}
                onTouchEnd={() => {
                  if (longPressTimerRef.current) {
                    clearTimeout(longPressTimerRef.current)
                    longPressTimerRef.current = null
                  }
                }}
                onTouchCancel={() => {
                  if (longPressTimerRef.current) {
                    clearTimeout(longPressTimerRef.current)
                    longPressTimerRef.current = null
                  }
                }}
              >
                <div className="aspect-[2/3] w-full flex-shrink-0 overflow-hidden bg-deep-input">
                  {entry.movie.poster_path ? (
                    <img
                      src={posterUrl(entry.movie.poster_path, 'w342') ?? ''}
                      alt={entry.movie.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-deep-muted text-sm">—</div>
                  )}
                </div>
                <div className="px-2 py-1.5 min-w-0">
                  <p className="text-gray-100 text-sm font-medium truncate" title={entry.movie.title}>
                    {entry.movie.title}
                  </p>
                  <p className="text-deep-muted text-xs">
                    {entry.rating === undefined
                      ? 'Your Rating: Needs Rating'
                      : entry.rating.rating === -1
                        ? 'Your Rating: DNF'
                        : `Your Rating: ${entry.rating.rating}/10`}
                  </p>
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </section>

      {watchedModalEntry && (
        <div
          className="fixed inset-0 z-10 flex flex-col justify-end sm:justify-center sm:p-4 bg-black/70"
          style={{
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
          role="dialog"
          aria-modal
          aria-label="Movie details"
        >
          <div className="bg-deep-surface border border-deep-border rounded-t-xl sm:rounded-lg sm:max-w-md sm:mx-auto overflow-auto max-h-[90vh] sm:max-h-[85vh] pt-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-4">
              <div className="w-20 flex-shrink-0 rounded overflow-hidden bg-deep-input aspect-[2/3]">
                {watchedModalEntry.movie.poster_path ? (
                  <img
                    src={posterUrl(watchedModalEntry.movie.poster_path, 'w185') ?? ''}
                    alt={watchedModalEntry.movie.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-gray-100">{watchedModalEntry.movie.title}</h3>
                {watchedModalEntry.movie.runtime != null && watchedModalEntry.movie.runtime > 0 && (
                  <p className="text-sm text-deep-muted mt-0.5">{formatRuntime(watchedModalEntry.movie.runtime)}</p>
                )}
                <p className="text-sm text-deep-muted mt-1">
                  {watchedModalEntry.rating === undefined
                    ? 'Needs Rating'
                    : watchedModalEntry.rating.rating === -1
                      ? 'DNF'
                      : `${watchedModalEntry.rating.rating}/10`}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate(movieDetailPath(watchedModalEntry.movie.title, watchedModalEntry.movie.tmdb_id))
                  setWatchedModalEntry(null)
                }}
                className="touch-target px-4 py-3 border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input"
              >
                View movie
              </button>
              {isOwnProfile && (watchedModalEntry.watchedRow || watchedModalEntry.rating) && (
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(`Remove "${watchedModalEntry.movie.title}" from your watched list?`)) return
                    watchedModalEntry.watchedRow
                      ? removeFromWatched.mutate({
                          watchedRowId: watchedModalEntry.watchedRow.id,
                          movieId: watchedModalEntry.movie_id,
                        })
                      : removeRating.mutate(watchedModalEntry.movie_id)
                    setWatchedModalEntry(null)
                  }}
                  disabled={removeFromWatched.isPending || removeRating.isPending}
                  className="touch-target px-4 py-3 border border-red-400/50 text-red-400 rounded-lg hover:bg-red-400/10 active:bg-red-400/10 disabled:opacity-50"
                >
                  {removeFromWatched.isPending || removeRating.isPending ? '…' : 'Remove from list'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setWatchedModalEntry(null)}
                className="touch-target px-4 py-3 border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
