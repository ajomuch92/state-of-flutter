import { createPB } from '.'
import { DEFAULT_WINDOW, type SurveyWindow } from './surveyWindow'

interface SettingsRecord {
  id: string
  surveyClosesAt: string
  resultsPublishAt: string
}

const toDate = (v: string) => (v ? new Date(v) : null)

// shortcut: cached per Worker isolate for 60 s, so other isolates may show old dates for up to a minute after an edit
let cache: { at: number; value: SurveyWindow } | null = null

/** Survey dates from the single `settings` record; falls back to DEFAULT_WINDOW so the site never breaks on it */
export async function getSurveyWindow(): Promise<SurveyWindow> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value
  let value = DEFAULT_WINDOW
  try {
    const { items } = await createPB().collection('settings').getList<SettingsRecord>(1, 1, { sort: 'created' })
    const s = items[0]
    if (s) {
      value = {
        closesAt: toDate(s.surveyClosesAt) ?? DEFAULT_WINDOW.closesAt,
        resultsPublishAt: toDate(s.resultsPublishAt),
      }
    }
  } catch (e) {
    console.error('Could not load settings, using defaults', e)
  }
  cache = { at: Date.now(), value }
  return value
}

export function clearSurveyWindowCache() {
  cache = null
}
