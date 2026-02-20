import { RATING_OPTIONS } from '../constants/ratings'
import { useAverageRating } from '../hooks/useRatings'
import { useUserRating, useUpsertRating } from '../hooks/useRatings'

interface RatingProps {
  movieId: string
  userId: string | null
}

export default function Rating({ movieId, userId }: RatingProps) {
  const { data: userRating } = useUserRating(movieId, userId)
  const { data: average } = useAverageRating(movieId)
  const upsert = useUpsertRating(movieId, userId ?? '')

  if (!userId) return null

  const isDNF = userRating?.rating === -1

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        {isDNF ? (
          <>
            <span className="text-sm font-medium text-gray-300">DNF</span>
            <select
              value={userRating?.rating ?? ''}
              onChange={(e) => {
                const v = e.target.value
                if (v === '') return
                upsert.mutate(Number(v))
              }}
              className="rounded-lg border border-deep-border bg-deep-input text-gray-100 px-3 py-2 text-base min-h-[44px]"
            >
              <option value="">—</option>
              {RATING_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n === -1 ? 'DNF' : n}
                </option>
              ))}
            </select>
          </>
        ) : (
          <>
            <span className="text-sm font-medium text-gray-300">Your rating:</span>
            <select
              value={userRating?.rating ?? ''}
              onChange={(e) => {
                const v = e.target.value
                if (v === '') return
                upsert.mutate(Number(v))
              }}
              className="rounded-lg border border-deep-border bg-deep-input text-gray-100 px-3 py-2 text-base min-h-[44px]"
            >
              <option value="">—</option>
              {RATING_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n === -1 ? 'DNF' : n}
                </option>
              ))}
            </select>
            <span className="text-sm text-deep-muted">/ 10</span>
          </>
        )}
      </div>
      {average != null && (
        <p className="text-sm text-deep-muted">
          Average rating: <strong>{Number(average).toFixed(1)}</strong> / 10
        </p>
      )}
    </div>
  )
}
