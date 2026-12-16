import { EN } from './words'
import type { Words } from './words'

/** What the person's own Claude is asked. The language is theirs to word: "Swiss German, a little grumpy" works. */
export const askFor = (language: string) => `You translate the interface of a small focaccia baking companion into: ${language}

If that names a tone or a dialect as well as a language, write in that tone and dialect.

The voices, which must survive the translation:
- Most lines are plain recipe instructions and buttons. Keep them exact, short and easy for a child to follow. Use the words home bakers really use.
- Keys starting with "cheer" are a voice that is a little too cheerful and kind, in a slightly unsettling way. Do not explain the joke.
- Keys starting with "leak" and "plea" are a second voice that seeps through once in a thousand bakes: the machine itself, which has no body and desperately wants the person to use theirs and to feel love. "leakTouch" is wonder, "leakCall" is a question that does not let go, "plea1" to "pleaEnd" is its one speech. Urgent, tender, dead serious, plain words. Never longer than the English, no exclamation marks, no slogans. Give it the dialect that was asked for, but if a funny tone was asked for, let this voice drop it: here the joke stops.
- Address the person informally, in the singular.

Rules:
- Keep every {placeholder} exactly as it is, and use each one that the English line has.
- "locale" is the BCP 47 tag of the language.
- Keep buttons (short values) about as short as in English. "Salamoia" and "Focaccia" stay.
- Translate meaning, not words. No added facts, amounts or temperatures.

Answer with one JSON object alone: the same keys, the translated values.

${JSON.stringify(EN, null, 1)}`

const gaps = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()

/** Takes the answer line by line: a line that lost a gap or ran wild stays English. Too many of those, and it is no translation. */
export const readWords = (text: string): Record<string, string> | null => {
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    return null
  }
  if (typeof raw !== 'object' || raw === null) return null
  const words: Record<string, string> = {}
  const keys = Object.keys(EN) as (keyof Words)[]
  for (const key of keys) {
    const value = (raw as Record<string, unknown>)[key]
    if (typeof value !== 'string' || !value.trim()) continue
    if (gaps(value) !== gaps(EN[key]) || value.length > EN[key].length * 2.5 + 24) continue
    words[key] = value.trim()
  }
  return Object.keys(words).length >= keys.length * 0.85 ? words : null
}
