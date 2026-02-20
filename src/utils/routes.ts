/**
 * URL slug from movie title for readable movie detail URLs.
 * e.g. "The Dark Knight" -> "the-dark-knight"
 */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'movie'
}

/** Build slug for movie URL: title-slug--tmdb_id (unique, no uuid in URL). */
export function movieSlug(title: string, tmdbId: number): string {
  return `${slugifyTitle(title)}--${tmdbId}`
}

/**
 * Path for the movie detail page: /movie/:slug (slug = title--tmdb_id, no uuid).
 */
export function movieDetailPath(title: string, tmdbId: number): string {
  return `/movie/${movieSlug(title, tmdbId)}`
}

/** Parse movie slug to tmdb_id; returns null if invalid. */
export function parseMovieSlug(slug: string): number | null {
  const last = slug.lastIndexOf('--')
  if (last === -1) return null
  const num = parseInt(slug.slice(last + 2), 10)
  return Number.isNaN(num) ? null : num
}
