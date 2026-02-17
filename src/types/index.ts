export interface Movie {
  id: string
  tmdb_id: number
  title: string
  poster_path: string | null
  overview: string | null
  release_date: string | null
  /** Runtime in minutes */
  runtime: number | null
  cast_members: CastMember[]
  metadata: Record<string, unknown>
  created_at?: string
}

export interface CastMember {
  id?: number
  name: string
  character?: string
  profile_path?: string | null
}

/** User rating: 1–10 in 0.5 increments */
export type RatingValue = number

export interface Rating {
  id: string
  movie_id: string
  user_id: string
  rating: RatingValue
  rated_at: string
}
