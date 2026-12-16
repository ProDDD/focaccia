import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Bake, Data, Settings } from '../types'
import { glance, page, picture, plain } from './draw'
import type { Block, Scene } from './draw'
import {
  amountsOf, clock, dayName, endOf, isOvenDue, nextOf, ovenAt, shortLeft, switchOn, factorOf, gramsOf, askedIn, kitchenOf, planOf, portionsOf, presetsOf, roundly, sayBread, sayLeft,
  sayOven, sayTemp, stepOf, stepsOf, viewOf, when,
} from './recipe'
import type { Step, View } from './recipe'
import { DE } from './german'
import { readData } from './keep'
import { askFor, readWords } from './translate'
import { cheerDo, cheerRest, cheerSetup, isWildBake, leakOf, pleaOf } from './voice'
import { EDITION, bookOf } from './words'
import type { Book } from './words'

const PANE = 'focaccia'
const MIN = 60_000
const data = atom({ plugin: 'focaccia', key: 'data' } as const, null, { shape: 'data-4' })
const now = atom({ plugin: 'focaccia', key: 'now' } as const, 0)

/** Whether a resting bake shows its whole page or only the cover. */
const isOpen = atom({ plugin: 'focaccia', key: 'isOpen' } as const, false)

/** Whether the rarer settings before a bake are folded out. */
const isTuned = atom({ plugin: 'focaccia', key: 'isTuned' } as const, false)

type Engine = EngineInterface

const zone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  } catch {
    return ''
  }
}
const US = /^(US\/|America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Indiana|Kentucky))|^Pacific\/Honolulu/
const fresh = (): Data => ({
  settings: {
    asked: 500, method: 'today', imperial: US.test(zone()), lang: 'English',
    feel: 0, heat: 15, sound: true, town: null, outside: null, outsideAt: 0,
  },
  bake: null, past: [], note: '', count: 0, isWildNext: false, words: null,
})

/**
 * Changes what the store holds now, not what this session last saw of it: another
 * window may have moved the bake on. Nobody's press is lost, the later one counts.
 */
const change = async ($: Engine, fn: (d: Data) => Data) => {
  for (let i = 0; i < 8; i++) {
    const { value, version } = await $.store.get('data', { isVersioned: true })
    const next = fn(readData(value, fresh()))
    // The last try writes in any case: a press is never swallowed.
    if (i === 7) await $.store.set('data', next)
    else if (!(await $.store.set('data', next, { ifVersion: version })).isSet) continue
    const at = await $.clock.now()
    await update($, now, () => at)
    await update($, data, () => next)
    return
  }
}
const set = ($: Engine, part: Partial<Settings>) =>
  change($, d => ({ ...d, note: '', settings: { ...d.settings, ...part } }))
/** A press that changes nothing (the second one of a double click) leaves no trace to go back to. */
const bakeOn = ($: Engine, fn: (b: Bake, at: number) => Bake) =>
  $.clock.now().then(at =>
    change($, d => {
      if (!d.bake) return d
      const bake = fn(d.bake, at)
      return bake === d.bake ? d : { ...d, bake, past: [...d.past, d.bake].slice(-12) }
    }),
  )

const load = async ($: Engine) => {
  const next = readData(await $.store.get('data'), fresh())
  const at = await $.clock.now()
  await update($, now, () => at)
  await update($, data, () => next)
  return next
}

