<script setup lang="ts">
defineProps<{ surveyId: string }>()

defineOptions({ name: 'SurveyThankYou' })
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
