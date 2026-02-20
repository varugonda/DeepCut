import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { posterUrl } from '../services/tmdb'

interface RatingRow {
  movie_id: string
  rating: number
  movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
}

interface RankedMovie {
  movieId: string
  title: string
  poster_path: string | null
  runtime: number | null
  avgRating: number
  ratingCount: number
}

export default function AllRanked() {
  const { data: ranked = [], isLoading } = useQuery({
    queryKey: ['allRanked'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('movie_id, rating, movies(id, title, poster_path, runtime)')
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
        const sum = ratings.reduce((a, b) => a + b, 0)
        result.push({
          movieId: movie!.id,
          title: movie!.title,
          poster_path: movie!.poster_path,
          runtime: movie!.runtime,
          avgRating: sum / ratings.length,
          ratingCount: ratings.length,
        })
      })
      result.sort((a, b) => b.avgRating - a.avgRating)
      return result
    },
  })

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
                to={`/movie/${m.movieId}`}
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
    </div>
  )
}
