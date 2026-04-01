import { useState } from 'react'
import SharedList from '../components/SharedList'
import RecentlyWatched from '../components/RecentlyWatched'
import PushNotificationCard from '../components/PushNotificationCard'
import { useAuth } from '../hooks/useAuth'

type Tab = 'shared' | 'recent'

export default function Home() {
  const [tab, setTab] = useState<Tab>('shared')
  const { user } = useAuth()

  return (
    <div>
      {user && (
        <div className="mb-4">
          <PushNotificationCard userId={user.id} suppressWhenSubscribed />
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
