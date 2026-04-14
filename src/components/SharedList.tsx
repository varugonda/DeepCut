import { useAuth } from '../hooks/useAuth'
import { useSharedList } from '../hooks/useSharedList'
import { getMovieById } from '../services/tmdb'
import { posterUrl } from '../services/tmdb'
import MovieSearch from './MovieSearch'
import MovieStreamingProviders from './MovieStreamingProviders'
import { useState } from 'react'
import type { Movie } from '../types'

const LIST_MAX = 7
const HIGHLIGHT_AFTER_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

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

function IconDragHandle() {
  return (
    <svg className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 12h16M4 16h16" />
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

function formatDateAddedShort(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function getAgeInDays(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS)
}

export default function SharedList() {
  const { user } = useAuth()
  const { list, isLoading, add, addError, removeAsWatched, removeFromList, reorder, isFull } = useSharedList()
  const [searching, setSearching] = useState(false)
  const [detailEntry, setDetailEntry] = useState<{ id: string; movie_id: string; added_at?: string } | null>(null)
  const [movieDetail, setMovieDetail] = useState<Movie | null>(null)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [touchStartY, setTouchStartY] = useState<number | null>(null)
  const [touchStartIndex, setTouchStartIndex] = useState<number | null>(null)
  const [isDraggingTouch, setIsDraggingTouch] = useState(false)

  const handleAdd = async (tmdbId: number) => {
    if (!user) return
    try {
      await add({ tmdbId, userId: user.id })
      setSearching(false)
    } catch (e) {
      console.error(e)
    }
  }

  const handleMarkWatched = async (listId: string, movieId: string, movieTitle?: string) => {
    if (!user) return
    await removeAsWatched({ listId, movieId, userId: user.id, movieTitle })
    setMovieDetail(null)
    setDetailEntry(null)
  }

  const handleRemoveFromList = async (listId: string) => {
    await removeFromList(listId)
    setMovieDetail(null)
    setDetailEntry(null)
  }

  const handleDragStart = (index: number) => {
    setDraggedIndex(index)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (draggedIndex !== null && draggedIndex !== index) {
      setDragOverIndex(index)
    }
  }

  const handleDragLeave = () => {
    setDragOverIndex(null)
  }

  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault()
    if (draggedIndex !== null && draggedIndex !== dropIndex) {
      await reorder({ fromIndex: draggedIndex, toIndex: dropIndex })
    }
    setDraggedIndex(null)
    setDragOverIndex(null)
  }

  const handleDragEnd = () => {
    setDraggedIndex(null)
    setDragOverIndex(null)
  }

  const handleTouchStart = (e: React.TouchEvent, index: number) => {
    const touch = e.touches[0]
    setTouchStartY(touch.clientY)
    setTouchStartIndex(index)
    setIsDraggingTouch(false)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY === null || touchStartIndex === null) return
    
    const touch = e.touches[0]
    const deltaY = Math.abs(touch.clientY - touchStartY)
    
    // Start dragging after 10px movement
    if (deltaY > 10 && !isDraggingTouch) {
      setIsDraggingTouch(true)
      setDraggedIndex(touchStartIndex)
      e.preventDefault() // Prevent scrolling
    }
    
    if (isDraggingTouch || deltaY > 10) {
      e.preventDefault()
      e.stopPropagation()
      
      // Find which item we're over based on touch position
      const elementAtPoint = document.elementFromPoint(touch.clientX, touch.clientY)
      if (elementAtPoint) {
        // Traverse up the DOM tree to find the list item
        let current: Element | null = elementAtPoint
        while (current && current.tagName !== 'LI') {
          current = current.parentElement
        }
        
        if (current) {
          const overIndex = parseInt(current.getAttribute('data-list-index') || '-1', 10)
          if (overIndex >= 0 && overIndex !== draggedIndex) {
            setDragOverIndex(overIndex)
          } else if (overIndex === draggedIndex) {
            setDragOverIndex(null)
          }
        }
      }
    }
  }

  const handleTouchEnd = async () => {
    if (isDraggingTouch && touchStartIndex !== null && dragOverIndex !== null && touchStartIndex !== dragOverIndex) {
      await reorder({ fromIndex: touchStartIndex, toIndex: dragOverIndex })
    }
    
    setTouchStartY(null)
    setTouchStartIndex(null)
    setIsDraggingTouch(false)
    setDraggedIndex(null)
    setDragOverIndex(null)
  }

  const handleTouchCancel = () => {
    setTouchStartY(null)
    setTouchStartIndex(null)
    setIsDraggingTouch(false)
    setDraggedIndex(null)
    setDragOverIndex(null)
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
            onClick={() => setSearching(true)}
            className="touch-target min-h-[44px] px-3 text-sm text-accent-muted hover:text-accent rounded-lg active:bg-deep-input"
          >
            Add movie
          </button>
        )}
      </div>
      <p className="text-xs text-deep-muted mb-2">
        Items are highlighted after 30 days and automatically removed after 60 days.
      </p>
      {isFull && (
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
        <div
          className="fixed inset-0 z-10 flex flex-col justify-end sm:justify-center sm:p-4 bg-black/70"
          style={{
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div
            className="bg-deep-surface border border-deep-border rounded-t-xl sm:rounded-lg sm:max-w-lg sm:mx-auto overflow-auto max-h-[90vh] sm:max-h-[85vh] flex flex-col"
            role="dialog"
            aria-modal
            aria-label="Search movies to add"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-deep-border shrink-0">
              <h3 className="font-semibold text-gray-100">Add movie</h3>
              <button
                type="button"
                onClick={() => setSearching(false)}
                className="touch-target min-w-[44px] min-h-[44px] flex items-center justify-center text-deep-muted hover:text-gray-100 rounded-lg active:bg-deep-input"
                aria-label="Close"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-auto flex-1 min-h-0">
              <MovieSearch
                onSelect={handleAdd}
                disabled={isFull}
              />
            </div>
          </div>
        </div>
      )}
      <ul className="space-y-3">
        {Array.from({ length: LIST_MAX }, (_, i) => {
          const entry = list[i]
          return entry ? (
            <SharedListRow
              key={entry.id}
              index={i}
              entry={entry}
              ageInDays={getAgeInDays(entry.added_at)}
              onMarkWatched={handleMarkWatched}
              onRemoveFromList={handleRemoveFromList}
              onShowDetail={openDetail}
              formatDateAdded={formatDateAdded}
              formatDateAddedShort={formatDateAddedShort}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onDragEnd={handleDragEnd}
              onTouchStart={(e) => handleTouchStart(e, i)}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchCancel}
              isDragging={draggedIndex === i}
              isDragOver={dragOverIndex === i}
            />
          ) : (
            <EmptySlot key={`empty-${i}`} />
          )
        })}
      </ul>
      {movieDetail && detailEntry && (
        <div
          className="fixed inset-0 z-10 flex flex-col justify-end sm:justify-center sm:p-4 bg-black/70"
          style={{
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div
            className="bg-deep-surface border border-deep-border rounded-t-xl sm:rounded-lg sm:max-w-md sm:mx-auto overflow-auto max-h-[90vh] sm:max-h-[85vh] pt-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            role="dialog"
            aria-modal
            aria-label="Movie details"
          >
            <h3 className="font-semibold text-lg text-gray-100 pr-8">{movieDetail.title}</h3>
            {detailEntry.added_at && (
              <p className="text-sm text-deep-muted">Added {formatDateAdded(detailEntry.added_at)}</p>
            )}
            {movieDetail.runtime != null && movieDetail.runtime > 0 && (
              <p className="text-sm text-deep-muted">Runtime: {formatRuntime(movieDetail.runtime)}</p>
            )}
            <p className="text-sm text-gray-300 mt-2">{movieDetail.overview}</p>
            <MovieStreamingProviders tmdbId={movieDetail.tmdb_id} />
            <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleMarkWatched(detailEntry.id, detailEntry.movie_id, movieDetail.title)}
                className="touch-target inline-flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-500 active:bg-green-500 font-medium"
                title="Mark watched"
                aria-label="Mark watched"
              >
                <IconCheckCircle />
                <span>Mark watched</span>
              </button>
              <button
                type="button"
                onClick={() => handleRemoveFromList(detailEntry.id)}
                className="touch-target inline-flex items-center justify-center gap-2 px-4 py-3 border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input"
                title="Remove from list"
                aria-label="Remove from list"
              >
                <IconTrash />
                <span>Remove from list</span>
              </button>
              <button
                type="button"
                onClick={() => { setMovieDetail(null); setDetailEntry(null); }}
                className="touch-target px-4 py-3 border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input"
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
    <li className="flex items-center gap-3 bg-deep-surface border border-dashed border-deep-border rounded-lg p-3 min-h-[72px]">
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
  index,
  entry,
  ageInDays,
  onMarkWatched,
  onRemoveFromList,
  onShowDetail,
  formatDateAdded,
  formatDateAddedShort,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  isDragging,
  isDragOver,
}: {
  index: number
  entry: {
    id: string
    movie_id: string
    added_by: string
    added_at: string
    movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
  }
  ageInDays: number
  onMarkWatched: (listId: string, movieId: string, movieTitle?: string) => void
  onRemoveFromList: (listId: string) => void
  onShowDetail: (entry: { id: string; movie_id: string; added_at?: string }) => void
  formatDateAdded: (iso: string) => string
  formatDateAddedShort: (iso: string) => string
  onDragStart: (index: number) => void
  onDragOver: (e: React.DragEvent, index: number) => void
  onDragLeave: () => void
  onDrop: (e: React.DragEvent, index: number) => void
  onDragEnd: () => void
  onTouchStart: (e: React.TouchEvent, index: number) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: () => void
  onTouchCancel: () => void
  isDragging: boolean
  isDragOver: boolean
}) {
  const movie = entry.movies
  if (!movie) return null
  const poster = posterUrl(movie.poster_path)
  const isStaleWarning = ageInDays >= HIGHLIGHT_AFTER_DAYS

  return (
    <li
      data-list-index={index}
      onDragOver={(e) => onDragOver(e, index)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, index)}
      className={`flex items-center gap-3 bg-deep-surface border rounded-lg p-3 min-h-[72px] transition-all ${
        isDragging
          ? 'opacity-50 border-accent-muted'
          : isDragOver
          ? 'border-accent border-2 scale-[1.02]'
          : 'border-deep-border hover:border-deep-muted'
      }`}
    >
      <div
        draggable
        onDragStart={() => onDragStart(index)}
        onDragEnd={onDragEnd}
        onTouchStart={(e) => onTouchStart(e, index)}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchCancel}
        className="flex-shrink-0 text-deep-muted hover:text-gray-300 active:text-gray-200 touch-none px-1 -ml-1 cursor-move touch-target flex items-center justify-center min-w-[44px] min-h-[44px] -my-1 rounded"
        style={{ touchAction: 'none' }}
        aria-label="Drag to reorder"
      >
        <IconDragHandle />
      </div>
      <div className="w-12 h-18 flex-shrink-0 bg-deep-input rounded overflow-hidden">
        {poster ? (
          <img src={poster} alt={movie.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-deep-muted text-xs">—</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-gray-100 truncate">{movie.title}</p>
        {movie.runtime != null && movie.runtime > 0 && (
          <p className="text-sm text-deep-muted">{formatRuntime(movie.runtime)}</p>
        )}
        {entry.added_at && (
          <p className={`text-sm ${isStaleWarning ? 'text-amber-300 font-medium' : 'text-deep-muted'}`}>
            <span className="sm:hidden">Added {formatDateAddedShort(entry.added_at)}</span>
            <span className="hidden sm:inline">Added {formatDateAdded(entry.added_at)}</span>
            {isStaleWarning && <span className="ml-1">({ageInDays}d)</span>}
          </p>
        )}
      </div>
      <div className="flex items-center gap-0 shrink-0">
        <button
          type="button"
          onClick={() => onShowDetail(entry)}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="touch-target p-2 flex items-center justify-center text-accent-muted hover:text-accent rounded-lg hover:bg-deep-input active:bg-deep-input"
          title="Info"
          aria-label="Info"
        >
          <IconInfo />
        </button>
        <button
          type="button"
          onClick={() => onMarkWatched(entry.id, entry.movie_id, entry.movies?.title ?? undefined)}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="touch-target p-2 flex items-center justify-center text-green-400 hover:text-green-300 rounded-lg hover:bg-deep-input active:bg-deep-input"
          title="Mark watched"
          aria-label="Mark watched"
        >
          <IconCheckCircle />
        </button>
        <button
          type="button"
          onClick={() => onRemoveFromList(entry.id)}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="touch-target p-2 flex items-center justify-center text-deep-muted hover:text-red-400 rounded-lg hover:bg-deep-input active:bg-deep-input"
          title="Remove from list"
          aria-label="Remove from list"
        >
          <IconTrash />
        </button>
      </div>
    </li>
  )
}
