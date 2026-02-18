import { useState, useEffect, useRef } from 'react'
import { searchMovies } from '../services/tmdb'
import MovieCard from './MovieCard'

const DEBOUNCE_MS = 400
const MIN_QUERY_LENGTH = 2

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
  const searchIdRef = useRef(0)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([])
      setLoading(false)
      return
    }

    const timeoutId = window.setTimeout(async () => {
      const id = ++searchIdRef.current
      setLoading(true)
      try {
        const data = await searchMovies(trimmed)
        if (id === searchIdRef.current) setResults(data)
      } catch {
        if (id === searchIdRef.current) setResults([])
      } finally {
        if (id === searchIdRef.current) setLoading(false)
      }
    }, DEBOUNCE_MS)

    return () => window.clearTimeout(timeoutId)
  }, [query])

  return (
    <div>
      <div className="mb-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search movies..."
          autoComplete="off"
          className="w-full min-w-0 rounded-lg border border-deep-border bg-deep-input text-gray-100 px-3 py-3 text-base placeholder-deep-muted touch-target min-h-[44px]"
        />
        {query.trim().length > 0 && query.trim().length < MIN_QUERY_LENGTH && (
          <p className="mt-1 text-sm text-deep-muted">Type at least {MIN_QUERY_LENGTH} characters</p>
        )}
      </div>
      {loading && (
        <p className="text-sm text-deep-muted mb-3">Searching…</p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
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
                  className="w-full touch-target min-h-[44px] py-2.5 text-sm bg-accent text-deep-bg rounded-lg hover:bg-accent-hover active:bg-accent-hover disabled:opacity-50 font-medium"
                >
                  Add to list
                </button>
              }
            />
          </div>
        ))}
      </div>
      {!loading && query.trim().length >= MIN_QUERY_LENGTH && results.length === 0 && (
        <p className="text-sm text-deep-muted mt-3">No movies found. Try a different search.</p>
      )}
    </div>
  )
}