const weather = async ($: Engine, s: Settings) => {
  if (!s.town) return
  const at = await $.clock.now()
  if (at - s.outsideAt < 60 * MIN && s.outside !== null) return
  const r = await $.http.fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${s.town.lat}&longitude=${s.town.lon}&current=temperature_2m`,
  )
  const outside = r.ok ? JSON.parse(r.text)?.current?.temperature_2m : undefined
  if (typeof outside === 'number')
    await change($, d => ({ ...d, settings: { ...d.settings, outside, outsideAt: at } }))
}

const findTown = async ($: Engine, name: string, s: Settings, t: Book) => {
  if (!name.trim()) return change($, d => ({ ...d, note: '', settings: { ...d.settings, town: null, outside: null, outsideAt: 0 } }))
  try {
    const r = await $.http.fetch(
      `https://geocoding-api.open-meteo.com/v1/search?count=1&language=${encodeURIComponent(t.locale.slice(0, 2).toLowerCase())}&name=${encodeURIComponent(name.trim())}`,
    )
    if (!r.ok) throw new Error(String(r.status))
    const hit = JSON.parse(r.text)?.results?.[0]
    if (!hit) return change($, d => ({ ...d, note: t.townNo }))
    // Two decimals are about a kilometre: enough for the weather.
    const town = { name: String(hit.name), lat: +Number(hit.latitude).toFixed(2), lon: +Number(hit.longitude).toFixed(2) }
    await change($, d => ({ ...d, note: '', settings: { ...d.settings, town, outside: null, outsideAt: 0 } }))
    await weather($, { ...s, town, outside: null, outsideAt: 0 })
  } catch {
    await change($, d => ({ ...d, note: t.netNo }))
  }
}

// The last wish counts, and no language is asked for twice at once.
let wanted = ''
const asking = new Set<string>()
/** Puts the whole mod into another language. English and German are here already, all others come from the person's own Claude. */
const speak = async ($: Engine, typed: string) => {
  const name = typed.trim().slice(0, 80)
  wanted = name
  const use = (words: Data['words'], lang: string) => change($, d => ({ ...d, note: '', words, settings: { ...d.settings, lang } }))
  if (!name || /^(english|englisch|en)$/i.test(name)) return use(null, 'English')
  if (/^(deutsch|german|de)$/i.test(name)) return use(DE, 'Deutsch')
  // Kept by the language and by the English it was made from: new words ask for a new translation.
  const key = `words:${EDITION}:${name.toLowerCase()}`
  const kept = (await $.store.get(key)) as Data['words'] | undefined
  if (kept) return use(kept, name)
  await change($, d => ({ ...d, note: bookOf(d.words).languageBusy }))
  if (asking.has(key)) return
  asking.add(key)
  const isWanted = () => wanted.toLowerCase() === name.toLowerCase()
  const giveUp = async () => {
    if (asking.delete(key) && isWanted()) await change($, d => ({ ...d, note: bookOf(d.words).languageNo }))
  }
  // It takes about a minute, longer than a press may last, so a timer carries it, and another one gives up.
  $.clock.after(1, async () => {
    const r = await $.model.complete({ model: 'sonnet', prompt: askFor(name), maxTokens: 16_000, timeoutMs: 4 * MIN }).catch(() => null)
    const words = r?.isAnswered ? readWords(r.text) : null
    if (!words) return giveUp()
    // A late answer is still an answer.
    asking.delete(key)
    await $.store.set(key, words)
    if (isWanted()) await use(words, wanted)
  })
  $.clock.after(4 * MIN + 5_000, giveUp)
}

const GUIDE = { mix: 'mischen', fold: 'falten', fridge: 'falten', pan: 'blech', bake: 'salamoia' } as const

/** The next moment a person is needed, in words. */
const wordsFor = (b: Bake, at: number, s: Settings, t: Book) => {
  const next = nextOf(b, at)
  if (!next) return null
  const what = next.what === 'oven' ? t.ovenStep : next.what === 'out' ? t.outOfOven : t[next.what]
  return { what, isDue: next.at <= at, left: shortLeft(next.at - at, t), line: t.at(what, when(next.at, at, s.imperial, t), !dayName(next.at, at, t)) }
}

/** Rings once for each moment, also when several sessions are open. */
const ring = async ($: Engine, d: Data, key: string, words: string) => {
  const claim = await $.store.set(`rang:${key}`, true, { ifVersion: 0 })
  if (!claim.isSet) return
  $.ui.toast(words)
  await $.ui.notify(words, { title: 'Focaccia', key: 'focaccia' }).catch(() => undefined)
  if (d.settings.sound) await $.audio.play({ asset: 'sounds/bell.wav' }).catch(() => undefined)
}

