import type { Bake, Method, Settings } from '../types'
import type { Book } from './words'

const MIN = 60_000
const OZ = 28.3495
/** Bread weight after baking, as a share of the dough's weight. */
const YIELD = 0.87

/** Baker's percentages: shares of the flour's weight. */
const DOUGH = {
  today: { water: 0.75, yeast: 0.005, salt: 0.02, oil: 0.05, pan: 0 },
  night: { water: 0.8, yeast: 0.008, salt: 0.02, oil: 0.04, pan: 0.056 },
}
export const OVEN = { today: 220, night: 260 }

// ---- How much bread ----

export const stepOf = (s: Settings) => (s.imperial ? 2 * OZ : 50)
export const portionsOf = (s: Settings) =>
  Math.min(40, Math.max(4, Math.ceil(s.asked / stepOf(s) - 0.001)))
export const gramsOf = (s: Settings) => portionsOf(s) * stepOf(s)
/** "800", "1.5 kg", "2 lb", "20 oz": a bare number is read as what it most likely means. */
export const askedIn = (typed: string, imperial: boolean) => {
  const hit = /(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|grams?|gramm|lbs?|pounds?|oz|ounces?)?\b/i.exec(typed)
  if (!hit) return 0
  const n = Number(hit[1]!.replace(',', '.'))
  const unit = (hit[2] ?? (n < 20 ? (imperial ? 'lb' : 'kg') : imperial && n < 100 ? 'oz' : 'g')).toLowerCase()
  return n * (unit.startsWith('k') ? 1000 : unit.startsWith('g') ? 1 : unit.startsWith('o') ? OZ : 16 * OZ)
}
export const presetsOf = (s: Settings) =>
  s.imperial
    ? [{ label: '12 oz', g: 12 * OZ }, { label: '1 lb', g: 16 * OZ }, { label: '2 lb', g: 32 * OZ }]
    : [{ label: '300 g', g: 300 }, { label: '500 g', g: 500 }, { label: '1 kg', g: 1000 }]
export const sayBread = (g: number, imperial: boolean) => {
  if (!imperial) return g >= 1000 ? `${+(g / 1000).toFixed(2)} kg` : `${Math.round(g)} g`
  const oz = Math.round(g / OZ)
  if (oz < 16) return `${oz} oz`
  return `${Math.floor(oz / 16)} lb${oz % 16 ? ` ${oz % 16} oz` : ''}`
}

// ---- Amounts ----

const QUARTERS = ['', '¼', '½', '¾']
const spoons = (n: number, unit: string) => {
  const q = Math.max(1, Math.round(n * 4))
  return `${Math.floor(q / 4) || ''}${QUARTERS[q % 4]} ${unit}`
}
const weigh = (g: number, imperial: boolean) =>
  imperial
    ? `${(g / OZ).toFixed(g < 10 ? 2 : 1)} oz`
    : `${g < 10 ? Math.round(g * 10) / 10 : Math.round(g)} g`

export type Row = { name: string; pct: string; amount: string; hint?: string }
const pct = (n: number) => `${+(n * 100).toFixed(1)} %`

export function amountsOf(bread: number, method: Method, imperial: boolean, t: Book) {
  const p = DOUGH[method]
  const flour = bread / YIELD / (1 + p.water + p.yeast + p.salt + p.oil)
  const tsp = t.tsp
  const row = (name: string, share: number, hint?: string): Row => ({
    name, pct: pct(share), amount: weigh(flour * share, imperial), hint,
  })
  const yeast = flour * p.yeast
  const dough: Row[] = [
    row(t.flour, 1),
    row(t.water, p.water),
    row(t.oil, p.oil),
    row(t.salt, p.salt, spoons((flour * p.salt) / 6, tsp)),
    row(t.yeast, p.yeast, `${spoons(yeast / 3.1, tsp)}, ${t.fresh} ${weigh(yeast * 2, imperial)}`),
  ]
  const weight = flour * (1 + p.water + p.yeast + p.salt + p.oil)
  const area = weight / 0.8
  // Enough to cover the surface and stand in the dimples: about 0.7 mm, two parts water to one part oil.
  const water = (area * 0.07 * 2) / 3
  const brine: Row[] = [
    { name: t.water, pct: '2', amount: weigh(water, imperial) },
    { name: t.oil, pct: '1', amount: weigh(water / 2, imperial) },
    { name: t.salt, pct: '', amount: weigh(water * 0.04, imperial), hint: t.pinch },
  ]
  // A household oven takes one tray of about 45 by 34 cm. More dough needs more trays.
  const trays = Math.ceil(area / 1550)
  const short = Math.sqrt(area / trays / 1.5)
  const one = imperial
    ? `${Math.round((short * 1.5) / 2.54)} × ${Math.round(short / 2.54)} in`
    : `${Math.round(short * 1.5)} × ${Math.round(short)} cm`
  const size = trays > 1 ? t.pans(trays, one) : one
  return { dough, brine, size, pan: weigh(flour * (p.pan || 0.03), imperial) }
}

