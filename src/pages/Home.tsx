import { useState } from 'react'
import SharedList from '../components/SharedList'
import RecentlyWatched from '../components/RecentlyWatched'
import { useAuth } from '../hooks/useAuth'
import { usePushNotifications } from '../hooks/usePushNotifications'

type Tab = 'shared' | 'recent'

export default function Home() {
  const [tab, setTab] = useState<Tab>('shared')
  const { user } = useAuth()
  const {
    isSupported,
    isSubscribed,
    canAsk,
    isGranted,
    subscribe,
    isLoading: pushLoading,
    error: pushError,
  } = usePushNotifications(user?.id ?? null)

  return (
    <div>
      {isSupported && !isSubscribed && (canAsk || isGranted) && (
        <div className="mb-4 p-3 rounded-lg bg-deep-surface border border-deep-border">
          <p className="text-sm text-gray-300">
            Get notified when someone marks a movie as watched.
          </p>
          <button
            type="button"
            onClick={() => subscribe()}
            disabled={pushLoading}
            className="mt-2 touch-target min-h-[44px] px-4 py-2 text-sm font-medium bg-accent text-deep-bg rounded-lg hover:bg-accent-hover disabled:opacity-50"
          >
            {pushLoading ? 'Enabling…' : 'Enable notifications'}
          </button>
          {pushError && (
            <p className="mt-2 text-sm text-amber-400" role="alert">
              {pushError}
            </p>
          )}
        </div>
      )}
      <div className="flex border-b border-deep-border mb-4 gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('shared')}
          className={`touch-target min-h-[44px] px-4 -mb-px border-b-2 font-medium text-sm transition-colors shrink-0 ${
            tab === 'shared' ? 'border-accent text-gray-100' : 'border-transparent text-deep-muted hover:text-gray-300'
          }`}
        >
          Shared watchlist
        </button>
        <button
          type="button"
          onClick={() => setTab('recent')}
          className={`touch-target min-h-[44px] px-4 -mb-px border-b-2 font-medium text-sm transition-colors shrink-0 ${
            tab === 'recent' ? 'border-accent text-gray-100' : 'border-transparent text-deep-muted hover:text-gray-300'
          }`}
        >
          Recently watched
        </button>
      </div>
      {tab === 'shared' && (
        <>
          <h1 className="text-xl font-semibold mb-4 text-gray-100">Shared watchlist</h1>
          <SharedList />
        </>
      )}
      {tab === 'recent' && (
        <>
          <h1 className="text-xl font-semibold mb-4 text-gray-100">Recently watched</h1>
          <RecentlyWatched />
        </>
      )}
    </div>
  )
}
