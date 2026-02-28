import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMovieByTmdbId } from '../services/tmdb'
import { posterUrl } from '../services/tmdb'
import { supabase } from '../services/supabase'
import { parseMovieSlug } from '../utils/routes'
import { useAuth } from '../hooks/useAuth'
import { useRemoveFromWatched } from '../hooks/useRemoveFromWatched'
import Rating from '../components/Rating'

function formatRuntime(minutes: number | null): string {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export default function MovieDetail() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const tmdbId = slug != null ? parseMovieSlug(slug) : null
  const { user } = useAuth()
  const { data: movie, isLoading } = useQuery({
    queryKey: ['movie', tmdbId],
    queryFn: () => getMovieByTmdbId(tmdbId!),
    enabled: tmdbId != null,
  })

  const { data: watchedRow } = useQuery({
    queryKey: ['watchedMovieRow', user?.id, movie?.id],
    queryFn: async () => {
      if (!user?.id || !movie?.id) return null
      const { data, error } = await supabase
        .from('watched_movies')
        .select('id')
        .eq('user_id', user.id)
        .eq('movie_id', movie.id)
        .maybeSingle()
      if (error) return null
      return data as { id: string } | null
    },
    enabled: !!user?.id && !!movie?.id,
  })

  const removeFromWatched = useRemoveFromWatched(user?.id ?? null)

  if (isLoading || !movie) {
    return (
      <div className="py-8 text-deep-muted">
        {isLoading ? 'Loading...' : 'Movie not found.'}
      </div>
    )
  }

  const poster = posterUrl(movie.poster_path, 'w500')

  return (
    <div className="max-w-2xl w-full">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="touch-target min-h-[44px] inline-flex items-center text-sm text-accent-muted hover:text-accent mb-4 -ml-1 px-1"
      >
        ← Back
      </button>
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
        <div className="w-full sm:w-40 flex-shrink-0 mx-auto sm:mx-0">
          {poster ? (
            <img src={poster} alt={movie.title} className="w-full rounded-lg shadow" />
          ) : (
            <div className="w-full aspect-[2/3] bg-deep-input rounded-lg flex items-center justify-center text-deep-muted">
              No poster
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-semibold text-gray-100">{movie.title}</h1>
          {movie.release_date && (
            <p className="text-deep-muted">{new Date(movie.release_date).getFullYear()}</p>
          )}
          {movie.runtime != null && movie.runtime > 0 && (
            <p className="text-deep-muted">Runtime: {formatRuntime(movie.runtime)}</p>
          )}
          {movie.overview && (
            <p className="mt-3 text-gray-300">{movie.overview}</p>
          )}
          {movie.cast_members?.length > 0 && (
            <p className="mt-2 text-sm text-deep-muted">
              Cast: {movie.cast_members.slice(0, 5).map((c) => c.name).join(', ')}
            </p>
          )}
          <div className="mt-4 pb-4 flex flex-wrap items-center gap-3">
            <Rating movieId={movie.id} userId={user?.id ?? null} />
            {watchedRow && (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Remove "${movie.title}" from your watched list?`)) return
                  removeFromWatched.mutate({ watchedRowId: watchedRow.id, movieId: movie.id })
                }}
                disabled={removeFromWatched.isPending}
                className="touch-target min-h-[44px] px-3 py-2 text-sm rounded-lg border border-deep-border bg-deep-surface text-deep-muted hover:text-red-400 hover:border-red-400/50 disabled:opacity-50"
              >
                {removeFromWatched.isPending ? '…' : 'Remove from Watched'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
