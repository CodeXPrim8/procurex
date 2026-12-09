import { getSupabaseUrl } from '@/lib/supabaseEnv'

function siteHost() {
  if (typeof window === 'undefined') return ''
  return window.location.host || ''
}

function isVercelHost(host = siteHost()) {
  return /\.vercel\.app$/i.test(host)
}

function supabaseHost() {
  try {
    return new URL(getSupabaseUrl()).host
  } catch {
    return ''
  }
}

function errText(err: unknown) {
  const value = err as {
    message?: string
    error_description?: string
    name?: string
    status?: number
    code?: string | number
    cause?: { message?: string }
  }
  return [value?.name, value?.message, value?.error_description, value?.cause?.message]
    .filter(Boolean)
    .join(' ')
}

export function isUnreachableAuthError(err: unknown) {
  const value = err as { name?: string; status?: number; code?: string | number }
  const status = Number(value?.status || value?.code || 0)
  const text = errText(err)
  return (
    value?.name === 'AuthRetryableFetchError' ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /HTTP 503|upstream connect|service unavailable|failed to fetch|network request failed|err_name_not_resolved|could not be resolved|load failed/i.test(
      text
    )
  )
}

export async function supabaseAuthReachable() {
  const url = getSupabaseUrl().replace(/\/+$/, '')
  if (typeof window === 'undefined' || !url.startsWith('https://')) return false
  try {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 4000)
    await fetch(`${url}/auth/v1/health`, { method: 'GET', signal: controller.signal })
    window.clearTimeout(timer)
    return true
  } catch {
    return false
  }
}

export function missingAuthConfigMessage() {
  if (isVercelHost()) {
    return 'Sign-in is not configured on this site. Add the live Supabase URL and publishable key in Vercel, then redeploy.'
  }
  return 'Sign-in is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in web/.env.local, then restart the web app.'
}

export function supabaseUnreachableMessage() {
  const host = supabaseHost()
  const where = host ? ` (${host})` : ''
  return `Could not reach your Supabase project${where}. It is paused, deleted, or the URL is wrong. Restore it at supabase.com/dashboard, then update the URL and publishable key and restart.`
}

export function messageForAuthError(
  err: unknown,
  reachable: boolean | null = null,
  fallback = 'Login failed'
) {
  const text = errText(err)
  const host = siteHost()

  if (/invalid login credentials/i.test(text)) {
    return 'Invalid email or password. Please try again.'
  }
  if (/email not confirmed/i.test(text)) {
    return 'Please check your email and confirm your account before signing in.'
  }
  if (/already registered/i.test(text)) {
    return 'This email is already registered. Please sign in instead.'
  }
  if (/invalid email/i.test(text)) {
    return 'Please enter a valid email address.'
  }
  if (/invalid api key|not a valid api key/i.test(text) && !/jwt/i.test(text)) {
    return isVercelHost(host)
      ? 'This site is using the wrong Supabase API key. Update the Vercel publishable key to match the live project, then redeploy.'
      : 'This site is using the wrong Supabase API key. Update NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in web/.env.local to match the live project, then restart.'
  }

  if (isUnreachableAuthError(err)) {
    if (reachable === false) return supabaseUnreachableMessage()
    if (reachable === true) {
      return `Sign-in is blocked for ${host || 'this origin'}. Add this domain to the allowed list on your Supabase publishable key, then try again.`
    }
    return supabaseUnreachableMessage()
  }

  if (/network|fetch/i.test(text)) {
    return reachable === false ? supabaseUnreachableMessage() : 'Network error. Please check your internet connection and try again.'
  }

  const fromError = String((err as { message?: string })?.message || '').trim()
  return fromError || fallback
}
