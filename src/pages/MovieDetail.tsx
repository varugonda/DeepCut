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
      <div className="py-8">
        {isLoading ? 'Loading...' : 'Movie not found.'}
      </div>
    )
  }

  const poster = posterUrl(movie.poster_path, 'w500')

  return (
    <div className="max-w-2xl">
      <Link to="/" className="text-sm text-indigo-600 hover:text-indigo-700 mb-4 inline-block">
        ← Back
      </Link>
      <div className="flex gap-6 flex-wrap">
        <div className="w-40 flex-shrink-0">
          {poster ? (
            <img src={poster} alt={movie.title} className="w-full rounded-lg shadow" />
          ) : (
            <div className="w-full aspect-[2/3] bg-gray-200 rounded-lg flex items-center justify-center text-gray-400">
              No poster
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-gray-900">{movie.title}</h1>
          {movie.release_date && (
            <p className="text-gray-600">{new Date(movie.release_date).getFullYear()}</p>
          )}
          {movie.runtime != null && movie.runtime > 0 && (
            <p className="text-gray-600">Runtime: {formatRuntime(movie.runtime)}</p>
          )}
          {movie.overview && (
            <p className="mt-3 text-gray-700">{movie.overview}</p>
          )}
          {movie.cast?.length > 0 && (
            <p className="mt-2 text-sm text-gray-600">
              Cast: {movie.cast.slice(0, 5).map((c) => c.name).join(', ')}
            </p>
          )}
          <div className="mt-4">
            <Rating movieId={movie.id} userId={user?.id ?? null} />
          </div>
        </div>
      </div>
    </div>
  )
}
