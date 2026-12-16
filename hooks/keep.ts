import type { Bake, Data, Settings } from '../types'
import { DE } from './german'
import { stepsOf } from './recipe'

// What the store holds may be old, or broken by hand. Nothing of it reaches the
// page unread: a part that does not fit falls back, and the pane always opens.

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const record = (x: unknown): Record<string, unknown> | null =>
  typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null

const readBake = (x: unknown): Bake | null => {
  const b = record(x)
  if (!b || !isNumber(b.id) || !isNumber(b.g) || !isNumber(b.portions) || !isNumber(b.factor) || !isNumber(b.step)) return null
  if (b.method !== 'today' && b.method !== 'night') return null
  if (!Number.isInteger(b.step) || b.step < 0 || b.step >= stepsOf(b.method, b.factor).length) return null
  const rest = record(b.rest)
  return {
    id: b.id, g: b.g, portions: Math.min(40, Math.max(1, Math.round(b.portions))), method: b.method, factor: b.factor, step: b.step,
    rest: rest && isNumber(rest.from) && isNumber(rest.until) ? { from: rest.from, until: rest.until } : null,
    times: Array.isArray(b.times) ? b.times.map(t => (isNumber(t) ? t : (b.id as number))) : [],
    wild: b.wild === 0 ? 0 : b.wild === null || b.wild === undefined ? null : 1,
    heat: isNumber(b.heat) ? b.heat : 15,
    ovenOn: isNumber(b.ovenOn) ? b.ovenOn : null,
  }
}

const readSettings = (x: unknown, base: Settings): Settings => {
  const s = record(x) ?? {}
  const town = record(s.town)
  return {
    asked: isNumber(s.asked) && s.asked > 0 ? s.asked : base.asked,
    method: s.method === 'today' || s.method === 'night' ? s.method : base.method,
    imperial: typeof s.imperial === 'boolean' ? s.imperial : base.imperial,
    lang: s.lang === 'de' ? 'Deutsch' : typeof s.lang === 'string' && s.lang !== 'en' ? s.lang : base.lang,
    feel: isNumber(s.feel) ? s.feel : base.feel,
    heat: isNumber(s.heat) ? s.heat : base.heat,
    sound: typeof s.sound === 'boolean' ? s.sound : base.sound,
    town: town && typeof town.name === 'string' && isNumber(town.lat) && isNumber(town.lon) ? { name: town.name, lat: town.lat, lon: town.lon } : null,
    outside: isNumber(s.outside) ? s.outside : null,
    outsideAt: isNumber(s.outsideAt) ? s.outsideAt : 0,
  }
}

export const readData = (kept: unknown, base: Data): Data => {
  const d = record(kept)
  if (!d) return base
  const settings = readSettings(d.settings, base.settings)
  const words = record(d.words)
  return {
    settings,
    bake: readBake(d.bake),
    past: Array.isArray(d.past) ? d.past.map(readBake).filter(b => b !== null).slice(-12) : [],
    note: typeof d.note === 'string' ? d.note : '',
    count: isNumber(d.count) ? d.count : 0,
    isWildNext: d.isWildNext === true,
    // German comes with the mod, so it is always the German of this version.
    words: settings.lang === 'Deutsch' ? DE : words ? Object.fromEntries(Object.entries(words).filter((e): e is [string, string] => typeof e[1] === 'string')) : null,
  }
}
