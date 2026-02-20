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

/**
 * Path for the movie detail page: /movie/:id/:titleSlug (titleSlug optional for backwards compatibility).
 */
export function movieDetailPath(movieId: string, title?: string | null): string {
  const base = `/movie/${movieId}`
  if (title) return `${base}/${slugifyTitle(title)}`
  return base
}
