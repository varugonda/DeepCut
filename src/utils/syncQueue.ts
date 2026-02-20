import { db, type SyncQueueItem } from '../services/db'
import { supabase } from '../services/supabase'

export async function addToSyncQueue(
  op: SyncQueueItem['op'],
  payload: Record<string, unknown>
): Promise<void> {
  await db.syncQueue.add({
    op,
    payload,
    created_at: new Date().toISOString(),
  })
}

export async function processSyncQueue(): Promise<void> {
  const items = await db.syncQueue.orderBy('created_at').toArray()
  for (const item of items) {
    try {
      if (item.op === 'shared_list_insert') {
        await supabase.from('shared_list').insert(item.payload)
      } else if (item.op === 'shared_list_delete') {
        await supabase.from('shared_list').delete().eq('id', item.payload.id)
      } else if (item.op === 'shared_list_update') {
        const { id, ...updates } = item.payload as { id: string; [key: string]: unknown }
        await supabase.from('shared_list').update(updates).eq('id', id)
      } else if (item.op === 'watched_movies_insert') {
        await supabase.from('watched_movies').insert(item.payload)
      } else if (item.op === 'watched_movies_delete') {
        await supabase.from('watched_movies').delete().eq('id', item.payload.id)
      } else if (item.op === 'ratings_upsert') {
        const { movie_id, user_id, rating } = item.payload as { movie_id: string; user_id: string; rating: number }
        await supabase.from('ratings').upsert(
          { movie_id, user_id, rating, rated_at: new Date().toISOString() },
          { onConflict: 'movie_id,user_id' }
        )
      }
      if (item.id != null) await db.syncQueue.delete(item.id)
    } catch {
      // Keep in queue for next sync
    }
  }
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine
}
