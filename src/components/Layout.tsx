import { Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useOfflineSync } from '../hooks/useOfflineSync'
import { useRealtimeSharedList } from '../hooks/useRealtime'

export default function Layout() {
  useOfflineSync()
  useRealtimeSharedList()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/auth')
  }

  return (
    <div className="min-h-screen bg-deep-bg min-h-[100dvh] flex flex-col">
      <nav
        className="bg-deep-surface border-b border-deep-border flex items-center justify-between gap-2 px-4 py-2"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
      >
        <Link
          to="/"
          className="flex items-center gap-2 font-semibold text-lg text-gray-100 touch-target py-2 -my-2 min-w-0"
        >
          <img src="/logo.png" alt="DeepCut" className="h-8 w-8 object-contain shrink-0" />
          <span className="truncate">DeepCut</span>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <Link
            to="/profile"
            className="touch-target inline-flex items-center justify-center px-3 py-2 text-deep-muted hover:text-gray-100 rounded-lg active:bg-deep-input"
          >
            My Profile
          </Link>
          <span className="hidden sm:inline text-sm text-deep-muted truncate max-w-[120px]">
            {user?.user_metadata?.display_name || user?.email}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="touch-target inline-flex items-center justify-center px-3 py-2 text-deep-muted hover:text-gray-100 rounded-lg active:bg-deep-input text-sm"
          >
            Sign out
          </button>
        </div>
      </nav>
      <main
        className="flex-1 w-full max-w-4xl mx-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <Outlet />
      </main>
    </div>
  )
}
