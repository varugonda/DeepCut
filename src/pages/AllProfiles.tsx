import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { useAuth } from '../hooks/useAuth'

interface ProfileRow {
  id: string
  display_name: string | null
  updated_at: string
}

export default function AllProfiles() {
  const { user } = useAuth()
  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ['allProfiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, updated_at')
        .order('display_name', { ascending: true, nullsFirst: false })
      if (error) throw error
      return (data ?? []) as ProfileRow[]
    },
  })

  const sortedProfiles = [...profiles].sort((a, b) => {
    if (user?.id && a.id === user.id) return -1
    if (user?.id && b.id === user.id) return 1
    const na = (a.display_name ?? '').trim().toLowerCase()
    const nb = (b.display_name ?? '').trim().toLowerCase()
    return na.localeCompare(nb)
  })

  if (isLoading) return <p className="text-deep-muted">Loading profiles…</p>

  return (
    <div>
      <h1 className="text-xl font-semibold mb-4 text-gray-100">Profiles</h1>
      <p className="text-sm text-deep-muted mb-4">
        View other users and their rated or watched movies.
      </p>
      <ul className="space-y-2">
        {sortedProfiles.map((profile) => {
          const isYou = profile.id === user?.id
          const label = profile.display_name?.trim() || 'No name'
          return (
            <li key={profile.id}>
              <Link
                to={isYou ? '/profile' : `/profile/${profile.id}`}
                className="flex items-center justify-between gap-2 touch-target min-h-[44px] px-4 py-3 bg-deep-surface border border-deep-border rounded-lg text-gray-100 hover:bg-deep-input active:bg-deep-input"
              >
                <span className="truncate">{label}</span>
                {isYou && (
                  <span className="text-sm text-deep-muted shrink-0">(you)</span>
                )}
                {!isYou && (
                  <span className="text-deep-muted shrink-0" aria-hidden>→</span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
      {sortedProfiles.length === 0 && (
        <p className="text-deep-muted">No profiles yet. Update your display name on My Profile to appear here.</p>
      )}
    </div>
  )
}
