# Push notifications setup

Push notifications are sent when a movie is added to "recently watched" (i.e. when someone marks a shared list movie as watched).

## 1. Database

Run the migration so the `push_subscriptions` table exists:

```bash
npx supabase db push
```

## 2. VAPID keys

Generate a VAPID key pair for Web Push (once per project). Using the same library as the Edge Function:

```bash
deno run https://raw.githubusercontent.com/negrel/webpush/master/cmd/generate-vapid-keys.ts
```

Save the JSON output. You need to:

- **Public key (for the client):** Export the public key as URL-safe base64 (e.g. using `exportApplicationServerKey()` from `@negrel/webpush`) and set it in your app env as `VITE_VAPID_PUBLIC_KEY`.
- **Full keys (for the Edge Function):** Store the full JSON as a Supabase secret named `VAPID_KEYS`:

```bash
supabase secrets set VAPID_KEYS='{"publicKey":{...},"privateKey":{...}}'
```

The format must be what `importVapidKeys()` from `@negrel/webpush` expects (JWK for both keys).

## 3. Client env

In `.env` (or your host's env):

```
VITE_VAPID_PUBLIC_KEY=<url-safe-base64-public-key>
```

Rebuild the app so the client can subscribe with this key.

## 4. Edge Function

Deploy the function that sends push when a movie is marked as watched:

```bash
supabase functions deploy send-push-new-watched
```

Ensure `VAPID_KEYS` is set so the function can send pushes.

## 5. (Optional) Database webhook

To send push when the insert comes from another client or sync, add a Database Webhook in the Supabase Dashboard:

- **Table:** `watched_movies`
- **Events:** Insert
- **Endpoint:** your project's Edge Function URL for `send-push-new-watched`
- **Method:** POST, with auth header (e.g. service role key).

The Edge Function accepts both a client payload `{ movieTitle, userIdWhoWatched }` and the webhook payload with `record: { movie_id, user_id }` (it looks up the movie title).

## Flow

1. User taps "Enable notifications" on the Home page; the client subscribes and saves the subscription in `push_subscriptions`.
2. When someone marks a movie as watched, the client calls the Edge Function with the movie title and watcher user id.
3. The function sends a Web Push to all other subscribed users: "Recently watched – {Movie title} was just marked as watched."
4. The service worker shows the notification; clicking it opens the app.
