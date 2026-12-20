<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'

defineOptions({ name: 'Turnstile' })

const token = defineModel<string>({ default: '' })

// Cloudflare's always-pass test key in dev; the real key only works on the live hostnames
const SITE_KEY = import.meta.env.DEV ? '1x00000000000000000000AA' : import.meta.env.PUBLIC_TURNSTILE_SITE_KEY

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
  remove(id: string): void
}
declare global { interface Window { turnstile?: TurnstileApi } }

let scriptPromise: Promise<void> | null = null
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { scriptPromise = null; reject(new Error('Turnstile failed to load')) }
    document.head.appendChild(s)
  })
  return scriptPromise
}

const el = ref<HTMLElement | null>(null)
const failed = ref(false)
let widgetId: string | null = null

onMounted(async () => {
  try {
    await loadScript()
    if (!el.value || !window.turnstile) return
    widgetId = window.turnstile.render(el.value, {
      sitekey: SITE_KEY,
      theme: 'dark',
      // Invisible unless Cloudflare needs the person to click
      appearance: 'interaction-only',
      callback: (t: string) => { token.value = t; failed.value = false },
      'expired-callback': () => { token.value = '' },
      'error-callback': () => { token.value = ''; failed.value = true },
    })
  } catch {
    failed.value = true
  }
})

onBeforeUnmount(() => { if (widgetId) window.turnstile?.remove(widgetId) })

/** Tokens are single-use: call after a failed submit to get a fresh one */
function reset() {
  token.value = ''
  if (widgetId) window.turnstile?.reset(widgetId)
}
defineExpose({ reset })
</script>

<template>
  <div>
    <div ref="el"></div>
    <p v-if="failed" role="alert" class="mt-2 text-sm text-danger">
      The human check couldn't load. Disable any blocker for challenges.cloudflare.com and reload the page.
    </p>
  </div>
</template>
