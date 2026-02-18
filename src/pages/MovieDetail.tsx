import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMovieById } from '../services/tmdb'
import { posterUrl } from '../services/tmdb'
import { useAuth } from '../hooks/useAuth'
import Rating from '../components/Rating'

function formatRuntime(minutes: number | null): string {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export default function MovieDetail() {
  const { movieId } = useParams<{ movieId: string }>()
  const { user } = useAuth()
  const { data: movie, isLoading } = useQuery({
    queryKey: ['movie', movieId],
    queryFn: () => getMovieById(movieId!),
    enabled: !!movieId,
  })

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
      <Link
        to="/"
        className="touch-target min-h-[44px] inline-flex items-center text-sm text-accent-muted hover:text-accent mb-4 -ml-1 px-1"
      >
        ← Back
      </Link>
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
          <div className="mt-4 pb-4">
            <Rating movieId={movie.id} userId={user?.id ?? null} />
          </div>
        </div>
      </div>
    </div>
  )
}
