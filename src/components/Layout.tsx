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
    <div className="min-h-screen bg-deep-bg">
      <nav className="bg-deep-surface border-b border-deep-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg text-gray-100">
            <img src="/logo.png" alt="DeepCut" className="h-8 w-8 object-contain" />
            DeepCut
          </Link>
          <Link to="/" className="text-deep-muted hover:text-gray-100">
            Home
          </Link>
          <Link to="/profile" className="text-deep-muted hover:text-gray-100">
            My Profile
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-deep-muted">{user?.email}</span>
          <button
            onClick={handleSignOut}
            className="text-sm text-deep-muted hover:text-gray-100"
          >
            Sign out
          </button>
        </div>
      </nav>
      <main className="max-w-4xl mx-auto p-4">
        <Outlet />
      </main>
    </div>
  )
}
