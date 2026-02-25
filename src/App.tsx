import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Home from './pages/Home'
import Profile from './pages/Profile'
import AllProfiles from './pages/AllProfiles'
import Ranked from './pages/Ranked'
import MovieDetail from './pages/MovieDetail'
import MyWatchlist from './pages/MyWatchlist'
import Auth from './pages/Auth'
import Layout from './components/Layout'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-8 text-center text-deep-muted">Loading...</div>
  if (!user) return <Navigate to="/auth" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Home />} />
        <Route path="profile" element={<Profile />} />
        <Route path="profile/:userId" element={<Profile />} />
        <Route path="profiles" element={<AllProfiles />} />
        <Route path="ranked" element={<Ranked />} />
        <Route path="watchlist" element={<MyWatchlist />} />
        <Route path="movie/:slug" element={<MovieDetail />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
