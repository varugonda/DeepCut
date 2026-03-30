// Send push notifications when a movie is added to "recently watched".
// Invoked by the client after marking a movie as watched, or by a Database Webhook on watched_movies INSERT.
// Requires: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_KEYS (JSON string with publicKey and privateKey as JWK from @negrel/webpush export).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import * as webpush from 'jsr:@negrel/webpush@0.5.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ClientPayload {
  movieTitle: string
  userIdWhoWatched: string
}

interface WebhookPayload {
  type: 'INSERT'
  table: string
  record: { id: string; movie_id: string; user_id: string }
  schema: string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const vapidKeysJson = Deno.env.get('VAPID_KEYS')
  if (!vapidKeysJson) {
    console.error('VAPID_KEYS secret is not set')
    return new Response(
      JSON.stringify({ error: 'Push not configured' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  let movieTitle: string
  let userIdWhoWatched: string

  const contentType = req.headers.get('content-type') || ''
  const body = await req.json().catch(() => null)
  if (body?.record?.movie_id != null && body?.record?.user_id != null && body?.type === 'INSERT' && body?.table === 'watched_movies') {
    const payload = body as WebhookPayload
    userIdWhoWatched = payload.record.user_id
    const supabase = createClient(supabaseUrl, serviceRoleKey)
    const { data: movie } = await supabase.from('movies').select('title').eq('id', payload.record.movie_id).single()
    movieTitle = movie?.title ?? 'A movie'
  } else if (body?.movieTitle != null && body?.userIdWhoWatched != null) {
    const payload = body as ClientPayload
    movieTitle = payload.movieTitle
    userIdWhoWatched = payload.userIdWhoWatched
  } else {
    return new Response(
      JSON.stringify({ error: 'Bad request: provide movieTitle and userIdWhoWatched, or webhook payload' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey)
  const { data: subs, error: subsError } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')
    .neq('user_id', userIdWhoWatched)
  if (subsError || !subs?.length) {
    return new Response(
      JSON.stringify({ sent: 0, message: 'No subscriptions or error' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  let vapidKeys: CryptoKeyPair
  try {
    vapidKeys = await webpush.importVapidKeys(JSON.parse(vapidKeysJson))
  } catch (e) {
    console.error('VAPID_KEYS invalid:', e)
    return new Response(
      JSON.stringify({ error: 'Invalid VAPID_KEYS' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const appServer = await webpush.ApplicationServer.new({
    contactInformation: 'mailto:support@deepcut.app',
    vapidKeys,
  })

  const message = JSON.stringify({
    title: 'Recently watched',
    body: `${movieTitle} was just marked as watched.`,
    url: '/',
  })
  let sent = 0
  const failedIds: string[] = []
  for (const row of subs) {
    const subscription = {
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
    }
    try {
      const subscriber = appServer.subscribe(subscription as webpush.PushSubscription)
      await subscriber.pushTextMessage(message, {})
      sent++
    } catch (e) {
      console.warn('Push failed for subscription', row.id, e)
      failedIds.push(row.id)
    }
  }

  if (failedIds.length > 0) {
    await supabase.from('push_subscriptions').delete().in('id', failedIds)
  }

  return new Response(
    JSON.stringify({ sent, total: subs.length, failed: failedIds.length }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
})