let shown: string | undefined
const tick = async ($: Engine) => {
  const at = await $.clock.now()
  // Another session may have moved the bake on.
  const d = readData(await $.store.get('data'), fresh())
  const held = await read($, data)
  if (JSON.stringify(d) !== JSON.stringify(held)) await update($, data, () => d)
  // The page shows minutes: draw it again when one has passed, or a rest has ended.
  const drawn = (await read($, now)) || 0
  const until = d.bake?.rest?.until ?? 0
  if (Math.floor(at / MIN) !== Math.floor(drawn / MIN) || (drawn < until && at >= until)) await update($, now, () => at)
  const soon = d.bake && !isWild(d.bake) ? wordsFor(d.bake, at, d.settings, bookOf(d.words)) : null
  const waits = d.bake && !isWild(d.bake) && !soon && viewOf(d.bake, at).kind === 'do' ? stepsOf(d.bake.method, d.bake.factor)[viewOf(d.bake, at).index] : null
  const status = waits
    ? `Focaccia: ${d.bake && isOvenDue(d.bake, at) ? bookOf(d.words).ovenStep : bookOf(d.words)[waits.id]}`
    : soon ? `Focaccia: ${soon.isDue ? soon.what : bookOf(d.words).inMin(soon.what, soon.left)}` : undefined
  if (status !== shown) $.ui.status((shown = status))
  if (!d.bake?.rest) return
  const { bake: b, settings: s } = d
  const rest = d.bake.rest
  const t = bookOf(d.words)
  const steps = stepsOf(b!.method, b!.factor)
  const next = steps[b!.step + 1]
  // With the oven still cold the dough has to wait: it rings once the oven is hot.
  const isCold = isOvenDue(b!, at)
  if (!isCold && at >= rest.until && at - rest.until < 12 * 60 * MIN)
    await ring($, d, `${b!.id}:${b!.step}:${rest.until}`, next ? t.due(t[next.id]) : t.dueOut)
  else if (isCold)
    await ring($, d, `${b!.id}:oven${at >= rest.until ? ':late' : ''}`, t.ovenOn(sayOven(b!.method, s.imperial)))
}

/** The sixth step of five: the second voice speaks while the bread is in the oven. */
const isWild = (b: Bake | null) => b !== null && b.wild === 0 && b.rest !== null && stepsOf(b.method, b.factor)[b.step]?.id === 'bake'

let music: AbortController | undefined
const hush = () => {
  music?.abort()
  music = undefined
}
const breathe = ($: Engine) => {
  hush()
  const mine = new AbortController()
  music = mine
  void $.audio.play({ asset: 'sounds/breathe.wav' }, { shouldLoop: true, signal: mine.signal }).catch(() => undefined)
  $.clock.after(2 * MIN, () => mine.abort())
}

const open = ($: Engine) => $.ui.open({ id: PANE, title: 'Focaccia', columns: 60 })

const restScene = (step: Step, view: View, b: Bake): Scene =>
  step.scene === 'bowl'
    ? { kind: 'bowl', progress: view.progress, folds: view.index }
    : { kind: 'tray', portions: b.portions, bake: step.id === 'bake' ? view.progress : 0, oil: 1, ...(step.id === 'bake' ? {} : { rise: view.progress }) }

