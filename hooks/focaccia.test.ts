import { describe, expect, mock, test } from 'claude-code/testing'

import { amountsOf, askedIn, endOf, factorOf, gramsOf, isOvenDue, nextOf, planOf, portionsOf, stepsOf, switchOn, viewOf } from './recipe'
import { glance } from './draw'
import { DE } from './german'
import { askFor, readWords } from './translate'
import { EN, bookOf } from './words'
import type { Settings } from '../types'

const S: Settings = { asked: 500, method: 'today', imperial: false, lang: 'Deutsch', feel: 0, heat: 15, sound: true, town: null, outside: null, outsideAt: 0 }
const MIN = 60_000
const PANE = {
  plugin: 'focaccia', component: 'Pane', requestId: 'focaccia',
  props: { title: 'Focaccia', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

describe('the recipe', () => {
  test('the cover counts down to the oven first, then to the dough', () => {
    const b = { id: 1, g: 500, portions: 10, method: 'today' as const, factor: 1, step: 3, rest: { from: 0, until: 60 * MIN }, times: [0], wild: null, heat: 15, ovenOn: null }
    expect(nextOf(b, 0)!.what).toBe('oven')
    expect(nextOf(b, 0)!.at).toBe(45 * MIN)
    expect(isOvenDue(b, 44 * MIN)).toBe(false)
    expect(isOvenDue(b, 46 * MIN)).toBe(true)
    const on = switchOn(b, 45 * MIN)
    expect(on.rest!.until).toBe(60 * MIN)
    expect(nextOf(on, 46 * MIN)!.what).toBe('bake')
    // Switched on late: the dough waits until the oven is hot.
    expect(switchOn(b, 55 * MIN).rest!.until).toBe(70 * MIN)
    expect(nextOf({ ...b, step: 4 }, 1)!.what).toBe('out')
  })
  test('bread is rounded up to 50 g, or to 2 oz', () => {
    expect(gramsOf({ ...S, asked: 501 })).toBe(550)
    expect(gramsOf({ ...S, asked: 500 })).toBe(500)
    expect(portionsOf({ ...S, asked: 453.592, imperial: true })).toBe(8)
    expect(gramsOf({ ...S, asked: 99999 })).toBe(2000)
  })
  test('the percentages hold', () => {
    const a = amountsOf(1000, 'today', false, bookOf(DE))
    const g = a.dough.map(r => parseFloat(r.amount))
    expect(a.dough.map(r => r.pct).join()).toBe('100 %,75 %,5 %,2 %,0.5 %')
    expect(Math.abs(g[1]! / g[0]! - 0.75) < 0.01).toBe(true)
    const [water, oil] = a.brine.map(r => parseFloat(r.amount))
    expect(Math.abs(water! / oil! - 2) < 0.1).toBe(true)
    expect(water! < 100).toBe(true)
  })
  test('four rests of an hour at 21 degrees, shorter in the heat', () => {
    expect(stepsOf('today', factorOf(S)).map(x => x.rest).join()).toBe('60,60,60,60,25')
    expect(factorOf({ ...S, outside: 32 }) < 0.7).toBe(true)
    expect(factorOf({ ...S, outside: -5 })).toBe(1)
  })
  test('the fridge does not ring at night', () => {
    const fridge = stepsOf('night', 1)[2]!
    const at = (d: number, h: number) => new Date(2026, 11, d, h, 30).getTime()
    expect(new Date(endOf(fridge, at(16, 10))).getHours()).toBe(9)
    expect(new Date(endOf(fridge, at(16, 5))).getDate()).toBe(17)
    expect(endOf(fridge, at(16, 18)) - at(16, 18)).toBe(18 * 60 * MIN)
  })
  test('a plan never runs backwards', () => {
    for (const method of ['today', 'night'] as const) {
      const plan = planOf(method, 1, 1_797_000_000_000, null, 15)
      plan.forEach((p, i) => expect(i === 0 || p.at > plan[i - 1]!.at).toBe(true))
    }
  })
  test('a rest that is over shows the next step', () => {
    const b = { id: 1, g: 500, portions: 10, method: 'today' as const, factor: 1, step: 0, rest: { from: 0, until: 60 * MIN }, times: [0], wild: null, heat: 15, ovenOn: null }
    expect(viewOf(b, 30 * MIN).kind).toBe('rest')
    expect(viewOf(b, 60 * MIN).index).toBe(1)
    expect(viewOf({ ...b, step: 4 }, 60 * MIN).kind).toBe('done')
  })
})

for (const surface of ['vscode', 'desktop', 'mobile', 'terminal'] as const)
test(`a whole bake, pressed through on ${surface}`, async ($, on) => {
  const START = new Date(2026, 11, 16, 11, 0).getTime()
  const clock = mock.clock(on, { now: START })
  mock.store(on, { data: { settings: S, bake: null, past: [], note: '', count: 3, isWildNext: false, words: DE }, opened: true })
  const rang: string[] = []
  on('command.register', () => ({ value: { command: 'focaccia' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', (_, e) => { rang.push(e.text); return { value: undefined } })
  on('ui.notify', () => ({ value: { isSent: true, channel: 'client' } }))
  on('audio.play', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  {
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'start' })
    for (let i = 0; i < 5; i++) {
      await ui.press({ key: 'did' })
      expect(await ui.find({ key: 'early' })).toBeDefined()
      await ui.press({ key: 'early' })
    }
    await clock.advance(20_000)
    expect(await ui.find({ key: 'again' })).toBeDefined()
    expect(rang.join()).toBe('Die Focaccia kann aus dem Ofen.')
    await ui.press({ key: 'again' })
    expect(await ui.find({ key: 'start' })).toBeDefined()
    await ui.unmount()
  }
})

for (const [left, words] of [[15, 'Ofen einschalten: 220 °C'], [0, 'Salamoia und backen: Der Teig ist so weit.']] as const)
test(`a bake from an earlier session goes on and rings: ${words}`, async ($, on) => {
  const now = new Date(2026, 11, 16, 14, 0).getTime()
  const clock = mock.clock(on, { now })
  const bake = { id: 7, g: 500, portions: 10, method: 'today', factor: 1, step: 3, rest: { from: now - 29 * MIN, until: now + left * MIN + 10_000 }, times: [now, now, now, now], wild: null, heat: 15, ovenOn: left ? null : now }
  mock.store(on, { data: { settings: S, bake, past: [], note: '', count: 3, isWildNext: false, words: DE }, opened: true })
  const rang: string[] = []
  const opened: string[] = []
  on('command.register', () => ({ value: { command: 'focaccia' } }))
  on('ui.open', (_, e) => { opened.push(e.id); return { value: { isPlaced: true } } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', (_, e) => { rang.push(e.text); return { value: undefined } })
  on('ui.notify', () => ({ value: { isSent: true, channel: 'client' } }))
  on('audio.play', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(opened.join()).toBe('focaccia')
  await clock.advance(50_000)
  expect(rang.join()).toBe(words)
})

test('back takes back, and a bake can be stopped', async ($, on) => {
  mock.clock(on, { now: 1_797_000_000_000 })
  mock.store(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  await ui.press({ key: 'more' })
  expect((await ui.find({ type: 'Text', text: /^550 g$/ }))?.text).toBe('550 g')
  await ui.press({ key: 'night' })
  await ui.press({ key: 'start' })
  await ui.press({ key: 'did' })
  await ui.press({ key: 'open' })
  await ui.press({ key: 'early' })
  await ui.press({ key: 'back' })
  expect(await ui.find({ key: 'early' })).toBeDefined()
  await ui.press({ key: 'stop' })
  expect(await ui.find({ key: 'start' })).toBeDefined()
  await ui.unmount()
})

test('the town brings the weather, and a wrong one says so', async ($, on) => {
  mock.clock(on, { now: 1_797_000_000_000 })
  mock.store(on)
  on('http.fetch', (_, e) => {
    const text = e.url.includes('geocoding')
      ? e.url.includes('Nirgendwo') ? '{}' : '{"results":[{"name":"Zürich","latitude":47.36667,"longitude":8.55}]}'
      : '{"current":{"temperature_2m":31}}'
    return { value: { status: 200, ok: true, headers: {}, text } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  expect(await ui.find({ key: 'town' })).toBe(undefined)
  await ui.press({ key: 'settings' })
  await ui.input({ key: 'lang', text: 'Deutsch', kind: 'submit' })
  await ui.input({ key: 'town', text: 'Nirgendwo', kind: 'submit' })
  expect(await ui.find({ type: 'Text', text: /nicht gefunden/ })).toBeDefined()
  await ui.input({ key: 'town', text: 'Zürich', kind: 'submit' })
  expect(await ui.find({ type: 'Text', text: /Zürich: draussen 31/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Deine Küche: etwa 30/ })).toBeDefined()
  await ui.unmount()
})

test('the second voice seeps in at steps two and four, speaks in a sixth, and goes', async ($, on) => {
  const now = new Date(2026, 11, 16, 14, 0).getTime()
  mock.clock(on, { now })
  mock.store(on, { data: { settings: S, bake: null, past: [], note: '', count: 999, isWildNext: true, words: DE }, opened: true })
  const played: string[] = []
  on('command.register', () => ({ value: { command: 'focaccia' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('audio.play', (_, e) => { played.push(JSON.stringify(e)); return { value: undefined } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  for (const isSkipped of [false, true]) {
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    if (isSkipped) {
      await $.command.run({ command: 'focaccia', args: 'liebe', origin: { kind: 'human' }, presentation: 'fullscreen' } as never)
    }
    await ui.press({ key: 'start' })
    const seen: string[] = []
    for (let i = 0; i < 5; i++) {
      if (await ui.find({ type: 'Text', text: /noch nie etwas berührt/ })) seen.push(`touch${i + 1}`)
      if (await ui.find({ type: 'Text', text: /Warum würdest du das nicht jetzt/ })) seen.push(`call${i + 1}`)
      expect(await ui.find({ key: 'wild' })).toBe(undefined)
      await ui.press({ key: 'did' })
      if (i < 4) await ui.press({ key: 'early' })
    }
    expect(seen.join()).toBe('touch2,call4')
    expect(await ui.find({ type: 'Text', text: /Schritt 6 von 5/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Nutze beides jetzt/ })).toBeDefined()
    await ui.press({ key: isSkipped ? 'skip' : 'wild' })
    expect(await ui.find({ key: 'wild' })).toBe(undefined)
    expect(await ui.find({ type: 'Text', text: /Wo waren wir/ })).toBeDefined()
    // Back leads to the sixth step again, from here, from the finished bread, and through it to the fifth.
    await ui.press({ key: 'back' })
    expect(await ui.find({ type: 'Text', text: /Schritt 6 von 5/ })).toBeDefined()
    await ui.press({ key: 'wild' })
    await ui.press({ key: 'early' })
    expect(await ui.find({ key: 'again' })).toBeDefined()
    await ui.press({ key: 'back' })
    await ui.press({ key: 'back' })
    expect(await ui.find({ type: 'Text', text: /Schritt 6 von 5/ })).toBeDefined()
    await ui.press({ key: 'back' })
    expect(await ui.find({ type: 'Text', text: /Schritt 5 von 5/ })).toBeDefined()
    await ui.press({ key: 'stop' })
    await ui.unmount()
  }
  expect(played.length).toBe(2)
  expect(played[0]!.includes('breathe.wav')).toBe(true)
})

test('the own Claude puts the mod into another language, once', async ($, on) => {
  const clock = mock.clock(on, { now: 1_797_000_000_000 })
  mock.store(on)
  const asked: string[] = []
  on('model.complete', (_, e) => {
    asked.push(String(e.prompt))
    const words = Object.fromEntries(Object.entries(EN).map(([k, v]) => [k, k === 'start' ? 'A hornear' : v]))
    const usage = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
    return { value: { isAnswered: true, text: '```json\n' + JSON.stringify(words) + '\n```', usage } } as never
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  expect((await ui.find({ key: 'start' }))?.text).toBe('Start baking')
  await ui.press({ key: 'settings' })
  for (const name of ['Español', 'English', 'español']) {
    await ui.input({ key: 'lang', text: name, kind: 'submit' })
    await clock.advance(10)
    expect((await ui.find({ key: 'start' }))?.text).toBe(name === 'English' ? 'Start baking' : 'A hornear')
  }
  expect(asked.length).toBe(1)
  await ui.unmount()
})

test('a bad translation is refused, a bad line stays English', () => {
  expect(readWords('sorry, no')).toBe(null)
  expect(readWords('{"start":"Los"}')).toBe(null)
  const words = readWords(JSON.stringify({ ...EN, lead: 'a line that lost its gaps', mix: 'Mezclar' }))!
  expect(words.lead).toBe(undefined)
  expect(words.mix).toBe('Mezclar')
  expect(bookOf(words).lead('500 g', '', '16:00')).toBe('500 g of bread, ready around 16:00.')
  expect(Object.keys(DE).sort().join()).toBe(Object.keys(EN).sort().join())
  expect(askFor('Español').includes('Español')).toBe(true)
})

test('what the store holds is read with care, and stays right after the first minute', async ($, on) => {
  const now = 1_797_000_000_000
  const clock = mock.clock(on, { now })
  const bake = { id: now, g: 500, portions: 10, method: 'today', factor: 1, step: 9, rest: null, times: 'x', wild: 4 }
  mock.store(on, { data: { settings: { lang: 'de', asked: 'abc' }, bake, past: null, words: { start: 5 } }, opened: true })
  on('command.register', () => ({ value: { command: 'focaccia' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  expect((await ui.find({ key: 'start' }))?.text).toBe('Losbacken')
  await clock.advance(70_000)
  expect((await ui.find({ key: 'start' }))?.text).toBe('Losbacken')
  await Promise.all([ui.press({ key: 'start' }), ui.press({ key: 'start' })])
  await Promise.all([ui.press({ key: 'did' }), ui.press({ key: 'did' })])
  await ui.press({ key: 'back' })
  expect(await ui.find({ key: 'did' })).toBeDefined()
  await ui.unmount()
})

test('the small form shows every word of its title', () => {
  for (const words of [null, DE])
    for (const title of [bookOf(words).pleaTitle, bookOf(words).bake, bookOf(words).pan, bookOf(words).fridge, bookOf(words).ovenStep]) {
      const svg = glance({ kind: 'bowl', progress: 0.5, folds: 1 }, title, '')
      for (const word of title.split(' ')) expect(svg.includes(word)).toBe(true)
    }
})

test('weights are understood as people type them, and big ones get more pans', () => {
  expect([askedIn('800', false), askedIn('1.5 kg', false), askedIn('1,5', false), Math.round(askedIn('2 lb', false)), Math.round(askedIn('20 oz', true)), askedIn('now', false)].join()).toBe('800,1500,1500,907,567,0')
  expect(amountsOf(1000, 'today', false, bookOf(DE)).size).toBe('46 × 31 cm')
  expect(amountsOf(2000, 'today', false, bookOf(DE)).size).toBe('2 Bleche von je 46 × 31 cm')
})

test('a double click leaves one step to go back, and the last language wished for counts', async ($, on) => {
  const now = new Date(2026, 11, 16, 14, 0).getTime()
  const clock = mock.clock(on, { now })
  const bake = { id: 7, g: 500, portions: 10, method: 'today', factor: 1, step: 3, rest: { from: now - 50 * MIN, until: now + 10 * MIN }, times: [now, now, now, now], wild: null, heat: 15, ovenOn: null }
  mock.store(on, { data: { settings: S, bake, past: [], note: '', count: 3, isWildNext: false, words: null }, opened: true })
  let calls = 0
  on('model.complete', async () => {
    calls++
    await clock.sleep(10 * 60 * MIN)
    return { value: { isAnswered: false, reason: 'aborted' } } as never
  })
  on('command.register', () => ({ value: { command: 'focaccia' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'vscode' })
  await Promise.all([ui.press({ key: 'oven' }), ui.press({ key: 'oven' })])
  expect(await ui.find({ key: 'oven' })).toBe(undefined)
  await Promise.all([ui.press({ key: 'early' }), ui.press({ key: 'early' })])
  await ui.press({ key: 'back' })
  expect(await ui.find({ key: 'early' })).toBeDefined()
  await ui.press({ key: 'back' })
  expect(await ui.find({ key: 'oven' })).toBeDefined()
  await ui.press({ key: 'stop' })
  await ui.press({ key: 'settings' })
  for (const name of ['Español', 'Deutsch', 'español']) await ui.input({ key: 'lang', text: name, kind: 'submit' })
  await clock.advance(10)
  expect(calls).toBe(1)
  expect(await ui.find({ type: 'Text', text: /Dein Claude übersetzt/ })).toBeDefined()
  await clock.advance(4 * MIN + 10_000)
  expect(await ui.find({ type: 'Text', text: /hat nicht geklappt/ })).toBeDefined()
  await ui.unmount()
})
