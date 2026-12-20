<script setup lang="ts">
import { ref } from 'vue'
import { actions, isInputError } from 'astro:actions'
import Turnstile from './Turnstile.vue'

defineProps<{ surveyId: string }>()

defineOptions({ name: 'SurveyThankYou' })

// Results email: sent through its own action so it is never linked to the answers
const email   = ref('')
const status  = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const message = ref('')
const captchaToken = ref('')
const captcha = ref<InstanceType<typeof Turnstile> | null>(null)

async function subscribe() {
  status.value = 'saving'
  const { error } = await actions.subscribeToResults({ email: email.value.trim(), turnstileToken: captchaToken.value })
  if (!error) { status.value = 'saved'; return }
  status.value  = 'error'
  message.value = isInputError(error) ? 'Enter a valid email address.' : error.message || 'Your email could not be saved. Try again in a moment.'
  captcha.value?.reset() // the token was spent on the failed attempt
}
</script>

<template>
  <div class="min-h-dvh px-4 py-16 flex items-center justify-center">
    <div class="max-w-lg text-center animate-rise">

      <div class="mx-auto size-12 rounded-full border border-line bg-raised flex items-center justify-center">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#54C5F8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>

      <p class="mt-8 font-mono text-xs text-fg-3">Answers received</p>

      <h1 class="mt-4 text-[clamp(2rem,6vw,2.5rem)] font-medium leading-[1.1] tracking-[-0.02em] text-fg">
        Thank you for taking part
      </h1>

      <p class="mt-4 text-base leading-[1.6] text-fg-2">
        Your answers help us understand the state of Flutter development in 2026.
        The results will be published openly for the whole community.
      </p>

      <div class="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
        <!-- Uncomment once /results is public: <a href="/results" class="btn btn-secondary">See the results</a> -->
        <a
          href="https://twitter.com/intent/tweet?text=I+just+took+the+State+of+Flutter+2026+survey!+%23Flutter+%23Dart"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-primary"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.259 5.622 5.905-5.622Zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
          </svg>
          Share on X
        </a>
        <a href="/" class="btn btn-secondary">Back to home</a>
      </div>

      <form class="mt-10 pt-8 border-t border-line" @submit.prevent="subscribe" novalidate>
        <label for="results-email" class="block text-[15px] font-medium text-fg">Get the results by email</label>
        <p class="mt-1 text-sm leading-[1.6] text-fg-2">
          We'll send one email when the results are published. Your email is stored apart from your answers.
        </p>
        <p v-if="status === 'saved'" role="status" class="mt-4 text-sm text-fg">
          Saved. We'll email you when the results are out.
        </p>
        <div v-else class="mt-4 flex gap-2">
          <input
            id="results-email"
            v-model="email"
            type="email"
            autocomplete="email"
            maxlength="254"
            placeholder="you@example.com"
            :aria-invalid="status === 'error'"
            aria-describedby="results-email-error"
            class="flex-1 min-w-0 h-11 rounded-lg bg-raised border border-line focus:border-accent outline-none px-3 text-[15px] text-fg placeholder:text-fg-3 transition-colors"
          />
          <button type="submit" :disabled="status === 'saving' || !email.trim() || !captchaToken" class="btn btn-secondary shrink-0">
            {{ status === 'saving' ? 'Saving…' : 'Notify me' }}
          </button>
        </div>
        <Turnstile v-if="status !== 'saved'" ref="captcha" v-model="captchaToken" class="mt-3 flex justify-center" />
        <p v-if="status === 'error'" id="results-email-error" role="alert" class="mt-2 text-sm text-danger">{{ message }}</p>
      </form>

      <div class="mt-10 pt-8 border-t border-line">
        <p class="text-sm leading-[1.6] text-fg-2">
          State of Flutter is an independent side project. If you'd like to help keep it free and open, you can support it with a coffee.
        </p>
        <a
          href="https://buymeacoffee.com/ajomuch92"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-4 inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-amber/30 text-sm text-amber hover:bg-amber/10 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 2v2M14 2v2M6 2v2" />
            <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
          </svg>
          Buy me a coffee
        </a>
      </div>

      <p class="mt-10 font-mono text-xs text-fg-3">
        Survey ID · <span class="select-all">{{ surveyId }}</span>
      </p>
      <p class="mt-2 text-xs text-fg-3">
        Keep it if you ever want your answers removed. <a href="/privacy" class="underline underline-offset-4 hover:text-fg transition-colors">Privacy</a>
      </p>

    </div>
  </div>
</template>
