import type { Method } from '../types'
import type { Step } from './recipe'
import type { Book } from './words'

// Two voices. The first is a little too nice. About once in a thousand
// focaccias a second one seeps through: a remark at the first fold, a question
// at the tray, and then, with the bread in the oven, a step that no recipe has.
// Then the first is back, as if nothing had been.

/** True about once in a thousand: for each thousandth bake of one person, and by the second in which it starts. */
export const isWildBake = (id: number, count: number) => count % 1000 === 0 || Math.floor(id / 1000) % 1000 === 417

/** What seeps into a step's own page, by the step's place. */
export const leakOf = (t: Book, index: number) => (index === 1 ? t.leakTouch : index === 3 ? t.leakCall : null)

export const pleaOf = (t: Book) => [
  { text: t.plea1, isStrong: false }, { text: t.plea2, isStrong: true }, { text: t.plea3, isStrong: false },
  { text: t.plea4, isStrong: false },
]

export const cheerSetup = (t: Book, portions: number) => (portions <= 6 ? t.cheerSmall : portions >= 20 ? t.cheerBig : t.cheerSetup)
/** `index` is the step's place, so that the second fold hears another line than the first. */
export const cheerDo = (t: Book, id: Step['id'], index: number) => {
  return { mix: t.cheerMix, fold: index === 1 ? t.cheerFold1 : t.cheerFold2, fridge: t.cheerFridge, pan: t.cheerPan, bake: t.cheerBake }[id]
}
export const cheerRest = (t: Book, method: Method, index: number, state: 'rest' | 'oven' | 'baking') =>
  state === 'oven'
    ? t.cheerOven
    : state === 'baking'
      ? t.cheerBaking
      : [t.cheerRest1, t.cheerRest2, t.cheerRest3, t.cheerRest4][(index + (method === 'night' ? 2 : 0)) % 4]!
