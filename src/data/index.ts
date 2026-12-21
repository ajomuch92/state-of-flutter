import PocketBase from 'pocketbase'
import { PB_SUPERUSER_TOKEN } from 'astro:env/server'

export const POCKETBASE_URL: string = import.meta.env.POCKETBASE_URL ?? 'http://127.0.0.1:8090'

// Server-only client, authenticated as a dedicated superuser so the collections can stay closed to the public
export const createPB = () => {
  if (!PB_SUPERUSER_TOKEN) throw new Error('PB_SUPERUSER_TOKEN is not set')
  const pb = new PocketBase(POCKETBASE_URL)
  // Auto-cancellation is for UIs: on the server it aborts parallel requests to the same collection
  pb.autoCancellation(false)
  pb.authStore.save(PB_SUPERUSER_TOKEN)
  return pb
}
