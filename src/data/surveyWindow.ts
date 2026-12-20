// Pure date rules for the survey. The dates themselves live in PocketBase (`settings`), see settings.ts.

export interface SurveyWindow {
  closesAt: Date
  /** null = results not scheduled yet */
  resultsPublishAt: Date | null
}

// Used when the settings record is missing or PocketBase is unreachable, so the site stays up.
// End of January 6 anywhere on Earth (UTC-12), so nobody loses the last day to time zones.
export const DEFAULT_WINDOW: SurveyWindow = {
  closesAt: new Date('2027-01-07T12:00:00Z'),
  resultsPublishAt: null,
}

export const isSurveyOpen = (w: SurveyWindow, now = new Date()) => now < w.closesAt

export const areResultsPublished = (w: SurveyWindow, now = new Date()) =>
  w.resultsPublishAt !== null && now >= w.resultsPublishAt

/** Last open day, as seen in the last time zone on Earth: a close at Jan 7 12:00 UTC reads "January 6, 2027" */
export const closeLabel = (w: SurveyWindow) =>
  new Date(w.closesAt.getTime() - 1).toLocaleDateString('en-US', {
    timeZone: 'Etc/GMT+12',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
