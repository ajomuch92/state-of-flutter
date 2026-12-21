<script setup lang="ts">
  import { ref, computed, onMounted, nextTick } from 'vue'
  import { actions } from 'astro:actions'
  import Turnstile from './Turnstile.vue'

  defineOptions({ name: 'SurveyForm' })

  // ── Types ──────────────────────────────────────────────────────
  interface Question {
    id: string
    text: string
    type: 'single' | 'multiple' | 'open' | 'yesNo'
    options: string
    field: string | null
    maxSelection: number | null
    categoryName: string | null
    optional: boolean
  }

  // ── Emits ──────────────────────────────────────────────────────
  const emit = defineEmits<{
    (e: 'completed', surveyId: string): void
  }>()

  // ── State ──────────────────────────────────────────────────────
  const surveyId        = ref<string | null>(null)
  const questions       = ref<Question[]>([])
  const answers         = ref<Record<string, string | string[]>>({})
  const otherInputs     = ref<Record<string, string>>({})   // questionId → free-text value
  const currentStep     = ref(0)
  const loading         = ref(true)
  const submitting      = ref(false)
  const cancelling      = ref(false)
  const showCancelModal = ref(false)
  const error           = ref<string | null>(null)
  const captchaToken    = ref('')
  const captcha         = ref<InstanceType<typeof Turnstile> | null>(null)

  // ── Computed ───────────────────────────────────────────────────
  const currentQuestion = computed(() => questions.value[currentStep.value])
  const isLast          = computed(() => currentStep.value === questions.value.length - 1)
  const progress        = computed(() =>
    questions.value.length
      ? Math.round((currentStep.value / questions.value.length) * 100)
      : 0
  )
  const currentAnswer = computed(() =>
    currentQuestion.value ? (answers.value[currentQuestion.value.id] ?? null) : null
  )
  const canAdvance = computed(() => {
    const a = currentAnswer.value
    // Optional with no answer → always allowed (skip)
    if (!a || (Array.isArray(a) && a.length === 0)) {
      return currentQuestion.value?.optional ?? false
    }

    if (Array.isArray(a)) {
      if (hasOtherSelected(currentQuestion.value?.id ?? '')) {
        return (otherInputs.value[currentQuestion.value?.id ?? ''] ?? '').trim().length > 0
      }
      return true
    }

    // single: if "other" is selected, input must be filled
    if (isOtherOption(a as string)) {
      return (otherInputs.value[currentQuestion.value?.id ?? ''] ?? '').trim().length > 0
    }
    return String(a).trim().length > 0
  })

  const isOptional = computed(() => currentQuestion.value?.optional ?? false)

  // ── Other helpers ──────────────────────────────────────────────
  function isOtherOption(value: string): boolean {
    return /^others?$/i.test(value.trim())
  }

  function hasOtherSelected(questionId: string): boolean {
    const a = answers.value[questionId]
    if (!a) return false
    if (Array.isArray(a)) return a.some(isOtherOption)
    return isOtherOption(a as string)
  }

  /**
   * Build the final answer string/array to persist.
   * Replaces "other"/"others" with the actual typed value.
   */
  function resolveAnswer(questionId: string): string | string[] {
    const raw = answers.value[questionId]
    const freeText = (otherInputs.value[questionId] ?? '').trim()

    if (Array.isArray(raw)) {
      return raw.map(v => (isOtherOption(v) && freeText ? freeText : v))
    }
    if (raw && isOtherOption(raw as string) && freeText) return freeText
    return raw ?? ''
  }

  // ── Generic helpers ────────────────────────────────────────────
  function parseOptions(raw: string): string[] {
    if (!raw) return []
    try { return raw.split(',').map(s => s.trim()) } catch { return [] }
  }

  function setAnswer(questionId: string, value: string | string[]) {
    answers.value = { ...answers.value, [questionId]: value }
    // Clear other input when a different single option is chosen
    if (!Array.isArray(value) && !isOtherOption(value)) {
      const o = { ...otherInputs.value }
      delete o[questionId]
      otherInputs.value = o
    }
  }

  function setOtherInput(questionId: string, value: string) {
    otherInputs.value = { ...otherInputs.value, [questionId]: value }
  }

  function toggleMultiple(questionId: string, option: string, max: number | null) {
    const current = (answers.value[questionId] as string[]) ?? []
    if (current.includes(option)) {
      setAnswer(questionId, current.filter(o => o !== option))
      // Clear other input when "other" is deselected
      if (isOtherOption(option)) {
        const o = { ...otherInputs.value }
        delete o[questionId]
        otherInputs.value = o
      }
    } else if (isNoneOption(option)) {
      // Picking None replaces whatever was selected, including an "Other" write-in
      setAnswer(questionId, [option])
      const o = { ...otherInputs.value }
      delete o[questionId]
      otherInputs.value = o
    } else if (!isOptionDisabled(questionId, option, max)) {
      setAnswer(questionId, [...current, option])
    }
  }

  // "None", "None yet"…: exclusive in multiple choice
  const isNoneOption = (v: string) => /^none\b/i.test(v.trim())

  function isOptionDisabled(questionId: string, option: string, max: number | null): boolean {
    if (isChecked(questionId, option) || isNoneOption(option)) return false
    const current = (answers.value[questionId] as string[]) ?? []
    return current.some(isNoneOption) || (max !== null && current.length >= max)
  }

  function isChecked(questionId: string, option: string): boolean {
    const a = answers.value[questionId]
    return Array.isArray(a) ? a.includes(option) : false
  }

  // ── Load ───────────────────────────────────────────────────────
  onMounted(async () => {
    try {
      const { data: survey, error: surveyErr } = await actions.createSurvey({})
      if (surveyErr) throw new Error(surveyErr.message)
      surveyId.value = survey!.id

      const { data: qs, error: qErr } = await actions.getQuestions({ surveyId: survey!.id })
      if (qErr) throw new Error(qErr.message)
      questions.value = (qs ?? []) as Question[]
    } catch (e: any) {
      error.value = e?.message ?? 'Failed to load survey.'
    } finally {
      loading.value = false
    }
  })

  // ── Navigation ─────────────────────────────────────────────────
  function next() {
    if (canAdvance.value && !isLast.value) currentStep.value++
  }
  function prev() {
    if (currentStep.value > 0) currentStep.value--
  }

  function skip() {
    // Clear any partial answer for this question
    const id = currentQuestion.value?.id
    if (id) {
      const a = { ...answers.value }
      delete a[id]
      answers.value = a
      const o = { ...otherInputs.value }
      delete o[id]
      otherInputs.value = o
    }
    if (!isLast.value) currentStep.value++
  }

  // ── Cancel ─────────────────────────────────────────────────────
  // Focus inside the dialog so Esc and Tab work from the keyboard
  const keepGoingBtn = ref<HTMLButtonElement | null>(null)
  function requestCancel() {
    showCancelModal.value = true
    nextTick(() => keepGoingBtn.value?.focus())
  }
  function dismissCancel()  { showCancelModal.value = false }

  async function confirmCancel() {
    if (!surveyId.value || cancelling.value) return
    cancelling.value = true
    try {
      const { error: cancelErr } = await actions.cancelSurvey({ surveyId: surveyId.value })
      if (cancelErr) throw new Error(cancelErr.message)
      window.location.href = '/'
    } catch (e: any) {
      error.value = e?.message ?? 'Failed to cancel survey.'
      cancelling.value = false
      showCancelModal.value = false
    }
  }

  // ── Submit ─────────────────────────────────────────────────────
  async function submit() {
    if (!surveyId.value || submitting.value || !canAdvance.value || !captchaToken.value) return
    submitting.value = true
    error.value = null

    try {
      const payload = questions.value.map(q => {
        const resolved = resolveAnswer(q.id)
        return {
          questionId: q.id,
          answer: Array.isArray(resolved)
            ? JSON.stringify(resolved)
            : resolved,
        }
      }).filter((a) => !!a.answer)

      const { data, error: submitErr } = await actions.submitAnswers({
        surveyId:       surveyId.value,
        answers:        payload,
        turnstileToken: captchaToken.value,
      })

      if (submitErr) throw new Error(submitErr.message)
      emit('completed', data!.surveyId)
    } catch (e: any) {
      error.value = e?.message ?? 'Failed to submit. Please try again.'
      submitting.value = false
      captcha.value?.reset() // the token was spent on the failed attempt
    }
  }
