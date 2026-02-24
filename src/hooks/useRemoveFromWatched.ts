import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { db } from '../services/db'
import { addToSyncQueue, isOnline } from '../utils/syncQueue'

export type RemoveFromWatchedPayload = { watchedRowId: string; movieId: string }

export function useRemoveFromWatched(userId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: RemoveFromWatchedPayload) => {
      const { watchedRowId } = payload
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
    onSuccess: (_data, payload) => {
      if (!userId) return
      const { watchedRowId, movieId } = payload
      const filterWatched = (data: unknown) =>
        Array.isArray(data) ? data.filter((w: { id: string }) => w.id !== watchedRowId) : data
      const filterRatings = (data: unknown) =>
        Array.isArray(data) ? data.filter((r: { movie_id: string }) => r.movie_id !== movieId) : data
      queryClient.setQueriesData({ queryKey: ['recentlyWatched'] }, filterWatched)
      queryClient.setQueriesData({ queryKey: ['recentlyWatchedAll'] }, filterWatched)
      queryClient.setQueryData(['profileWatched', userId], (data: unknown) => filterWatched(data))
      queryClient.setQueryData(['profileRatings', userId], (data: unknown) => filterRatings(data))
      queryClient.invalidateQueries({ queryKey: ['recentlyWatched', userId] })
      queryClient.invalidateQueries({ queryKey: ['recentlyWatchedAll'] })
      queryClient.invalidateQueries({ queryKey: ['profileWatched', userId] })
      queryClient.invalidateQueries({ queryKey: ['profileRatings', userId] })
      queryClient.invalidateQueries({ queryKey: ['watchedMovieRow', userId, movieId] })
    },
  })
}
