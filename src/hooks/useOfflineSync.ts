import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { syncWhenOnline } from '../services/offlineSync'
import { isOnline } from '../utils/syncQueue'

export function useOfflineSync() {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!isOnline()) return

    const runSync = async () => {
      await syncWhenOnline()
      queryClient.invalidateQueries({ queryKey: ['sharedList'] })
      queryClient.invalidateQueries({ queryKey: ['profileRatings'] })
      queryClient.invalidateQueries({ queryKey: ['profileWatched'] })
      queryClient.invalidateQueries({ queryKey: ['recentlyWatched'] })
    }

    runSync()
  }, [queryClient])

  useEffect(() => {
    const handleOnline = async () => {
      await syncWhenOnline()
      queryClient.invalidateQueries({ queryKey: ['sharedList'] })
      queryClient.invalidateQueries({ queryKey: ['profileRatings'] })
      queryClient.invalidateQueries({ queryKey: ['profileWatched'] })
      queryClient.invalidateQueries({ queryKey: ['recentlyWatched'] })
    }

    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [queryClient])
}
