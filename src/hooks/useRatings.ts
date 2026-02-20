import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { addToSyncQueue } from '../utils/syncQueue'
import { isOnline } from '../utils/syncQueue'
import { clampRating } from '../constants/ratings'

async function fetchAverageRating(movieId: string): Promise<number | null> {
  const { data, error } = await supabase.rpc('get_average_rating', { p_movie_id: movieId })
  if (error || data == null) return null
  return Number(data)
}

export function useAverageRating(movieId: string | null) {
  return useQuery({
    queryKey: ['averageRating', movieId],
    queryFn: () => fetchAverageRating(movieId!),
    enabled: !!movieId,
  })
}

export function useUserRating(movieId: string | null, userId: string | null) {
  return useQuery({
    queryKey: ['userRating', movieId, userId],
    queryFn: async () => {
      if (!movieId || !userId) return null
      const { data } = await supabase
        .from('ratings')
        .select('id, rating, rated_at')
        .eq('movie_id', movieId)
        .eq('user_id', userId)
        .single()
      return data
    },
    enabled: !!movieId && !!userId,
  })
}

export function useUpsertRating(movieId: string, userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (rating: number) => {
      const value = clampRating(rating)
      if (isOnline()) {
        const { error } = await supabase.from('ratings').upsert(
          { movie_id: movieId, user_id: userId, rating: value, rated_at: new Date().toISOString() },
          { onConflict: 'movie_id,user_id' }
        )
        if (error) throw error
      } else {
        await addToSyncQueue('ratings_upsert', {
          movie_id: movieId,
          user_id: userId,
          rating: value,
        })
      }
      return value
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userRating', movieId, userId] })
      queryClient.invalidateQueries({ queryKey: ['averageRating', movieId] })
    },
  })
}

export function useRemoveRating(userId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (movieId: string) => {
      if (!userId) throw new Error('Not authenticated')
      if (!isOnline()) throw new Error('Remove rating is only available when online')
      const { error } = await supabase
        .from('ratings')
        .delete()
        .eq('movie_id', movieId)
        .eq('user_id', userId)
      if (error) throw error
      return movieId
    },
    onSuccess: (movieId) => {
      if (!userId) return
      queryClient.invalidateQueries({ queryKey: ['userRating', movieId, userId] })
      queryClient.invalidateQueries({ queryKey: ['averageRating', movieId] })
      queryClient.setQueryData(['profileRatings', userId], (data: unknown) =>
        Array.isArray(data) ? (data as { movie_id: string }[]).filter((r) => r.movie_id !== movieId) : data
      )
      queryClient.invalidateQueries({ queryKey: ['profileRatings', userId] })
    },
  })
}
