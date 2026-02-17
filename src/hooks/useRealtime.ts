import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'

export function useRealtimeSharedList() {
  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel('shared_list_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_list' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['sharedList'] })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'watched_movies' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['sharedList'] })
          queryClient.invalidateQueries({ queryKey: ['profileWatched'] })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ratings' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['averageRating'] })
          queryClient.invalidateQueries({ queryKey: ['userRating'] })
          queryClient.invalidateQueries({ queryKey: ['profileRatings'] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [queryClient])
}
