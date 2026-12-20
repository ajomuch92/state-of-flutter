// Closes at the end of January 6 anywhere on Earth (UTC-12), so nobody loses the last day to time zones
export const SURVEY_CLOSES_AT = new Date('2027-01-07T12:00:00Z')
export const SURVEY_CLOSE_LABEL = 'January 6, 2027'

export const isSurveyOpen = (now = new Date()) => now < SURVEY_CLOSES_AT