/** What the page says and shows at this moment. */
export function compose(d: Data, at: number, isCover = false): { scene: Scene; blocks: Block[]; big: string; small: string; isNight?: boolean } {
  const s = d.settings
  const b = d.bake
  const t = bookOf(d.words)
  const method = b?.method ?? s.method
  const factor = b?.factor ?? factorOf(s)
  const g = b?.g ?? gramsOf(s)
  const portions = b?.portions ?? portionsOf(s)
  const a = amountsOf(g, method, s.imperial, t)
  const stops = planOf(method, factor, at, b, b?.heat ?? s.heat)
  const oven = sayOven(method, s.imperial)
  const view = b ? viewOf(b, at) : null
  const current = b ? stops.findIndex(stop => !stop.isDone) : -1
  const plan = (from: 'setup' | 'bake'): Block => ({
    kind: 'plan', head: t.plan,
    rows: stops.map((stop, i) => ({
      name: t[stop.id],
      time: when(stop.isDone || i === 0 ? stop.at : from === 'setup' ? roundly(stop.at) : stop.at, at, s.imperial, t),
      state: stop.isDone ? 'past' : i === current ? 'now' : 'next',
    })),
  })
  const dough: Block = { kind: 'table', head: t.dough, rows: a.dough }
  const brine: Block = { kind: 'table', head: t.brine, note: t.brineNote, rows: a.brine }
  const credit: Block[] = method === 'night' ? [{ kind: 'fine', text: t.credit }] : []
  const done = stops[stops.length - 1]!.at

  if (!b || !view)
    return {
      scene: { kind: 'tray', portions, bake: 1, oil: 1 },
      big: sayBread(g, s.imperial), small: s.method === 'today' ? t.today : t.night,
      blocks: [
        { kind: 'title', text: 'Focaccia' },
        { kind: 'lead', text: `${t.lead(sayBread(g, s.imperial), dayName(roundly(done), at, t), clock(roundly(done), s.imperial))} ${cheerSetup(t, portions)}` },
        dough, brine, plan('setup'),
        { kind: 'fine', text: t.portion(sayBread(stepOf(s), s.imperial)) }, ...credit,
      ],
    }

  const steps = stepsOf(method, factor)
  if (isWild(b))
    return {
      scene: { kind: 'heart', breath: { in: t.breathIn, out: t.breathOut } }, big: t.pleaTitle, small: '', isNight: true,
      blocks: [
        ...(view.kind === 'done' ? [{ kind: 'notice', text: t.dueOut } as Block] : []),
        { kind: 'kicker', text: t.step(steps.length + 1, steps.length) },
        { kind: 'title', text: t.pleaTitle }, { kind: 'plea', lines: pleaOf(t), end: t.pleaEnd },
        ...(view.kind === 'rest' ? [{ kind: 'fine', text: t.at(t.outOfOven, when(b!.rest!.until, at, s.imperial, t), !dayName(b!.rest!.until, at, t)) } as Block] : []),
      ],
    }
  if (view.kind === 'done')
    return {
      scene: { kind: 'tray', portions, bake: 1, oil: 1 }, big: t.doneTitle, small: t.outOfOven,
      blocks: [{ kind: 'title', text: t.doneTitle }, { kind: 'lead', text: t.cheerDone }, { kind: 'body', text: t.doneText }, plan('bake'), ...credit],
    }

  const step = steps[view.index]!
  if (view.kind === 'rest') {
    const until = b.rest!.until
    const next = steps[view.index + 1]
    const name = next ? t[next.id] : t.outOfOven
    const left = t.inMin(name, sayLeft(until - at, t))
    const isOven = isOvenDue(b, at)
    if (isOven)
      return {
        scene: restScene(step, view, b), big: oven, small: t.ovenStep,
        blocks: [
          { kind: 'kicker', text: t.ovenStep }, { kind: 'figure', text: oven, after: t.ovenText(t.minutes(b.heat)) },
          ...(method === 'night' ? [{ kind: 'fine', text: t.ovenNight } as Block] : []),
          ...(isCover ? [] : [plan('bake')]),
        ],
      }
    const soon = wordsFor(b, at, s, t)!
    const isAfter = b.wild === 1 && step.id === 'bake'
    if (isCover)
      return {
        scene: restScene(step, view, b), big: soon.left, small: soon.line,
        blocks: [
          { kind: 'kicker', text: t.until }, { kind: 'figure', text: soon.left, after: soon.line },
          ...(isAfter ? [{ kind: 'body', text: t.cheerAfter } as Block] : []),
        ],
      }
    return {
      scene: restScene(step, view, b),
      big: when(until, at, s.imperial, t), small: left,
      blocks: [
        { kind: 'figure', text: when(until, at, s.imperial, t), after: left },
        { kind: 'body', text: isAfter ? t.cheerAfter : cheerRest(t, method, view.index, step.id === 'bake' ? 'baking' : step.oven && b.ovenOn !== null ? 'oven' : 'rest') },
        plan('bake'),
      ],
    }
  }
  const leak = b.wild === 0 ? leakOf(t, view.index) : null
  const how =
    step.id === 'pan' ? (method === 'night' ? t.how.panNight : t.how.pan)(a.pan, a.size) : step.id === 'bake' ? t.how.bake(oven) : t.how[step.id]
  return {
    scene: { kind: 'guide', id: GUIDE[step.id] },
    big: t[step.id], small: t.step(view.index + 1, steps.length),
    blocks: [
      { kind: 'kicker', text: t.step(view.index + 1, steps.length) },
      { kind: 'title', text: t[step.id] },
      { kind: 'lead', text: cheerDo(t, step.id, view.index) },
      ...(isOvenDue(b, at) ? [{ kind: 'notice', text: t.ovenOn(oven) } as Block] : []),
      { kind: 'body', text: how },
      ...(leak ? [{ kind: 'leak', text: leak } as Block] : []),
      ...(step.id === 'mix' ? [dough] : step.id === 'bake' ? [brine] : []),
      plan('bake'),
    ],
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'focaccia', description: 'Focaccia: amounts, schedule and a bell in a pane' })
    const d = await load($)
    const isFirst = (await $.store.set('opened', true, { ifVersion: 0 })).isSet
    if (d.bake || isFirst) void open($)
    $.clock.every(15_000, () => void tick($).catch(error => $.ui.log(String(error))))
    void weather($, d.settings).catch(() => undefined)
    return next(e)
  })

  on('command.run', { command: 'focaccia' }, async ($, e) => {
    const d = (await read($, data)) ?? (await load($))
    if (/\b(love|liebe)\b/i.test(String(e.args ?? ''))) {
      await change($, x => ({ ...x, isWildNext: true }))
      await open($)
      return { text: bookOf(d.words).wildSecret }
    }
    const asked = askedIn(String(e.args ?? ''), d.settings.imperial)
    if (asked && !d.bake) await set($, { asked })
    await open($)
    void weather($, d.settings).catch(() => undefined)
    return { text: bookOf(d.words).opened }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const d = (await read($, data)) ?? fresh()
    const at = (await read($, now)) || (await $.clock.now())
    const s = d.settings
    const b = d.bake
    const t = bookOf(d.words)
    const view = b ? viewOf(b, at) : null
    const isFull = (await read($, isOpen)) ?? false
    const isTuning = (await read($, isTuned)) ?? false
    const { scene, blocks, big, small, isNight } = compose(d, at, !isFull)
    const lines = plain(blocks)
    const alt = lines.map(l => l.text).filter(Boolean).join('. ')
    const { Box, Text, Button, Input } = $.ui.resolve(e)

    if (e.surface === 'desktop' && e.props.placement === 'widget') {
      const { Svg } = $.ui.resolve(e)
      return <Svg source={glance(scene, big, small)} alt={`Focaccia. ${big}. ${small}`} />
    }

    let sheet
    if (e.surface === 'terminal') {
      sheet = (
        <Box flexDirection="column">
          {lines.map(l => (
            <Text bold={l.isStrong} dimColor={l.isDim}>{l.text || ' '}</Text>
          ))}
        </Box>
      )
    } else {
      const { Svg } = $.ui.resolve(e)
      const width = Math.min(560, Math.max(320, e.props.bodyColumns * 7.5))
// What moves stands on its own, or it would start again with every minute.
      const isGuide = scene.kind === 'guide' || scene.kind === 'heart'
      const body = page(width, b && (isFull || view?.kind !== 'rest') ? 0.5 : 0.62, isGuide ? null : scene, blocks, isNight, isGuide ? 'bottom' : 'all')
      sheet = isGuide ? (
        <Box flexDirection="column">
          <Svg source={picture(width, scene)} alt={big} />
          <Svg source={body} alt={alt} />
        </Box>
      ) : (
        <Svg source={body} alt={alt} />
      )
    }

    const pick = (isOn: boolean) => (isOn ? ('primary' as const) : ('secondary' as const))
    const footer = (
      <Box flexDirection="row" flexWrap="wrap" gap={1}>
        <Button key="units" onPress={() => set($, { imperial: !s.imperial })}>{s.imperial ? t.metric : t.imperial}</Button>
        <Button key="sound" onPress={() => set($, { sound: !s.sound })}>{s.sound ? t.soundOn : t.soundOff}</Button>
      </Box>
    )

    if (!b || !view) {
      const step = stepOf(s)
      const g = gramsOf(s)
      const kitchen = kitchenOf(s)
      const rest = stepsOf(s.method, factorOf(s))[0]!.rest
      const start = async () => {
        const id = await $.clock.now()
        const bake: Bake = { id, g, portions: portionsOf(s), method: s.method, factor: factorOf(s), step: 0, rest: null, times: [id], wild: null, heat: s.heat, ovenOn: null }
        await change($, v => {
          if (v.bake) return v
          const count = v.count + 1
          const wild = v.isWildNext || isWildBake(id, count) ? 0 : null
          return { ...v, note: '', past: [], count, isWildNext: false, bake: { ...bake, wild } }
        })
        await update($, isTuned, () => false)
      }
      const copy = async () => {
        const a = amountsOf(g, s.method, s.imperial, t)
        const list = [...a.dough, ...a.brine].map(r => `${r.name}: ${r.amount}`)
        list.splice(a.dough.length, 0, '', `${t.brine}:`)
        const r = await $.ui.copy({ text: [`Focaccia, ${sayBread(g, s.imperial)}`, '', ...list].join('\n'), surface: e.surface })
        if (r.isCopied) $.ui.toast(t.copied)
      }
      return (
        <Box flexDirection="column" gap={1}>
          <Box flexDirection="row" flexWrap="wrap" gap={1} alignItems="center">
            <Button key="less" label="−" onPress={() => set($, { asked: Math.max(step * 4, g - step) })} />
            <Text weight="semibold" tabular>{sayBread(g, s.imperial)}</Text>
            <Button key="more" label="+" onPress={() => set($, { asked: Math.min(step * 40, g + step) })} />
            {presetsOf(s).map(p => (
              <Button key={`g${p.label}`} label={p.label} variant={pick(Math.abs(p.g - g) < 1)} onPress={() => set($, { asked: p.g })} />
            ))}
          </Box>
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            <Button key="today" label={t.today} variant={pick(s.method === 'today')} onPress={() => set($, { method: 'today' })} />
            <Button key="night" label={t.night} variant={pick(s.method === 'night')} onPress={() => set($, { method: 'night' })} />
          </Box>
          {sheet}
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            <Button key="start" label={t.start} variant="primary" onPress={start} />
            <Button key="copy" label={t.copy} onPress={copy} />
          </Box>
          {d.note ? <Text color="warning">{d.note}</Text> : null}
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            <Button key="settings" label={isTuning ? t.settingsClose : t.settings} onPress={() => update($, isTuned, () => !isTuning)} />
            <Button key="units" onPress={() => set($, { imperial: !s.imperial })}>{s.imperial ? t.metric : t.imperial}</Button>
            <Button key="sound" onPress={() => set($, { sound: !s.sound })}>{s.sound ? t.soundOn : t.soundOff}</Button>
          </Box>
          {isTuning ? (
            <Box flexDirection="column" gap={1}>
              <Box flexDirection="column">
                <Box flexDirection="row" flexWrap="wrap" gap={1} alignItems="center">
                  <Text>{t.kitchenNow(sayTemp(kitchen, s.imperial))}</Text>
                  <Button key="cooler" label={t.cooler} onPress={() => set($, { feel: Math.max(-8, s.feel - 1) })} />
                  <Button key="warmer" label={t.warmer} onPress={() => set($, { feel: Math.min(10, s.feel + 1) })} />
                </Box>
                <Text dimColor>
                  {t.pace(t.minutes(rest))}{s.town && s.outside !== null ? ` ${t.outside(s.town.name, sayTemp(s.outside, s.imperial))}.` : ''}
                </Text>
              </Box>
              <Box flexDirection="column">
                <Box flexDirection="row" flexWrap="wrap" gap={1} alignItems="center">
                  <Text>{t.heatAsk}</Text>
                  {[10, 15, 20, 30, 45].map(m => (
                    <Button key={`heat${m}`} label={`${m} ${t.min}`} variant={pick(s.heat === m)} onPress={() => set($, { heat: m })} />
                  ))}
                </Box>
                <Text dimColor>{t.heatHint}</Text>
              </Box>
              <Input key="town" label={t.town} placeholder={t.townHint} value={s.town?.name ?? ''} submitLabel={t.townGo} onSubmit={name => findTown($, name, s, t)} />
              <Box flexDirection="column">
                <Input key="lang" label={t.language} placeholder={t.languageHint} value={s.lang} submitLabel={t.languageGo} onSubmit={name => speak($, name)} />
                <Text dimColor>{t.languageNote}</Text>
              </Box>
            </Box>
          ) : null}
        </Box>
      )
    }

    const back = () => change($, v => ({ ...v, bake: v.past[v.past.length - 1] ?? null, past: v.past.slice(0, -1) }))
    if (isWild(b)) {
      const leave = async () => {
        hush()
        await bakeOn($, x => ({ ...x, wild: 1 }))
      }
      return (
        <Box flexDirection="column" gap={1}>
          {sheet}
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            <Button key="wild" label={t.pleaDid} variant="primary" onPress={leave} />
            <Button key="music" label={t.wildMusic} onPress={() => breathe($)} />
            {d.past.length > 0 ? <Button key="back" label={t.back} onPress={() => (hush(), back())} /> : null}
            <Button key="skip" label={t.wildSkip} dimColor onPress={leave} />
          </Box>
        </Box>
      )
    }

    const stop = () => change($, v => ({ ...v, bake: null, past: [] }))
    const did = async () => {
      // With the bread in the oven the second voice may speak, and its music begins.
      if (b.wild === 0 && isBakeStep && s.sound) breathe($)
      await bakeOn($, (x, t0) => {
        const v = viewOf(x, t0)
        if (v.kind !== 'do') return x
        const times = [...x.times]
        times[v.index] = t0
        return { ...x, step: v.index, times, rest: { from: t0, until: endOf(stepsOf(x.method, x.factor)[v.index]!, t0) } }
      })
    }
    const ovenIsOn = () => bakeOn($, switchOn)
    const isDue = isOvenDue(b, at)
    const early = () => bakeOn($, (x, t0) => (x.rest && x.rest.until > t0 ? { ...x, rest: { ...x.rest, until: t0 } } : x))
    const longer = () =>
      bakeOn($, (x, t0) => (x.rest ? { ...x, rest: { ...x.rest, until: Math.max(t0, x.rest.until) + 10 * MIN } } : x))
    const isBakeStep = view.kind === 'do' && stepsOf(b.method, b.factor)[view.index]?.id === 'bake'
    return (
      <Box flexDirection="column" gap={1}>
        {sheet}
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {isDue ? <Button key="oven" label={t.ovenIsOn} variant="primary" onPress={ovenIsOn} /> : null}
          {view.kind === 'do' ? <Button key="did" label={isBakeStep ? t.toOven : t.did} variant={pick(!isDue)} onPress={did} /> : null}
          {view.kind === 'rest' ? <Button key="open" label={isFull ? t.close : t.open} variant={pick(!isDue)} onPress={() => update($, isOpen, () => !isFull)} /> : null}
          {view.kind === 'rest' ? <Button key="longer" label={t.more} onPress={longer} /> : null}
          {view.kind === 'rest' ? <Button key="early" label={t.early} onPress={early} /> : null}
          {view.kind === 'done' ? <Button key="again" label={t.again} variant="primary" onPress={stop} /> : null}
          {view.kind === 'do' && b.rest ? <Button key="longer" label={t.more} onPress={longer} /> : null}
          {d.past.length > 0 ? <Button key="back" label={t.back} onPress={back} /> : null}
          {view.kind !== 'done' ? <Button key="stop" label={t.stop} dimColor onPress={stop} /> : null}
        </Box>
        {isFull || view.kind !== 'rest' ? footer : null}
      </Box>
    )
  })
}
