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
  const totalRated = ratings.length
  const avgRating =
    totalRated > 0
      ? ratings.reduce((s, r) => s + r.rating, 0) / totalRated
      : null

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

      <div className="mb-6 flex gap-4 text-sm text-deep-muted">
        <span>Rated: <strong className="text-gray-200">{totalRated}</strong> movies</span>
        {avgRating != null && (
          <span>Avg rating given: <strong className="text-gray-200">{avgRating.toFixed(1)}</strong></span>
        )}
      </div>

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
