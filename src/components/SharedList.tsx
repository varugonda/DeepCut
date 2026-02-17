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

  if (isLoading) return <p className="text-gray-400">Loading list...</p>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100">
          Shared watchlist ({list.length}/{LIST_MAX})
        </h2>
        {!isFull && (
          <button
            type="button"
            onClick={() => setSearching(!searching)}
            className="text-sm text-indigo-400 hover:text-indigo-300"
          >
            {searching ? 'Cancel' : 'Add movie'}
          </button>
        )}
      </div>
      {isFull && !searching && (
        <p className="text-sm text-amber-400 mb-2">
          List is full. Mark a movie as watched to add more.
        </p>
      )}
      {addError && (
        <p className="text-sm text-red-400 mb-2">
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
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-10">
          <div className="bg-gray-800 border border-gray-700 rounded-lg max-w-md w-full p-4 max-h-[80vh] overflow-auto">
            <h3 className="font-semibold text-lg text-gray-100">{movieDetail.title}</h3>
            {movieDetail.runtime != null && movieDetail.runtime > 0 && (
              <p className="text-sm text-gray-400">Runtime: {formatRuntime(movieDetail.runtime)}</p>
            )}
            <p className="text-sm text-gray-300 mt-2">{movieDetail.overview}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => handleMarkWatched(detailEntry.id, detailEntry.movie_id)}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-500"
              >
                Mark watched
              </button>
              <button
                type="button"
                onClick={() => { setMovieDetail(null); setDetailEntry(null); }}
                className="px-4 py-2 border border-gray-600 text-gray-300 rounded hover:bg-gray-700"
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
    <li className="flex items-center gap-3 bg-gray-800 border border-gray-700 rounded-lg p-3">
      <div className="w-12 h-18 flex-shrink-0 bg-gray-700 rounded overflow-hidden">
        {poster ? (
          <img src={poster} alt={movie.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">—</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-gray-100 truncate">{movie.title}</p>
        {movie.runtime != null && movie.runtime > 0 && (
          <p className="text-sm text-gray-400">{formatRuntime(movie.runtime)}</p>
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onShowDetail(entry)}
          className="text-sm text-indigo-400 hover:text-indigo-300"
        >
          Info
        </button>
        <button
          type="button"
          onClick={() => onMarkWatched(entry.id, entry.movie_id)}
          className="text-sm text-green-400 hover:text-green-300"
        >
          Mark watched
        </button>
      </div>
    </li>
  )
}
