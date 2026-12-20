// Pure aggregation of survey answers into per-question counts. No I/O, so it can be tested with node --test.

export type QuestionType = 'single' | 'multiple' | 'open' | 'yesNo'

export interface RawQuestion {
  id: string
  text: string
  type: QuestionType
  /** Comma-separated, same format the survey form reads */
  options: string
  category: string | null
}

export interface RawAnswer {
  questionId: string
  /** Plain string, or a JSON array for multiple-choice */
  answer: string
}

export interface OptionCount {
  label: string
  count: number
  /** 0–100, share of people who answered this question */
  percent: number
}

export interface QuestionResult {
  id: string
  text: string
  type: QuestionType
  answered: number
  options: OptionCount[]
  openAnswers: string[]
}

export interface CategoryResult {
  name: string
  questions: QuestionResult[]
}

const isOther = (v: string) => /^others?$/i.test(v.trim())

export function parseOptions(raw: string): string[] {
  return raw.split(',').map((s) => s.trim()).filter(Boolean)
}

function values(type: QuestionType, answer: string): string[] {
  if (type !== 'multiple') return [answer.trim()]
  try {
    const arr = JSON.parse(answer)
    return Array.isArray(arr) ? arr.map((v) => String(v).trim()) : []
  } catch {
    return []
  }
}

export function aggregate(questions: RawQuestion[], answers: RawAnswer[]): CategoryResult[] {
  const byQuestion = new Map<string, string[]>()
  for (const a of answers) {
    if (!a.answer?.trim()) continue
    const list = byQuestion.get(a.questionId) ?? []
    list.push(a.answer)
    byQuestion.set(a.questionId, list)
  }

  const categories = new Map<string, CategoryResult>()
  for (const q of questions) {
    const raw = byQuestion.get(q.id) ?? []
    const result: QuestionResult = {
      id: q.id,
      text: q.text,
      type: q.type,
      answered: raw.length,
      options: [],
      openAnswers: [],
    }

    if (q.type === 'open') {
      result.openAnswers = raw.map((a) => a.trim())
    } else {
      const labels = q.type === 'yesNo' ? ['Yes', 'No'] : parseOptions(q.options)
      // Write-ins replace "Other" when saved, so anything outside the list counts as Other
      const otherLabel = labels.find(isOther) ?? 'Other'
      const counts = new Map(labels.map((l) => [l, 0]))
      for (const a of raw) {
        // A respondent counts once per option, even if two write-ins land in Other
        const picked = new Set(values(q.type, a).map((v) => (counts.has(v) ? v : otherLabel)))
        for (const v of picked) counts.set(v, (counts.get(v) ?? 0) + 1)
      }
      result.options = [...counts]
        .map(([label, count]) => ({
          label,
          count,
          percent: raw.length ? Math.round((count / raw.length) * 100) : 0,
        }))
        // Most picked first, Other always last; yes/no keeps its order
        .sort((a, b) =>
          q.type === 'yesNo' ? 0 : Number(isOther(a.label)) - Number(isOther(b.label)) || b.count - a.count,
        )
    }

    const name = q.category ?? 'General'
    if (!categories.has(name)) categories.set(name, { name, questions: [] })
    categories.get(name)!.questions.push(result)
  }

  return [...categories.values()]
}