// ---- Warmth ----

/** A guess at the kitchen from the weather outside: heated in winter, follows the sun in summer. */
export const kitchenOf = (s: Settings) =>
  Math.round(s.outside === null || s.outside <= 16 ? 21 : Math.min(30, 21 + (s.outside - 16) * 0.6)) + s.feel
/** Dough moves about twice as fast for each 10 °C more. 21 °C is the recipe's own pace. */
export const factorOf = (s: Settings) =>
  Math.min(1.5, Math.max(0.6, 2 ** ((21 - kitchenOf(s)) / 10)))
export const sayTemp = (c: number, imperial: boolean) =>
  imperial ? `${Math.round(c * 1.8 + 32)} °F` : `${Math.round(c)} °C`
export const sayOven = (method: Method, imperial: boolean) =>
  imperial ? (method === 'today' ? '425 °F' : '500 °F') : `${OVEN[method]} °C`

// ---- Steps ----

export type Step = {
  id: 'mix' | 'fold' | 'fridge' | 'pan' | 'bake'
  hands: number
  rest: number
  /** The oven goes on during this rest. */
  oven?: true
  scene: 'bowl' | 'tray'
}
const scaled = (min: number, f: number) => Math.round((min * f) / 5) * 5
export const stepsOf = (method: Method, f: number): Step[] =>
  method === 'today'
    ? [
        { id: 'mix', hands: 10, rest: scaled(60, f), scene: 'bowl' },
        { id: 'fold', hands: 2, rest: scaled(60, f), scene: 'bowl' },
        { id: 'fold', hands: 2, rest: scaled(60, f), scene: 'bowl' },
        { id: 'pan', hands: 5, rest: scaled(60, f), oven: true, scene: 'tray' },
        { id: 'bake', hands: 5, rest: 25, scene: 'tray' },
      ]
    : [
        { id: 'mix', hands: 10, rest: scaled(60, f), scene: 'bowl' },
        { id: 'fold', hands: 2, rest: 15, scene: 'bowl' },
        { id: 'fridge', hands: 3, rest: 18 * 60, scene: 'bowl' },
        { id: 'pan', hands: 15, rest: scaled(105, f), oven: true, scene: 'tray' },
        { id: 'bake', hands: 5, rest: 27, scene: 'tray' },
      ]

/**
 * When a rest ends. Cold dough waits for days, so a rest in the fridge that
 * would end at night ends at nine in the morning.
 */
export const endOf = (step: Step, from: number) => {
  const end = from + step.rest * MIN
  if (step.id !== 'fridge') return end
  const d = new Date(end)
  const h = d.getHours()
  if (h >= 9 && h < 22) return end
  if (h >= 22) d.setDate(d.getDate() + 1)
  return d.setHours(9, 0, 0, 0)
}

export type View = { kind: 'do' | 'rest' | 'done'; index: number; progress: number }
export const viewOf = (b: Bake, now: number): View => {
  const count = stepsOf(b.method, b.factor).length
  if (!b.rest) return { kind: 'do', index: b.step, progress: 0 }
  if (now < b.rest.until)
    return { kind: 'rest', index: b.step, progress: Math.max(0, (now - b.rest.from) / (b.rest.until - b.rest.from)) }
  return b.step + 1 < count
    ? { kind: 'do', index: b.step + 1, progress: 0 }
    : { kind: 'done', index: count, progress: 1 }
}

