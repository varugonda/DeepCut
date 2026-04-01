import { usePushNotifications } from '../hooks/usePushNotifications'

type PushNotificationCardProps = {
  userId: string | null
  /** Omit from home once subscribed; waits for subscription check so subscribed users do not briefly see “Enable”. */
  suppressWhenSubscribed?: boolean
  /** Narrow layout for the subscribed state (e.g. profile settings). */
  compactSubscribed?: boolean
}

/**
 * Shared watchlist: notify when someone marks a movie as watched (via service worker + Edge Function).
 */
export default function PushNotificationCard({
  userId,
  suppressWhenSubscribed = false,
  compactSubscribed = false,
}: PushNotificationCardProps) {
  const {
    permission,
    isSupported,
    isSubscribed,
    pushStateReady,
    canAsk,
    isGranted,
    subscribe,
    unsubscribe,
    isLoading,
    error,
  } = usePushNotifications(userId)

  if (!userId) return null

  if (suppressWhenSubscribed) {
    if (!pushStateReady) return null
    if (isSubscribed) return null
  }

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
    const turnOffBtn = (
      <button
        type="button"
        onClick={() => unsubscribe()}
        disabled={isLoading}
        className="touch-target min-h-[44px] px-4 py-2 text-sm font-medium border border-deep-border text-gray-300 rounded-lg hover:bg-deep-input active:bg-deep-input disabled:opacity-50 shrink-0"
      >
        {isLoading ? 'Updating…' : 'Turn off notifications'}
      </button>
    )
    if (compactSubscribed) {
      return (
        <div className="p-3 rounded-lg bg-deep-surface border border-deep-border space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-300">
              Shared watchlist alerts are on. You’ll get a notification when someone marks a movie as watched.
            </p>
            {turnOffBtn}
          </div>
          {error && (
            <p className="text-sm text-amber-400" role="alert">
              {error}
            </p>
          )}
        </div>
      )
    }
    return (
      <div className="p-3 rounded-lg bg-deep-surface border border-deep-border">
        <p className="text-sm text-gray-300">
          You’ll get a notification when someone marks a shared watchlist movie as watched.
        </p>
        <div className="mt-2">{turnOffBtn}</div>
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
