import { useEffect, useState } from 'react'
import { getMovieFlatrateProviders, providerLogoUrl, type FlatrateProvider } from '../services/tmdb'

export default function MovieStreamingProviders({ tmdbId }: { tmdbId: number }) {
  const [loading, setLoading] = useState(true)
  const [providers, setProviders] = useState<FlatrateProvider[]>([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getMovieFlatrateProviders(tmdbId)
      .then(({ providers: p }) => {
        if (cancelled) return
        setProviders(p)
      })
      .catch(() => {
        if (!cancelled) {
          setProviders([])
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tmdbId])

  if (loading) {
    return <p className="text-sm text-deep-muted mt-3">Loading where to stream…</p>
  }

  if (providers.length === 0) {
    return (
      <p className="text-sm text-deep-muted mt-3">
        No US subscription streaming listings found for this title.
      </p>
    )
  }

  return (
    <div className="mt-3">
      <p className="text-xs font-medium text-deep-muted uppercase tracking-wide mb-2">
        Stream with subscription
      </p>
      <ul className="flex flex-wrap gap-2" aria-label="Subscription streaming services">
        {providers.map((p) => {
          const logo = providerLogoUrl(p.logo_path, 'w45')
          return (
            <li
              key={p.provider_id}
              className="flex items-center gap-2 rounded-md border border-deep-border bg-deep-input px-2 py-1.5"
            >
              {logo ? (
                <img
                  src={logo}
                  alt=""
                  className="h-6 w-6 shrink-0 rounded object-contain bg-deep-surface"
                />
              ) : null}
              <span className="text-sm text-gray-200">{p.provider_name}</span>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-deep-muted mt-2">
        US only. Rent-only and buy-only options are not shown.
      </p>
    </div>
  )
}
