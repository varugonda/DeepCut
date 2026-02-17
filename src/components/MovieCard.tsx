import { Link } from 'react-router-dom'
import type { Movie } from '../types'
import { posterUrl } from '../services/tmdb'

interface MovieCardProps {
  movie: Movie
  subtitle?: string
  actions?: React.ReactNode
}

function formatRuntime(minutes: number | null): string {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export default function MovieCard({ movie, subtitle, actions }: MovieCardProps) {
  const poster = posterUrl(movie.poster_path)

  return (
    <div className="bg-gray-800 rounded-lg shadow overflow-hidden border border-gray-700">
      <Link to={`/movie/${movie.id}`} className="block">
        <div className="aspect-[2/3] bg-gray-700 relative">
          {poster ? (
            <img
              src={poster}
              alt={movie.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
              No poster
            </div>
          )}
        </div>
        <div className="p-3">
          <h3 className="font-medium text-gray-100 truncate">{movie.title}</h3>
          {movie.release_date && (
            <p className="text-sm text-gray-400">
              {new Date(movie.release_date).getFullYear()}
              {movie.runtime != null && movie.runtime > 0 && (
                <> · {formatRuntime(movie.runtime)}</>
              )}
            </p>
          )}
          {subtitle && <p className="text-sm text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
      </Link>
      {actions && <div className="px-3 pb-3">{actions}</div>}
    </div>
  )
}
