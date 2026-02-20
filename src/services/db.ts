import Dexie, { type Table } from 'dexie'
import type { Movie } from '../types'

export interface SharedListItem {
  id: string
  movie_id: string
  added_by: string
  added_at: string
  position: number
}

export interface WatchedMovieRecord {
  id: string
  movie_id: string
  user_id: string
  watched_at: string
}

export interface RatingRecord {
  id: string
  movie_id: string
  user_id: string
  rating: number
  rated_at: string
}

export interface SyncQueueItem {
  id?: number
  op: 'shared_list_insert' | 'shared_list_delete' | 'shared_list_update' | 'watched_movies_insert' | 'watched_movies_delete' | 'ratings_upsert'
  payload: Record<string, unknown>
  created_at: string
}

export class AppDB extends Dexie {
  movies!: Table<Movie, string>
  sharedList!: Table<SharedListItem, string>
  watchedMovies!: Table<WatchedMovieRecord, string>
  ratings!: Table<RatingRecord, string>
  syncQueue!: Table<SyncQueueItem, number>

  constructor() {
    super('DeepCutDB')
    this.version(1).stores({
      movies: 'id, tmdb_id',
      sharedList: 'id, movie_id',
      watchedMovies: 'id, movie_id, user_id',
      ratings: 'id, movie_id, user_id',
      syncQueue: '++id, created_at',
    })
  }
}

export const db = new AppDB()
