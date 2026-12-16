import posthog from 'posthog-js'
import { useAuthStore } from '@/stores/auth.store'

// Crash reports, API errors and session replays, so bugs surface before users report them.
// Off unless NEXT_PUBLIC_POSTHOG_KEY is set. Replays mask every input by default.
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY

if (key) {
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    defaults: '2026-01-30',
    capture_exceptions: true,
  })
  // Tie sessions to the account id only (no email), and start fresh on sign-out.
  const sync = (id: string | undefined, prev: string | undefined) => {
    if (id === prev) return
    if (id) posthog.identify(id)
    else if (prev) posthog.reset()
  }
  sync(useAuthStore.getState().user?.id, undefined)
  useAuthStore.subscribe((s, prev) => sync(s.user?.id, prev.user?.id))
}
