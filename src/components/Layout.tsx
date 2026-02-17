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
    <div className="min-h-screen bg-gray-900">
      <nav className="bg-gray-800 border-b border-gray-700 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="font-semibold text-lg text-gray-100">
            DeepCut
          </Link>
          <Link to="/" className="text-gray-400 hover:text-gray-100">
            Home
          </Link>
          <Link to="/profile" className="text-gray-400 hover:text-gray-100">
            My Profile
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">{user?.email}</span>
          <button
            onClick={handleSignOut}
            className="text-sm text-red-400 hover:text-red-300"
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
