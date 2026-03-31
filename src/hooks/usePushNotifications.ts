import { useState, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../services/supabase'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? ''

/** VAPID key bytes on a plain ArrayBuffer (PushManager rejects SharedArrayBuffer-typed views in TS DOM typings). */
function urlBase64ToApplicationServerKey(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64)
  const buf = new ArrayBuffer(raw.length)
  const out = new Uint8Array(buf)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function usePushNotifications(userId: string | null) {
  const queryClient = useQueryClient()
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isSupported, setIsSupported] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPermission(typeof Notification !== 'undefined' ? Notification.permission : 'default')
    const supported =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      !!VAPID_PUBLIC_KEY
    setIsSupported(!!supported)
  }, [])

  const checkExistingSubscription = useCallback(async () => {
    if (!userId || !isSupported) return
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      setIsSubscribed(!!sub)
    } catch {
      setIsSubscribed(false)
    }
  }, [userId, isSupported])

  useEffect(() => {
    checkExistingSubscription()
  }, [checkExistingSubscription])

  const subscribe = useCallback(async () => {
    if (!userId || !isSupported) {
      setError('Push notifications are not supported or you are not signed in.')
      return
    }
    if (!VAPID_PUBLIC_KEY) {
      setError('VAPID public key is not configured.')
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const reg = await navigator.serviceWorker.ready
      let sub = await reg.pushManager.getSubscription()
      const applicationServerKey = urlBase64ToApplicationServerKey(VAPID_PUBLIC_KEY)
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        })
      }
      const subscription = sub.toJSON()
      const { endpoint, keys } = subscription
      if (!endpoint || !keys?.p256dh || !keys?.auth) {
        throw new Error('Invalid subscription')
      }
      const { error: insertError } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
        },
        { onConflict: 'user_id,endpoint' }
      )
      if (insertError) throw insertError
      setIsSubscribed(true)
      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission)
      }
      queryClient.invalidateQueries({ queryKey: ['pushSubscription'] })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to enable notifications'
      setError(message)
      setIsSubscribed(false)
    } finally {
      setIsLoading(false)
    }
  }, [userId, isSupported, queryClient])

  const unsubscribe = useCallback(async () => {
    if (!userId || !isSupported) return
    setIsLoading(true)
    setError(null)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) await sub.unsubscribe()
      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission)
      }
      const { data: rows } = await supabase
        .from('push_subscriptions')
        .select('id')
        .eq('user_id', userId)
      if (rows?.length) {
        await supabase.from('push_subscriptions').delete().eq('user_id', userId)
      }
      setIsSubscribed(false)
      queryClient.invalidateQueries({ queryKey: ['pushSubscription'] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to disable')
    } finally {
      setIsLoading(false)
    }
  }, [userId, isSupported, queryClient])

  return {
    permission,
    isSupported,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
    canAsk: isSupported && permission === 'default',
    isGranted: permission === 'granted',
  }
}
