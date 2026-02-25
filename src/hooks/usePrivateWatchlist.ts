import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { ensureMovie } from '../services/tmdb'

interface PrivateWatchlistEntry {
  id: string
  movie_id: string
  user_id: string
  position: number
  added_at: string
  movies: {
    id: string
    tmdb_id: number
    title: string
    poster_path: string | null
    runtime: number | null
  } | null
}

async function fetchPrivateWatchlist(userId: string): Promise<PrivateWatchlistEntry[]> {
  const { data, error } = await supabase
    .from('private_watchlist')
    .select('id, movie_id, user_id, position, added_at, movies(id, tmdb_id, title, poster_path, runtime)')
    .eq('user_id', userId)
    .order('position')
  if (error) throw error
  return (data ?? []) as unknown as PrivateWatchlistEntry[]
}

export function usePrivateWatchlist(userId: string | null) {
  const queryClient = useQueryClient()
  const { data: list = [], isLoading } = useQuery({
    queryKey: ['privateWatchlist', userId],
    queryFn: () => fetchPrivateWatchlist(userId!),
    enabled: !!userId,
  })

  const addMutation = useMutation({
    mutationFn: async ({ tmdbId, userId }: { tmdbId: number; userId: string }) => {
      const movie = await ensureMovie(tmdbId)
      if (!movie) throw new Error('Movie not found')
      const count = list.length
      if (isOnline()) {
        const { data, error } = await supabase
          .from('private_watchlist')
          .insert({
            user_id: userId,
            movie_id: movie.id,
            position: count,
          })
          .select()
          .single()
        if (error) throw error
        return data
      }
      throw new Error('Private watchlist requires an internet connection')
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['privateWatchlist', userId ?? ''] }),
  })

  const removeAsWatchedMutation = useMutation({
    mutationFn: async ({ listId, movieId, userId }: { listId: string; movieId: string; userId: string }) => {
      const { error: insertError } = await supabase
        .from('watched_movies')
        .insert({ movie_id: movieId, user_id: userId })
      if (insertError) throw insertError
      const { error: deleteError } = await supabase.from('private_watchlist').delete().eq('id', listId)
      if (deleteError) throw deleteError
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['privateWatchlist', variables?.userId ?? ''] })
      queryClient.invalidateQueries({ queryKey: ['sharedList'] })
      queryClient.invalidateQueries({ queryKey: ['recentlyWatchedAll'] })
      if (variables?.userId) {
        queryClient.invalidateQueries({ queryKey: ['profileWatched', variables.userId] })
      }
    },
  })

  const removeFromListMutation = useMutation({
    mutationFn: async (listId: string) => {
      const { error } = await supabase.from('private_watchlist').delete().eq('id', listId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['privateWatchlist', userId ?? ''] }),
  })

  const reorderMutation = useMutation({
    mutationFn: async ({ fromIndex, toIndex }: { fromIndex: number; toIndex: number }) => {
      if (fromIndex === toIndex) return
      const sortedList = [...list].sort((a, b) => a.position - b.position)
      const [movedItem] = sortedList.splice(fromIndex, 1)
      sortedList.splice(toIndex, 0, movedItem)
      const updates = sortedList.map((item, idx) => ({ id: item.id, position: idx }))
      const promises = updates.map(({ id, position }) =>
        supabase.from('private_watchlist').update({ position }).eq('id', id)
      )
      const results = await Promise.all(promises)
      const err = results.find((r) => r.error)
      if (err?.error) throw err.error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['privateWatchlist', userId ?? ''] }),
  })

  return {
    list,
    isLoading,
    add: addMutation.mutateAsync,
    addError: addMutation.error,
    removeAsWatched: removeAsWatchedMutation.mutateAsync,
    removeFromList: removeFromListMutation.mutateAsync,
    reorder: reorderMutation.mutateAsync,
  }
}

function isOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine
}
