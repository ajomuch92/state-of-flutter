import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_WINDOW, areResultsPublished, closeLabel, isSurveyOpen } from './surveyWindow.ts'

test('survey closes exactly at closesAt', () => {
  assert.equal(isSurveyOpen(DEFAULT_WINDOW, new Date('2027-01-07T11:59:59Z')), true)
  assert.equal(isSurveyOpen(DEFAULT_WINDOW, new Date('2027-01-07T12:00:00Z')), false)
})

test('label shows the last open day anywhere on Earth', () => {
  assert.equal(closeLabel(DEFAULT_WINDOW), 'January 6, 2027')
  assert.equal(closeLabel({ ...DEFAULT_WINDOW, closesAt: new Date('2027-02-01T12:00:00Z') }), 'January 31, 2027')
})

test('results stay hidden until scheduled and due', () => {
  assert.equal(areResultsPublished(DEFAULT_WINDOW), false)
  const w = { ...DEFAULT_WINDOW, resultsPublishAt: new Date('2027-02-01T00:00:00Z') }
  assert.equal(areResultsPublished(w, new Date('2027-01-31T23:59:59Z')), false)
  assert.equal(areResultsPublished(w, new Date('2027-02-01T00:00:00Z')), true)
})
