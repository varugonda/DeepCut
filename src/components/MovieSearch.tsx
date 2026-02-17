import { useState } from 'react'
import { searchMovies } from '../services/tmdb'
import MovieCard from './MovieCard'

interface TMDBResult {
  id: number
  title: string
  poster_path: string | null
  overview: string | null
  release_date: string | null
}

export default function MovieSearch({
  onSelect,
  disabled,
}: {
  onSelect: (tmdbId: number) => void
  disabled?: boolean
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TMDBResult[]>([])
  const [loading, setLoading] = useState(false)

  const handleSearch = async () => {
    if (!query.trim()) return
    setLoading(true)
    try {
      const data = await searchMovies(query.trim())
      setResults(data)
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          placeholder="Search movies..."
          className="flex-1 rounded border border-deep-border bg-deep-input text-gray-100 px-3 py-2 placeholder-deep-muted"
        />
        <button
          type="button"
          onClick={handleSearch}
          disabled={loading}
          className="px-4 py-2 bg-accent text-deep-bg rounded hover:bg-accent-hover disabled:opacity-50 font-medium"
        >
          Search
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {results.map((r) => (
          <div key={r.id}>
            <MovieCard
              movie={{
                id: String(r.id),
                tmdb_id: r.id,
                title: r.title,
                poster_path: r.poster_path,
                overview: r.overview,
                release_date: r.release_date,
                runtime: null,
                cast_members: [],
                metadata: {},
              }}
              actions={
                <button
                  type="button"
                  onClick={() => onSelect(r.id)}
                  disabled={disabled}
                  className="w-full py-1.5 text-sm bg-accent text-deep-bg rounded hover:bg-accent-hover disabled:opacity-50 font-medium"
                >
                  Add to list
                </button>
              }
            />
          </div>
        ))}
      </div>
    </div>
  )
}
