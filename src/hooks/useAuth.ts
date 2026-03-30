import { useState, useEffect } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase } from '../services/supabase'

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  const signUp = async (email: string, password: string) => {
    const emailRedirectTo = `${window.location.origin}/auth`
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo },
    })
    if (error) throw error
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const updateDisplayName = async (displayName: string) => {
    const value = displayName.trim() || null
    const { error } = await supabase.auth.updateUser({
      data: { display_name: value },
    })
    if (error) throw error
    const uid = (await supabase.auth.getUser()).data.user?.id
    if (uid) {
      await supabase.from('profiles').upsert(
        { id: uid, display_name: value, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      )
    }
  }

  return { user, loading, signIn, signUp, signOut, updateDisplayName }
}
