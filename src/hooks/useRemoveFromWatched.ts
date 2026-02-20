import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { db } from '../services/db'
import { addToSyncQueue, isOnline } from '../utils/syncQueue'

export function useRemoveFromWatched(userId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (watchedRowId: string) => {
      if (isOnline()) {
        const { error } = await supabase
          .from('watched_movies')
          .delete()
          .eq('id', watchedRowId)
        if (error) throw error
      } else {
        await addToSyncQueue('watched_movies_delete', { id: watchedRowId })
        await db.watchedMovies.delete(watchedRowId)
      }
    },
    onSuccess: (_data, watchedRowId) => {
      if (!userId) return
      const filterOut = (data: unknown) =>
        Array.isArray(data) ? data.filter((w: { id: string }) => w.id !== watchedRowId) : data
      queryClient.setQueriesData({ queryKey: ['recentlyWatched'] }, filterOut)
      queryClient.setQueryData(['profileWatched', userId], (data: unknown) => filterOut(data))
      queryClient.invalidateQueries({ queryKey: ['recentlyWatched', userId] })
      queryClient.invalidateQueries({ queryKey: ['profileWatched', userId] })
      queryClient.invalidateQueries({ queryKey: ['profileRatings', userId] })
    },
  })
}
