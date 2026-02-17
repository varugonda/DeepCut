import { useAuth } from '../hooks/useAuth'
import { useSharedList } from '../hooks/useSharedList'
import { getMovieById } from '../services/tmdb'
import { posterUrl } from '../services/tmdb'
import MovieSearch from './MovieSearch'
import { useState } from 'react'
import type { Movie } from '../types'

const LIST_MAX = 7

const iconClass = 'w-5 h-5 shrink-0'

function IconInfo() {
  return (
    <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

function IconCheckCircle() {
  return (
    <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  )
}

function formatRuntime(minutes: number | null): string {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

function formatDateAdded(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function SharedList() {
  const { user } = useAuth()
  const { list, isLoading, add, addError, removeAsWatched, removeFromList, isFull } = useSharedList()
  const [searching, setSearching] = useState(false)
  const [detailEntry, setDetailEntry] = useState<{ id: string; movie_id: string; added_at?: string } | null>(null)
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

  const handleRemoveFromList = async (listId: string) => {
    await removeFromList(listId)
    setMovieDetail(null)
    setDetailEntry(null)
  }

  const openDetail = (entry: { id: string; movie_id: string; added_at?: string }) => {
    setDetailEntry(entry)
    getMovieById(entry.movie_id).then(setMovieDetail)
  }

  if (isLoading) return <p className="text-deep-muted">Loading list...</p>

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
            className="text-sm text-accent-muted hover:text-accent"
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
        <p className="text-sm text-amber-400 mb-2">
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
        {Array.from({ length: LIST_MAX }, (_, i) => {
          const entry = list[i]
          return entry ? (
            <SharedListRow
              key={entry.id}
              entry={entry}
              onMarkWatched={handleMarkWatched}
              onRemoveFromList={handleRemoveFromList}
              onShowDetail={openDetail}
              formatDateAdded={formatDateAdded}
            />
          ) : (
            <EmptySlot key={`empty-${i}`} />
          )
        })}
      </ul>
      {movieDetail && detailEntry && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-10">
          <div className="bg-deep-surface border border-deep-border rounded-lg max-w-md w-full p-4 max-h-[80vh] overflow-auto">
            <h3 className="font-semibold text-lg text-gray-100">{movieDetail.title}</h3>
            {detailEntry.added_at && (
              <p className="text-sm text-deep-muted">Added {formatDateAdded(detailEntry.added_at)}</p>
            )}
            {movieDetail.runtime != null && movieDetail.runtime > 0 && (
              <p className="text-sm text-deep-muted">Runtime: {formatRuntime(movieDetail.runtime)}</p>
            )}
            <p className="text-sm text-gray-300 mt-2">{movieDetail.overview}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleMarkWatched(detailEntry.id, detailEntry.movie_id)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-500"
                title="Mark watched"
                aria-label="Mark watched"
              >
                <IconCheckCircle />
                <span>Mark watched</span>
              </button>
              <button
                type="button"
                onClick={() => handleRemoveFromList(detailEntry.id)}
                className="inline-flex items-center gap-2 px-4 py-2 border border-deep-border text-gray-300 rounded hover:bg-deep-input"
                title="Remove from list"
                aria-label="Remove from list"
              >
                <IconTrash />
                <span>Remove from list</span>
              </button>
              <button
                type="button"
                onClick={() => { setMovieDetail(null); setDetailEntry(null); }}
                className="px-4 py-2 border border-deep-border text-gray-300 rounded hover:bg-deep-input"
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

function EmptySlot() {
  return (
    <li className="flex items-center gap-3 bg-deep-surface border border-dashed border-deep-border rounded-lg p-3 min-h-[4.5rem]">
      <div className="w-12 h-18 flex-shrink-0 bg-deep-input/50 rounded overflow-hidden flex items-center justify-center">
        <span className="text-deep-muted text-2xl">—</span>
      </div>
      <div className="min-w-0 flex-1 text-deep-muted text-sm">
        Empty slot
      </div>
    </li>
  )
}

function SharedListRow({
  entry,
  onMarkWatched,
  onRemoveFromList,
  onShowDetail,
  formatDateAdded,
}: {
  entry: {
    id: string
    movie_id: string
    added_by: string
    added_at: string
    movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
  }
  onMarkWatched: (listId: string, movieId: string) => void
  onRemoveFromList: (listId: string) => void
  onShowDetail: (entry: { id: string; movie_id: string; added_at?: string }) => void
  formatDateAdded: (iso: string) => string
}) {
  const movie = entry.movies
  if (!movie) return null
  const poster = posterUrl(movie.poster_path)

  return (
    <li className="flex items-center gap-3 bg-deep-surface border border-deep-border rounded-lg p-3">
      <div className="w-12 h-18 flex-shrink-0 bg-deep-input rounded overflow-hidden">
        {poster ? (
          <img src={poster} alt={movie.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-gray-100 truncate">
          {movie.title}
          {movie.runtime != null && movie.runtime > 0 && (
            <span className="text-deep-muted font-normal"> · {formatRuntime(movie.runtime)}</span>
          )}
        </p>
        {entry.added_at && (
          <p className="text-sm text-deep-muted">Added {formatDateAdded(entry.added_at)}</p>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onShowDetail(entry)}
          className="p-2 text-accent-muted hover:text-accent rounded hover:bg-deep-input"
          title="Info"
          aria-label="Info"
        >
          <IconInfo />
        </button>
        <button
          type="button"
          onClick={() => onMarkWatched(entry.id, entry.movie_id)}
          className="p-2 text-green-400 hover:text-green-300 rounded hover:bg-deep-input"
          title="Mark watched"
          aria-label="Mark watched"
        >
          <IconCheckCircle />
        </button>
        <button
          type="button"
          onClick={() => onRemoveFromList(entry.id)}
          className="p-2 text-deep-muted hover:text-red-400 rounded hover:bg-deep-input"
          title="Remove from list"
          aria-label="Remove from list"
        >
          <IconTrash />
        </button>
      </div>
    </li>
  )
}
