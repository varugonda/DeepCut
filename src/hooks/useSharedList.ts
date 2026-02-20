import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { ensureMovie } from '../services/tmdb'
import { addToSyncQueue } from '../utils/syncQueue'
import { cacheSharedList } from '../services/offlineSync'
import { db } from '../services/db'
import { isOnline } from '../utils/syncQueue'

interface SharedListEntry {
  id: string
  movie_id: string
  added_by: string
  added_at: string
  position: number
  movies: { id: string; title: string; poster_path: string | null; runtime: number | null } | null
}

async function fetchSharedList(): Promise<SharedListEntry[]> {
  const { data, error } = await supabase
    .from('shared_list')
    .select('id, movie_id, added_by, added_at, position, movies(id, title, poster_path, runtime)')
    .order('position')
  if (error) throw error
  return (data ?? []) as unknown as SharedListEntry[]
}

export function useSharedList() {
  const queryClient = useQueryClient()
  const { data: list = [], isLoading } = useQuery({
    queryKey: ['sharedList'],
    queryFn: fetchSharedList,
  })

  const addMutation = useMutation({
    mutationFn: async ({ tmdbId, userId }: { tmdbId: number; userId: string }) => {
      const movie = await ensureMovie(tmdbId)
      if (!movie) throw new Error('Movie not found')
      const count = list.length
      if (count >= 7) throw new Error('Shared list is full (max 7 items). Mark a movie as watched to add more.')
      if (isOnline()) {
        const { data, error } = await supabase
          .from('shared_list')
          .insert({
            movie_id: movie.id,
            added_by: userId,
            position: count,
          })
          .select()
          .single()
        if (error) throw error
        await cacheSharedList([...(list as SharedListEntry[]), data].map((x) => ({
          id: x.id,
          movie_id: x.movie_id,
          added_by: x.added_by,
          added_at: x.added_at ?? new Date().toISOString(),
          position: (x as { position?: number }).position ?? 0,
        })))
        return data
      } else {
        await addToSyncQueue('shared_list_insert', {
          movie_id: movie.id,
          added_by: userId,
          position: count,
        })
        return { id: '', movie_id: movie.id, added_by: userId, added_at: new Date().toISOString(), position: count }
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sharedList'] }),
  })

  const removeAsWatchedMutation = useMutation({
    mutationFn: async ({ listId, movieId, userId }: { listId: string; movieId: string; userId: string }) => {
      if (isOnline()) {
        const { error } = await supabase.from('watched_movies').insert({ movie_id: movieId, user_id: userId })
        if (error) throw error
        await supabase.from('shared_list').delete().eq('id', listId)
        const newList = list.filter((x) => x.id !== listId)
        await cacheSharedList(newList.map((x) => ({
          id: x.id,
          movie_id: x.movie_id,
          added_by: x.added_by,
          added_at: x.added_at,
          position: x.position,
        })))
      } else {
        await addToSyncQueue('watched_movies_insert', { movie_id: movieId, user_id: userId })
        await addToSyncQueue('shared_list_delete', { id: listId })
        await db.sharedList.delete(listId)
      }
    },
    onSuccess: (_data, variables) => {
      const uid = variables?.userId
      queryClient.invalidateQueries({ queryKey: ['sharedList'] })
      queryClient.invalidateQueries({ queryKey: ['watchedMovies'] })
      if (uid) {
        queryClient.invalidateQueries({ queryKey: ['recentlyWatched', uid] })
        queryClient.invalidateQueries({ queryKey: ['profileWatched', uid] })
      }
    },
  })

  const removeFromListMutation = useMutation({
    mutationFn: async (listId: string) => {
      if (isOnline()) {
        await supabase.from('shared_list').delete().eq('id', listId)
        const newList = list.filter((x) => x.id !== listId)
        await cacheSharedList(newList.map((x) => ({
          id: x.id,
          movie_id: x.movie_id,
          added_by: x.added_by,
          added_at: x.added_at,
          position: x.position,
        })))
      } else {
        await addToSyncQueue('shared_list_delete', { id: listId })
        await db.sharedList.delete(listId)
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sharedList'] }),
  })

  return {
    list,
    isLoading,
    add: addMutation.mutateAsync,
    addError: addMutation.error,
    removeAsWatched: removeAsWatchedMutation.mutateAsync,
    removeFromList: removeFromListMutation.mutateAsync,
    isFull: list.length >= 7,
  }
}
