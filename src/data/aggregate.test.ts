import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aggregate, type RawQuestion } from './aggregate.ts'

const questions: RawQuestion[] = [
  { id: 'q1', text: 'State management?', type: 'multiple', options: 'Riverpod, Bloc, Other', category: 'State' },
  { id: 'q2', text: 'Platform?', type: 'single', options: 'Android, iOS', category: 'State' },
  { id: 'q3', text: 'Use Dart 3?', type: 'yesNo', options: '', category: null },
  { id: 'q4', text: 'Anything else?', type: 'open', options: '', category: null },
]

test('aggregates counts, write-ins and categories', () => {
  const result = aggregate(questions, [
    { questionId: 'q1', answer: '["Riverpod","Bloc"]' },
    { questionId: 'q1', answer: '["Riverpod","signals","mobx"]' }, // two write-ins, one respondent
    { questionId: 'q2', answer: 'iOS' },
    { questionId: 'q2', answer: 'Web' }, // write-in with no Other option listed
    { questionId: 'q3', answer: 'No' },
    { questionId: 'q4', answer: '  Great survey ' },
    { questionId: 'q4', answer: '   ' }, // blank is ignored
  ])

  assert.deepEqual(result.map((c) => c.name), ['State', 'General'])

  const [q1, q2] = result[0].questions
  assert.equal(q1.answered, 2)
  assert.deepEqual(q1.options.map((o) => [o.label, o.count, o.percent]), [
    ['Riverpod', 2, 100],
    ['Bloc', 1, 50],
    ['Other', 1, 50],
  ])

  assert.deepEqual(q2.options.map((o) => [o.label, o.count]), [
    ['iOS', 1],
    ['Android', 0],
    ['Other', 1],
  ])

  const [q3, q4] = result[1].questions
  assert.deepEqual(q3.options.map((o) => [o.label, o.count]), [['Yes', 0], ['No', 1]])
  assert.deepEqual(q4.openAnswers, ['Great survey'])
  assert.equal(q4.answered, 1)
})

test('no answers gives zero percent, not NaN', () => {
  const [{ questions: [q] }] = aggregate([questions[1]], [])
  assert.equal(q.answered, 0)
  assert.ok(q.options.every((o) => o.percent === 0))
})