</script>

<template>
  <div class="min-h-dvh px-4 py-12 sm:py-16 flex justify-center items-start sm:items-center">

    <!-- Cancel confirmation dialog -->
    <Transition name="modal">
      <div v-if="showCancelModal" class="fixed inset-0 z-50 flex items-center justify-center px-4"
        @keydown.esc="dismissCancel">
        <div class="absolute inset-0 bg-bg/80" @click="dismissCancel"></div>
        <div role="alertdialog" aria-modal="true" aria-labelledby="cancel-title" aria-describedby="cancel-desc"
          class="dialog relative w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_64px_rgb(0_0_0/0.5)]">
          <h3 id="cancel-title" class="text-lg font-medium text-fg">Cancel the survey?</h3>
          <p id="cancel-desc" class="mt-2 text-sm leading-[1.6] text-fg-2">
            This deletes your session and every answer you've entered so far. It can't be undone.
          </p>
          <div class="mt-6 flex gap-3">
            <button ref="keepGoingBtn" @click="dismissCancel" class="btn btn-secondary flex-1 h-10 text-sm">
              Keep going
            </button>
            <button @click="confirmCancel" :disabled="cancelling"
              class="btn flex-1 h-10 text-sm border border-danger/30 bg-danger/15 text-[#ff8589] hover:bg-danger/25 disabled:opacity-60">
              <svg v-if="cancelling" class="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
              {{ cancelling ? 'Cancelling…' : 'Cancel survey' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Loading -->
    <div v-if="loading" class="self-center text-center" role="status">
      <div class="size-6 mx-auto rounded-full border-2 border-accent border-t-transparent animate-spin"></div>
      <p class="mt-4 font-mono text-xs text-fg-3">Loading survey</p>
    </div>

    <!-- Global error -->
    <p v-else-if="error && !questions.length" role="alert" class="self-center max-w-sm text-center text-sm text-danger">
      {{ error }}
    </p>

    <!-- Survey -->
    <div v-else class="w-full max-w-2xl">

      <!-- Header -->
      <header class="flex items-center justify-between gap-4">
        <span class="flex items-baseline gap-2">
          <span class="text-[15px] font-medium text-fg">State of Flutter</span>
          <span class="font-mono text-xs text-fg-3">2026</span>
        </span>
        <button @click="requestCancel"
          class="cursor-pointer -mr-3 inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm text-fg-3 hover:text-fg hover:bg-raised transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
          Cancel
        </button>
      </header>

      <!-- Category + counter -->
      <div class="mt-10 flex items-center justify-between gap-4 font-mono text-xs text-fg-3">
        <span>
          {{ currentQuestion?.categoryName }}<template v-if="isOptional"><template v-if="currentQuestion?.categoryName"> · </template>Optional</template>
        </span>
        <span class="tabular-nums shrink-0" :aria-label="`Question ${currentStep + 1} of ${questions.length}`">
          {{ String(currentStep + 1).padStart(2, '0') }} / {{ String(questions.length).padStart(2, '0') }}
        </span>
      </div>

      <!-- Progress -->
      <div class="mt-4 h-1 rounded-full bg-raised overflow-hidden" role="progressbar" aria-label="Survey progress"
        :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill h-full w-full origin-left rounded-full bg-accent"
          :style="{ transform: `scaleX(${progress / 100})` }"></div>
      </div>

      <!-- Question card -->
      <div v-if="currentQuestion" class="mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">

        <h2 id="q-title" class="text-xl sm:text-[22px] font-medium leading-snug text-fg">
          {{ currentQuestion.text }}
        </h2>

        <!-- Single -->
        <div v-if="currentQuestion.type === 'single'" role="radiogroup" aria-labelledby="q-title" class="mt-6 space-y-1">
          <label v-for="option in parseOptions(currentQuestion.options)" :key="option"
            class="min-h-11 py-2.5 px-3 flex items-center gap-3 rounded-lg cursor-pointer transition-colors"
            :class="currentAnswer === option ? 'bg-raised text-fg' : 'text-fg-2 hover:bg-raised/60 hover:text-fg'">
            <input type="radio" :name="`q-${currentQuestion.id}`" :value="option"
              :checked="currentAnswer === option"
              @change="setAnswer(currentQuestion.id, option)" class="peer sr-only" />
            <span class="size-[18px] rounded-full border flex items-center justify-center shrink-0 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
              :class="currentAnswer === option ? 'border-accent bg-accent' : 'border-fg-3/60'">
              <span v-if="currentAnswer === option" class="size-1.5 rounded-full bg-bg"></span>
            </span>
            <span class="text-[15px]">{{ option }}</span>
          </label>

          <Transition name="slide-down">
            <div v-if="isOtherOption(currentAnswer as string ?? '')" class="pt-2 pl-10">
              <input
                type="text"
                :value="otherInputs[currentQuestion.id] ?? ''"
                @input="setOtherInput(currentQuestion.id, ($event.target as HTMLInputElement).value)"
                placeholder="Please specify"
                maxlength="100"
                aria-label="Please specify"
                autofocus
                class="w-full h-10 rounded-lg bg-raised border border-line focus:border-accent outline-none px-3 text-[15px] text-fg placeholder:text-fg-3 transition-colors"
              />
            </div>
          </Transition>
        </div>

        <!-- Multiple -->
        <div v-else-if="currentQuestion.type === 'multiple'" role="group" aria-labelledby="q-title">
          <p v-if="currentQuestion.maxSelection" class="mt-2 text-sm text-fg-3">
            Select up to {{ currentQuestion.maxSelection }}
          </p>
          <div class="mt-6 space-y-1">
            <template v-for="option in parseOptions(currentQuestion.options)" :key="option">
              <label class="min-h-11 py-2.5 px-3 flex items-center gap-3 rounded-lg transition-colors"
                :class="isChecked(currentQuestion.id, option) ? 'bg-raised text-fg cursor-pointer'
                  : isOptionDisabled(currentQuestion.id, option, currentQuestion.maxSelection) ? 'text-fg-3 opacity-50 cursor-not-allowed'
                  : 'text-fg-2 hover:bg-raised/60 hover:text-fg cursor-pointer'">
                <input type="checkbox" :value="option"
                  :checked="isChecked(currentQuestion.id, option)"
                  :disabled="isOptionDisabled(currentQuestion.id, option, currentQuestion.maxSelection)"
                  @change="toggleMultiple(currentQuestion.id, option, currentQuestion.maxSelection)"
                  class="peer sr-only" />
                <span class="size-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                  :class="isChecked(currentQuestion.id, option) ? 'border-accent bg-accent' : 'border-fg-3/60'">
                  <svg v-if="isChecked(currentQuestion.id, option)" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2.5 6.2l2.3 2.3 4.7-4.9" stroke="#070b12" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </span>
                <span class="text-[15px]">{{ option }}</span>
              </label>

              <Transition name="slide-down">
                <div v-if="isOtherOption(option) && isChecked(currentQuestion.id, option)" class="pt-1 pb-2 pl-10">
                  <input
                    type="text"
                    :value="otherInputs[currentQuestion.id] ?? ''"
                    @input="setOtherInput(currentQuestion.id, ($event.target as HTMLInputElement).value)"
                    placeholder="Please specify"
                    maxlength="100"
                    aria-label="Please specify"
                    autofocus
                    class="w-full h-10 rounded-lg bg-raised border border-line focus:border-accent outline-none px-3 text-[15px] text-fg placeholder:text-fg-3 transition-colors"
                  />
                </div>
              </Transition>
            </template>
          </div>
        </div>

        <!-- Yes / No -->
        <div v-else-if="currentQuestion.type === 'yesNo'" role="group" aria-labelledby="q-title" class="mt-6 grid grid-cols-2 gap-3">
          <button v-for="opt in ['Yes', 'No']" :key="opt"
            @click="setAnswer(currentQuestion.id, opt)"
            :aria-pressed="currentAnswer === opt"
            class="cursor-pointer h-12 rounded-[10px] border text-[15px] transition-colors"
            :class="currentAnswer === opt
              ? 'border-accent bg-accent/10 text-fg'
              : 'border-line bg-raised/40 text-fg-2 hover:bg-raised hover:text-fg'">
            {{ opt }}
          </button>
        </div>

        <!-- Open -->
        <div v-else-if="currentQuestion.type === 'open'" class="mt-6">
          <textarea
            :value="(currentAnswer as string) ?? ''"
            @input="setAnswer(currentQuestion.id, ($event.target as HTMLTextAreaElement).value)"
            rows="4" maxlength="500" placeholder="Your answer" aria-labelledby="q-title" aria-describedby="q-count"
            class="w-full rounded-lg bg-raised border border-line focus:border-accent outline-none px-3 py-3 text-[15px] leading-[1.6] text-fg placeholder:text-fg-3 resize-y transition-colors">
          </textarea>
          <p id="q-count" class="mt-2 text-right font-mono text-xs tabular-nums text-fg-3">
            {{ ((currentAnswer as string) ?? '').length }} / 500
          </p>
        </div>
      </div>

      <!-- Human check, only before submitting -->
      <Turnstile v-if="isLast" ref="captcha" v-model="captchaToken" class="mt-6 flex justify-center" />

      <!-- Inline submit error -->
      <p v-if="error" role="alert" class="mt-4 text-center text-sm text-danger">{{ error }}</p>

      <!-- Navigation -->
      <div class="mt-6 flex items-center justify-between gap-3">
        <button @click="prev" :disabled="currentStep === 0"
          class="cursor-pointer -ml-3 inline-flex items-center gap-2 h-11 px-3 rounded-lg text-sm text-fg-2 hover:text-fg hover:bg-raised disabled:opacity-40 disabled:pointer-events-none transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back
        </button>

        <div class="flex items-center gap-2">
          <button v-if="isOptional" @click="skip"
            class="cursor-pointer h-11 px-4 rounded-lg text-sm text-fg-2 hover:text-fg hover:bg-raised transition-colors">
            Skip
          </button>

          <button v-if="!isLast" @click="next" :disabled="!canAdvance" class="btn btn-primary">
            Next
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>

          <button v-else @click="submit" :disabled="!canAdvance || submitting || !captchaToken" class="btn btn-primary">
            <svg v-if="submitting" class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
            {{ submitting ? 'Submitting…' : captchaToken ? 'Submit answers' : 'Verifying…' }}
          </button>
        </div>
      </div>

      <p class="mt-12 text-center text-xs leading-[1.6] text-fg-3">
        Independent community survey, not affiliated with Google or the Flutter team.
        <a href="/privacy" class="underline underline-offset-4 hover:text-fg transition-colors">Privacy</a>
      </p>

    </div>
  </div>
</template>

<style scoped>
.progress-fill {
  transition: transform 500ms var(--ease-out);
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 200ms var(--ease-out);
}
.modal-enter-active .dialog,
.modal-leave-active .dialog {
  transition: transform 200ms var(--ease-out), opacity 200ms var(--ease-out);
}
.modal-enter-from,
.modal-leave-to { opacity: 0; }
.modal-enter-from .dialog {
  transform: translateY(8px) scale(0.98);
  opacity: 0;
}

.slide-down-enter-active,
.slide-down-leave-active {
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out);
}
.slide-down-enter-from,
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
