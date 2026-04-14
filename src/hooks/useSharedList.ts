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

const AUTO_REMOVE_AFTER_DAYS = 60
const DAY_MS = 24 * 60 * 60 * 1000

function getAgeInDays(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS)
}

async function fetchSharedList(): Promise<SharedListEntry[]> {
  const { data, error } = await supabase
    .from('shared_list')
    .select('id, movie_id, added_by, added_at, position, movies(id, title, poster_path, runtime)')
    .order('position')
  if (error) throw error
  const rows = (data ?? []) as unknown as SharedListEntry[]

  // Auto-expire stale shared list items after 60 days.
  const expiredIds = rows
    .filter((row) => getAgeInDays(row.added_at) >= AUTO_REMOVE_AFTER_DAYS)
    .map((row) => row.id)

  if (expiredIds.length > 0) {
    const { error: deleteError } = await supabase.from('shared_list').delete().in('id', expiredIds)
    if (deleteError) throw deleteError
    return rows.filter((row) => !expiredIds.includes(row.id))
  }

  return rows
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
    mutationFn: async ({
      listId,
      movieId,
      userId,
      movieTitle,
    }: {
      listId: string
      movieId: string
      userId: string
      movieTitle?: string
    }) => {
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
        return { movieTitle }
      } else {
        await addToSyncQueue('watched_movies_insert', { movie_id: movieId, user_id: userId })
        await addToSyncQueue('shared_list_delete', { id: listId })
        await db.sharedList.delete(listId)
      }
    },
    onSuccess: async (_data, variables) => {
      const uid = variables?.userId
      queryClient.invalidateQueries({ queryKey: ['sharedList'] })
      queryClient.invalidateQueries({ queryKey: ['addQueue'] })
      queryClient.invalidateQueries({ queryKey: ['watchedMovies'] })
      if (uid) {
        queryClient.invalidateQueries({ queryKey: ['recentlyWatched', uid] })
        queryClient.invalidateQueries({ queryKey: ['profileWatched', uid] })
      }
      const movieTitle = variables?.movieTitle ?? (_data as { movieTitle?: string } | undefined)?.movieTitle
      if (movieTitle && uid) {
        const url = `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1/send-push-new-watched`
        try {
          await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''}`,
            },
            body: JSON.stringify({ movieTitle, userIdWhoWatched: uid }),
          })
        } catch {
          // Best-effort: don't block UI if push service fails
        }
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

  const reorderMutation = useMutation({
    mutationFn: async ({ fromIndex, toIndex }: { fromIndex: number; toIndex: number }) => {
      if (fromIndex === toIndex) return
      const sortedList = [...list].sort((a, b) => a.position - b.position)
      const [movedItem] = sortedList.splice(fromIndex, 1)
      sortedList.splice(toIndex, 0, movedItem)
      
      // Update positions for all items that changed
      const updates = sortedList.map((item, idx) => ({
        id: item.id,
        position: idx,
      }))

      if (isOnline()) {
        // Batch update positions
        const promises = updates.map(({ id, position }) =>
          supabase.from('shared_list').update({ position }).eq('id', id).select('id, position')
        )
        const results = await Promise.all(promises)
        const errors = results.filter(r => r.error)
        if (errors.length > 0) {
          throw new Error(`Failed to update ${errors.length} items: ${errors.map(e => e.error?.message).join(', ')}`)
        }
        // Verify all updates succeeded (each should return 1 row)
        const failedUpdates = results.filter((r) => !r.error && (!r.data || r.data.length === 0))
        if (failedUpdates.length > 0) {
          throw new Error(`Failed to update ${failedUpdates.length} items: RLS policy may be blocking updates. Please ensure migration 20240216000006_shared_list_update.sql has been applied.`)
        }
        await cacheSharedList(sortedList.map((x, idx) => ({
          id: x.id,
          movie_id: x.movie_id,
          added_by: x.added_by,
          added_at: x.added_at,
          position: idx,
        })))
      } else {
        // Queue updates for offline
        for (const { id, position } of updates) {
          await addToSyncQueue('shared_list_update', { id, position })
        }
        // Update local DB
        for (const { id, position } of updates) {
          await db.sharedList.update(id, { position })
        }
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
    reorder: reorderMutation.mutateAsync,
    isFull: list.length >= 7,
  }
}
