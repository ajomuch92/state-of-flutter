import PocketBase from 'pocketbase'
import type { AstroCookies } from 'astro'
import { POCKETBASE_URL } from '.'

const COOKIE = 'sof_admin'
const MAX_AGE = 8 * 60 * 60 // seconds

function setCookie(cookies: AstroCookies, token: string) {
  cookies.set(COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: !import.meta.env.DEV, // localhost runs over http
    maxAge: MAX_AGE,
  })
}

/** Logs in with a PocketBase superuser account. Returns false on wrong credentials. */
export async function adminLogin(cookies: AstroCookies, email: string, password: string): Promise<boolean> {
  const pb = new PocketBase(POCKETBASE_URL)
  try {
    await pb.collection('_superusers').authWithPassword(email, password)
  } catch {
    return false
  }
  setCookie(cookies, pb.authStore.token)
  return true
}

export function adminLogout(cookies: AstroCookies) {
  cookies.delete(COOKIE, { path: '/' })
}

/**
 * PocketBase client acting as the logged-in superuser, or null if there is no valid session.
 * Refreshes the token on every visit, so a revoked or expired session stops working right away.
 */
export async function getAdminPB(cookies: AstroCookies): Promise<PocketBase | null> {
  const token = cookies.get(COOKIE)?.value
  if (!token) return null
  const pb = new PocketBase(POCKETBASE_URL)
  pb.autoCancellation(false) // the admin page counts the same collection twice in parallel
  pb.authStore.save(token)
  try {
    await pb.collection('_superusers').authRefresh()
  } catch {
    adminLogout(cookies)
    return null
  }
  setCookie(cookies, pb.authStore.token)
  return pb
}
