import { useAuth } from '../hooks/useAuth'
import { useSharedList } from '../hooks/useSharedList'
import { getMovieById } from '../services/tmdb'
import { posterUrl } from '../services/tmdb'
import MovieSearch from './MovieSearch'
import { useState } from 'react'
import type { Movie } from '../types'

const LIST_MAX = 7

function formatRuntime(minutes: number | null): string {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export default function SharedList() {
  const { user } = useAuth()
  const { list, isLoading, add, addError, removeAsWatched, isFull } = useSharedList()
  const [searching, setSearching] = useState(false)
  const [detailEntry, setDetailEntry] = useState<{ id: string; movie_id: string } | null>(null)
  const [movieDetail, setMovieDetail] = useState<Movie | null>(null)

  const handleAdd = async (tmdbId: number) => {
    if (!user) return
    try {
      await add({ tmdbId, userId: user.id })
      setSearching(false)
    } catch (e) {
      console.error(e)
    }
  }

  const handleMarkWatched = async (listId: string, movieId: string) => {
    if (!user) return
    await removeAsWatched({ listId, movieId, userId: user.id })
    setMovieDetail(null)
    setDetailEntry(null)
  }

  const openDetail = (entry: { id: string; movie_id: string }) => {
    setDetailEntry(entry)
    getMovieById(entry.movie_id).then(setMovieDetail)
  }

  if (isLoading) return <p className="text-gray-600">Loading list...</p>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">
          Shared watchlist ({list.length}/{LIST_MAX})
        </h2>
        {!isFull && (
          <button
            type="button"
            onClick={() => setSearching(!searching)}
            className="text-sm text-indigo-600 hover:text-indigo-700"
          >
            {searching ? 'Cancel' : 'Add movie'}
          </button>
        )}
      </div>
      {isFull && !searching && (
        <p className="text-sm text-amber-700 mb-2">
          List is full. Mark a movie as watched to add more.
        </p>
      )}
      {addError && (
        <p className="text-sm text-red-600 mb-2">
          {addError instanceof Error ? addError.message : 'Failed to add'}
        </p>
      )}
      {searching && (
        <MovieSearch
          onSelect={handleAdd}
          disabled={isFull}
        />
      )}
      <ul className="space-y-3">
        {list.map((entry) => (
          <SharedListRow
            key={entry.id}
            entry={entry}
            onMarkWatched={handleMarkWatched}
            onShowDetail={openDetail}
          />
        ))}
      </ul>
      {movieDetail && detailEntry && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-10">
          <div className="bg-white rounded-lg max-w-md w-full p-4 max-h-[80vh] overflow-auto">
            <h3 className="font-semibold text-lg">{movieDetail.title}</h3>
            {movieDetail.runtime != null && movieDetail.runtime > 0 && (
              <p className="text-sm text-gray-600">Runtime: {formatRuntime(movieDetail.runtime)}</p>
            )}
            <p className="text-sm text-gray-700 mt-2">{movieDetail.overview}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => handleMarkWatched(detailEntry.id, detailEntry.movie_id)}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Mark watched
              </button>
              <button
                type="button"
                onClick={() => { setMovieDetail(null); setDetailEntry(null); }}
                className="px-4 py-2 border border-gray-300 rounded"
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

function SharedListRow({
  entry,
  onMarkWatched,
  onShowDetail,
}: {
  entry: {
    id: string
    movie_id: string
    added_by: string
    movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
  }
  onMarkWatched: (listId: string, movieId: string) => void
  onShowDetail: (entry: { id: string; movie_id: string }) => void
}) {
  const movie = entry.movies
  if (!movie) return null
  const poster = posterUrl(movie.poster_path)

  return (
    <li className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-3">
      <div className="w-12 h-18 flex-shrink-0 bg-gray-200 rounded overflow-hidden">
        {poster ? (
          <img src={poster} alt={movie.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">—</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-gray-900 truncate">{movie.title}</p>
        {movie.runtime != null && movie.runtime > 0 && (
          <p className="text-sm text-gray-500">{formatRuntime(movie.runtime)}</p>
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onShowDetail(entry)}
          className="text-sm text-indigo-600 hover:text-indigo-700"
        >
          Info
        </button>
        <button
          type="button"
          onClick={() => onMarkWatched(entry.id, entry.movie_id)}
          className="text-sm text-green-600 hover:text-green-700"
        >
          Mark watched
        </button>
      </div>
    </li>
  )
}
