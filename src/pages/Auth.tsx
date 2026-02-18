import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function Auth() {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (isSignUp) {
        await signUp(email, password)
        setError(null)
        setPassword('')
        setIsSignUp(false)
        alert('Check your email to confirm your account.')
      } else {
        await signIn(email, password)
        navigate('/')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
        className="min-h-screen min-h-[100dvh] flex items-center justify-center bg-deep-bg p-4"
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
      <div className="w-full max-w-sm bg-deep-surface rounded-lg shadow-xl border border-deep-border p-6">
        <h1 className="text-xl font-semibold text-center mb-4 text-gray-100">
          {isSignUp ? 'Create account' : 'Sign in'}
        </h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-300">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 block w-full rounded border border-deep-border bg-deep-input text-gray-100 px-3 py-3 text-base placeholder-deep-muted touch-target min-h-[44px]"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-300">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="mt-1 block w-full rounded border border-deep-border bg-deep-input text-gray-100 px-3 py-3 text-base placeholder-deep-muted touch-target min-h-[44px]"
            />
          </div>
          {error && (
            <p className="text-sm text-amber-400">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full touch-target min-h-[48px] py-3 px-4 bg-accent text-deep-bg rounded-lg hover:bg-accent-hover active:bg-accent-hover disabled:opacity-50 font-medium"
          >
            {loading ? 'Please wait...' : isSignUp ? 'Sign up' : 'Sign in'}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setIsSignUp((v) => !v)
            setError(null)
          }}
          className="mt-4 w-full touch-target min-h-[44px] flex items-center justify-center text-sm text-deep-muted hover:text-gray-100"
        >
          {isSignUp ? 'Already have an account? Sign in' : 'Need an account? Sign up'}
        </button>
      </div>
    </div>
  )
}
