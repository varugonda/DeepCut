import { useState, useRef, useEffect } from 'react'
import { Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useOfflineSync } from '../hooks/useOfflineSync'
import { useRealtimeSharedList } from '../hooks/useRealtime'

export default function Layout() {
  useOfflineSync()
  useRealtimeSharedList()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [menuOpen])

  const handleSignOut = async () => {
    setMenuOpen(false)
    await signOut()
    navigate('/auth')
  }

  const linkClass = 'touch-target inline-flex items-center justify-center px-3 py-2 text-deep-muted hover:text-gray-100 rounded-lg active:bg-deep-input'
  const linkClassMobile = 'touch-target min-h-[44px] w-full text-left px-4 py-3 text-deep-muted hover:text-gray-100 hover:bg-deep-input rounded-none first:rounded-t-lg last:rounded-b-lg'

  const navLinks = (
    <>
      <Link to="/" className={linkClass} onClick={() => setMenuOpen(false)}>
        Shared list
      </Link>
      <Link to="/watchlist" className={linkClass} onClick={() => setMenuOpen(false)}>
        My Watchlist
      </Link>
      <Link to="/ranked" className={linkClass} onClick={() => setMenuOpen(false)}>
        Ranked
      </Link>
      <Link to="/profile" className={linkClass} onClick={() => setMenuOpen(false)}>
        My Profile
      </Link>
      <Link to="/profiles" className={linkClass} onClick={() => setMenuOpen(false)}>
        Profiles
      </Link>
    </>
  )

  const navLinksMobile = (
    <>
      <Link to="/" className={linkClassMobile} onClick={() => setMenuOpen(false)}>
        Shared list
      </Link>
      <Link to="/watchlist" className={linkClassMobile} onClick={() => setMenuOpen(false)}>
        My Watchlist
      </Link>
      <Link to="/ranked" className={linkClassMobile} onClick={() => setMenuOpen(false)}>
        Ranked
      </Link>
      <Link to="/profile" className={linkClassMobile} onClick={() => setMenuOpen(false)}>
        My Profile
      </Link>
      <Link to="/profiles" className={linkClassMobile} onClick={() => setMenuOpen(false)}>
        Profiles
      </Link>
    </>
  )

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
        <div className="flex items-center gap-1 shrink-0" ref={menuRef}>
          {/* Desktop: inline links */}
          <div className="hidden sm:flex items-center gap-1">
            {navLinks}
            <span className="text-sm text-deep-muted truncate max-w-[120px]">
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
          {/* Mobile: dropdown */}
          <div className="sm:hidden relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="touch-target min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-deep-muted hover:text-gray-100 active:bg-deep-input"
              aria-expanded={menuOpen}
              aria-haspopup="true"
              aria-label="Open menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            {menuOpen && (
              <div
                className="absolute right-0 top-full mt-1 py-1 min-w-[200px] bg-deep-surface border border-deep-border rounded-lg shadow-lg z-50 flex flex-col"
                role="menu"
              >
                {navLinksMobile}
                <div className="border-t border-deep-border" />
                <div className="px-4 py-2 text-sm text-deep-muted truncate">
                  {user?.user_metadata?.display_name || user?.email}
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="touch-target min-h-[44px] w-full text-left px-4 py-3 text-deep-muted hover:text-gray-100 hover:bg-deep-input text-sm rounded-b-lg"
                  role="menuitem"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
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
