import { usePushNotifications } from '../hooks/usePushNotifications'

/**
 * Shared watchlist: notify when someone marks a movie as watched (via service worker + Edge Function).
 */
export default function PushNotificationCard({ userId }: { userId: string | null }) {
  const {
    permission,
    isSupported,
    isSubscribed,
    canAsk,
    isGranted,
    subscribe,
    unsubscribe,
    isLoading,
    error,
  } = usePushNotifications(userId)

  if (!userId) return null

  if (!isSupported) {
    return (
      <div className="p-3 rounded-lg bg-deep-surface border border-deep-border">
        <p className="text-sm text-deep-muted">
          Push notifications are not available here (use a supported browser, install the app if needed,
          or ensure notifications are configured).
        </p>
      </div>
    )
  }

  if (permission === 'denied') {
    return (
      <div className="p-3 rounded-lg bg-deep-surface border border-deep-border">
        <p className="text-sm text-gray-300">
          Notifications are blocked for this site. To get watched-movie alerts, allow notifications in
          your browser settings for DeepCut.
        </p>
      </div>
    )
  }

  if (isSubscribed) {
    return (
      <div className="p-3 rounded-lg bg-deep-surface border border-deep-border">
        <p className="text-sm text-gray-300">
          You’ll get a notification when someone marks a shared watchlist movie as watched.
        </p>
        <button
          type="button"
          onClick={() => unsubscribe()}
          disabled={isLoading}
          className="mt-2 touch-target min-h-[44px] px-4 py-2 text-sm font-medium border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input disabled:opacity-50"
        >
          {isLoading ? 'Updating…' : 'Turn off notifications'}
        </button>
        {error && (
          <p className="mt-2 text-sm text-amber-400" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  }

  if (!canAsk && !isGranted) {
    return null
  }

  return (
    <div className="p-3 rounded-lg bg-deep-surface border border-deep-border">
      <p className="text-sm text-gray-300">
        Get notified when someone marks a movie as watched on the shared list.
      </p>
      <button
        type="button"
        onClick={() => subscribe()}
        disabled={isLoading}
        className="mt-2 touch-target min-h-[44px] px-4 py-2 text-sm font-medium bg-accent text-deep-bg rounded-lg hover:bg-accent-hover disabled:opacity-50"
      >
        {isLoading ? 'Enabling…' : 'Enable notifications'}
      </button>
      {error && (
        <p className="mt-2 text-sm text-amber-400" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