/** When the oven has to go on, so that it is hot as the dough is ready. */
export const ovenAt = (b: Bake) => (b.rest?.until ?? 0) - b.heat * MIN
/** It is time for the oven, and nobody has said that it is on. */
export const isOvenDue = (b: Bake, now: number) => {
  if (b.ovenOn !== null) return false
  const view = viewOf(b, now)
  const steps = stepsOf(b.method, b.factor)
  return view.kind === 'rest' ? !!steps[view.index]!.oven && now >= ovenAt(b) : view.kind === 'do' && steps[view.index]!.id === 'bake'
}
/** The oven goes on now. A rest that would end before it is hot waits for it. */
export const switchOn = (b: Bake, now: number): Bake =>
  b.ovenOn !== null
    ? b
    : { ...b, ovenOn: now, rest: b.rest ? { ...b.rest, until: Math.max(b.rest.until, now + b.heat * MIN) } : null }

/** The next moment that needs a person: the oven, if it has to go on first, or the end of the rest. */
export const nextOf = (b: Bake, now: number): { what: 'oven' | Step['id'] | 'out'; at: number } | null => {
  const view = viewOf(b, now)
  if (view.kind !== 'rest' || !b.rest) return null
  const steps = stepsOf(b.method, b.factor)
  if (steps[view.index]!.oven && b.ovenOn === null) return { what: 'oven', at: ovenAt(b) }
  return { what: steps[view.index + 1]?.id ?? 'out', at: b.rest.until }
}

export type Stop = { id: Step['id'] | 'ovenStep' | 'eat'; at: number; isDone: boolean }
/** Every step with its clock time: what has been, as it was, and what is to come, as it looks now. */
export function planOf(method: Method, f: number, now: number, b: Bake | null, heat: number): Stop[] {
  const steps = stepsOf(method, f)
  const view = b ? viewOf(b, now) : { kind: 'do', index: 0 }
  const stops: Stop[] = []
  let t = now
  steps.forEach((step, i) => {
    if (step.id === 'bake') {
      // The oven, in its place between the tray and the baking.
      const isOn = b !== null && b.ovenOn !== null
      stops.push({ id: 'ovenStep', at: isOn ? b.ovenOn! : Math.max(now, t - heat * MIN), isDone: isOn || i < view.index || view.kind === 'done' })
    }
    const isPast = i < view.index || (i === view.index && view.kind === 'rest')
    if (isPast && b) {
      stops.push({ id: step.id, at: b.times[i] ?? now, isDone: true })
      if (i === b.step && b.rest) t = Math.max(now, b.rest.until)
      return
    }
    stops.push({ id: step.id, at: t, isDone: false })
    t = endOf(step, t + step.hands * MIN)
  })
  stops.push({ id: 'eat', at: (view.kind === 'done' && b?.rest ? b.rest.until : t) + 10 * MIN, isDone: view.kind === 'done' })
  return stops
}

// ---- Times in words ----

const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (ms: number, imperial: boolean) => {
  const d = new Date(ms)
  const h = d.getHours()
  return imperial ? `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}` : `${pad(h)}:${pad(d.getMinutes())}`
}
/** A translation names its own locale: one that is not valid falls back to English. */
const weekday = (ms: number, locale: string) => {
  try {
    return new Date(ms).toLocaleDateString(locale, { weekday: 'short' })
  } catch {
    return new Date(ms).toLocaleDateString('en', { weekday: 'short' })
  }
}
/** The day in words, empty for today. */
export const dayName = (ms: number, now: number, t: Book) => {
  const day = (x: number) => new Date(x).setHours(0, 0, 0, 0)
  const days = Math.round((day(ms) - day(now)) / 86_400_000)
  if (days <= 0) return ''
  return days === 1 ? t.tomorrow : weekday(ms, t.locale)
}
/** A clock time, with the day in front when it is not today. */
export const when = (ms: number, now: number, imperial: boolean, t: Book) =>
  `${dayName(ms, now, t)} ${clock(ms, imperial)}`.trim()
export const sayLeft = (ms: number, t: Book) => {
  const min = Math.max(1, Math.ceil(ms / MIN))
  return min < 90 ? t.minutes(min) : t.hours(Math.floor(min / 60), min % 60)
}
/** The same, as short as a timer: "42 min", "3:05 h". */
export const shortLeft = (ms: number, t: Book) => {
  const min = Math.max(1, Math.ceil(ms / MIN))
  return min < 60 ? `${min} ${t.min}` : `${Math.floor(min / 60)}:${pad(min % 60)} ${t.hourShort}`
}
/** A plan in advance is no finer than five minutes. */
export const roundly = (ms: number) => Math.round(ms / (5 * MIN)) * 5 * MIN
