#!/usr/bin/env node
/**
 * Look up real TMDB IDs and full metadata for the seed_ranked_movies list.
 * Run from project root: node scripts/lookup-tmdb-ids.mjs
 * Requires VITE_TMDB_API_KEY in .env (or env).
 *
 * Output: INSERT INTO movies with tmdb_id, title, poster_path, overview, release_date,
 *         runtime, cast_members, metadata; plus find-replace map for ratings.
 */

import { readFileSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

function loadEnv() {
  const path = join(root, '.env')
  if (!existsSync(path)) return
  const content = readFileSync(path, 'utf8')
  for (const line of content.split('\n')) {
    const m = line.match(/^\s*VITE_TMDB_API_KEY\s*=\s*(.+)/)
    if (m) return m[1].replace(/^["']|["']$/g, '').trim()
  }
}

const apiKey = process.env.VITE_TMDB_API_KEY || loadEnv()
if (!apiKey) {
  console.error('Missing VITE_TMDB_API_KEY. Set it in .env or env.')
  process.exit(1)
}

// Same order as seed_ranked_movies.sql; year helps TMDB return the right film
const MOVIES = [
  { title: 'Zathura', year: 2005 },
  { title: 'Materialists' },
  { title: 'Nobody', year: 2021 },
  { title: 'War of the worlds', year: 2025 },
  { title: 'Superman', year: 2025 },
  { title: 'Spaceballs', year: 1987 },
  { title: 'KPop Demon Hunters', year: 2024 },
  { title: 'About Time', year: 2013 },
  { title: 'Benchwarmers', year: 2006 },
  { title: 'Sinners' },
  { title: 'Tremors', year: 1990 },
  { title: 'Baahubali', year: 2015 },
  { title: 'Baahubali 2', year: 2017 },
  { title: 'Starship troopers', year: 1997 },
  { title: 'Chronicle', year: 2012 },
  { title: 'Knives out: wake up dead man', year: 2025 },
  { title: 'Crank', year: 2006 },
  { title: 'Zootopia', year: 2016 },
  { title: 'Meet the Robinsons', year: 2007 },
  { title: 'The Batman', year: 2022 },
  { title: 'Yankee Zulu', year: 2024 },
  { title: 'Good will hunting', year: 1997 },
  { title: 'Catwoman', year: 2004 },
  { title: 'The big short', year: 2015 },
  { title: 'The Mask', year: 1994 },
  { title: 'One battle after another', year: 2024 },
]

function sqlStr(val) {
  if (val == null || val === '') return 'NULL'
  return "'" + String(val).replace(/'/g, "''") + "'"
}

function sqlDate(val) {
  if (!val) return 'NULL'
  const d = val.match(/^\d{4}-\d{2}-\d{2}/)
  return d ? `'${d[0]}'::date` : 'NULL'
}

function sqlJsonb(obj) {
  const s = JSON.stringify(obj ?? {}).replace(/'/g, "''")
  return `'${s}'::jsonb`
}

async function searchMovie(title, year) {
  const url = new URL('https://api.themoviedb.org/3/search/movie')
  url.searchParams.set('api_key', apiKey)
  url.searchParams.set('query', title)
  if (year) url.searchParams.set('year', year)
  const res = await fetch(url.toString())
  if (!res.ok) throw new Error(`TMDB search failed: ${res.status}`)
  const data = await res.json()
  const first = data.results?.[0]
  return first ? { id: first.id, title: first.title } : null
}

async function getMovieDetails(tmdbId) {
  const res = await fetch(
    `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${apiKey}`
  )
  if (!res.ok) return null
  return res.json()
}

async function getMovieCredits(tmdbId) {
  const res = await fetch(
    `https://api.themoviedb.org/3/movie/${tmdbId}/credits?api_key=${apiKey}`
  )
  if (!res.ok) return null
  const data = await res.json()
  return (data.cast ?? []).slice(0, 10).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character,
    profile_path: c.profile_path,
  }))
}

async function main() {
  const results = []
  for (let i = 0; i < MOVIES.length; i++) {
    const { title, year } = MOVIES[i]
    const match = await searchMovie(title, year)
    const placeholderId = -(i + 1)
    if (!match) {
      results.push({ placeholderId, tmdbId: null, title, row: null })
      await new Promise((r) => setTimeout(r, 250))
      continue
    }
    const [details, cast] = await Promise.all([
      getMovieDetails(match.id),
      getMovieCredits(match.id),
    ])
    await new Promise((r) => setTimeout(r, 250))
    if (!details) {
      results.push({ placeholderId, tmdbId: match.id, title: match.title, row: null })
      continue
    }
    const row = {
      tmdb_id: details.id,
      title: details.title,
      poster_path: details.poster_path ?? null,
      overview: details.overview ?? null,
      release_date: details.release_date || null,
      runtime: details.runtime ?? null,
      cast_members: cast ?? [],
      metadata: {
        tagline: details.tagline ?? null,
        vote_average: details.vote_average ?? null,
      },
    }
    results.push({ placeholderId, tmdbId: match.id, title: match.title, row })
  }

  console.log('-- Replace the INSERT INTO movies in seed_ranked_movies.sql with:\n')
  console.log(
    'INSERT INTO movies (tmdb_id, title, poster_path, overview, release_date, runtime, cast_members, metadata) VALUES'
  )
  const values = results.map((r) => {
    if (!r.row) {
      const id = r.tmdbId ?? -(results.indexOf(r) + 1)
      return `  (${id}, ${sqlStr(r.title)}, NULL, NULL, NULL, NULL, '[]'::jsonb, '{}'::jsonb)`
    }
    const row = r.row
    return [
      `  (${row.tmdb_id}, ${sqlStr(row.title)}, ${sqlStr(row.poster_path)}, ${sqlStr(row.overview)}, ${sqlDate(row.release_date)}, ${row.runtime ?? 'NULL'}, ${sqlJsonb(row.cast_members)}, ${sqlJsonb(row.metadata)})`,
    ].join('')
  })
  console.log(values.join(',\n') + '\nON CONFLICT (tmdb_id) DO UPDATE SET\n  title = EXCLUDED.title,\n  poster_path = EXCLUDED.poster_path,\n  overview = EXCLUDED.overview,\n  release_date = EXCLUDED.release_date,\n  runtime = EXCLUDED.runtime,\n  cast_members = EXCLUDED.cast_members,\n  metadata = EXCLUDED.metadata;\n')

  console.log('-- Then in the ratings INSERT, replace placeholder tmdb_id with real ID:')
  results.forEach((r) => {
    if (r.tmdbId) console.log(`--   m.tmdb_id = ${r.placeholderId}  →  m.tmdb_id = ${r.tmdbId}`)
  })
  const missing = results.filter((r) => !r.tmdbId)
  if (missing.length) {
    console.log('\n-- No TMDB match (fix manually or keep placeholder):')
    missing.forEach((r) => console.log(`--   ${r.placeholderId}: ${r.title}`))
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
