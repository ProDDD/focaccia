import { GUIDES } from './guides'
import type { Row } from './recipe'

// One page of a food magazine, drawn as SVG: a picture from edge to edge, a
// serif headline, hairlines, figures that line up. It brings its own paper, so
// it reads the same over a light and a dark theme.
const DAY = { INK: '#17150F', GRAY: '#6A665B', RULE: '#D9D6CC', PAPER: '#FFFFFF', OIL: '#6F7412' }
// The page of the second voice: the same magazine with the lights out.
const NIGHT = { INK: '#FFF6E3', GRAY: '#C9BDA5', RULE: '#3A3429', PAPER: '#0B0A08', OIL: '#F0A04B' }
const { INK, GRAY, PAPER } = DAY
const SERIF = `'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif`
const SANS = `-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif`
const M = 24

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const f = (n: number) => +n.toFixed(1)
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

type TextStyle = { size?: number; weight?: number; color?: string; face?: string; anchor?: 'start' | 'middle' | 'end'; italic?: boolean; track?: number }
export const text = (x: number, y: number, s: string, o: TextStyle = {}) =>
  `<text x="${f(x)}" y="${f(y)}" font-family="${o.face ?? SERIF}" font-size="${o.size ?? 16}" font-weight="${o.weight ?? 400}" fill="${o.color ?? INK}"` +
  `${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.italic ? ' font-style="italic"' : ''}${o.track ? ` letter-spacing="${o.track}"` : ''} style="font-variant-numeric:tabular-nums lining-nums">${esc(s)}</text>`

/** Breaks words into lines by an estimate of the serif's width. */
export const wrap = (s: string, width: number, size: number) => {
  const most = width / (size * 0.485)
  const lines: string[] = []
  let line = ''
  for (const word of s.split(' ')) {
    if (line && line.length + word.length + 1 > most) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  return line ? [...lines, line] : lines
}

// ---- The picture ----

export type Scene =
  | { kind: 'bowl'; progress: number; folds: number }
  | { kind: 'tray'; portions: number; bake: number; oil: number; rise?: number }
  | { kind: 'guide'; id: 'falten' | 'mischen' | 'blech' | 'salamoia' }
  | { kind: 'heart'; breath: { in: string; out: string } | null }

const DEFS = `<defs>
<linearGradient id="table" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3A3832"/><stop offset="1" stop-color="#191815"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#45443F"/><stop offset=".5" stop-color="#2A2926"/><stop offset="1" stop-color="#383732"/></linearGradient>
<radialGradient id="raw" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#FAF1DC"/><stop offset=".6" stop-color="#EFDFBC"/><stop offset="1" stop-color="#D3BB86"/></radialGradient>
<radialGradient id="crust" cx=".45" cy=".4" r=".75"><stop offset="0" stop-color="#EDB75A"/><stop offset=".6" stop-color="#D98F35"/><stop offset=".88" stop-color="#B8691F"/><stop offset="1" stop-color="#8A4712"/></radialGradient>
<radialGradient id="pit"><stop offset="0" stop-color="#A98749" stop-opacity=".8"/><stop offset=".6" stop-color="#BFA062" stop-opacity=".5"/><stop offset="1" stop-color="#DCC690" stop-opacity="0"/></radialGradient>
<radialGradient id="pitbaked"><stop offset="0" stop-color="#5A2B06"/><stop offset=".6" stop-color="#864612" stop-opacity=".85"/><stop offset="1" stop-color="#C27C2C" stop-opacity="0"/></radialGradient>
<radialGradient id="oilraw"><stop offset="0" stop-color="#B89B2A" stop-opacity=".85"/><stop offset=".75" stop-color="#CDB548" stop-opacity=".6"/><stop offset="1" stop-color="#DCCB74" stop-opacity="0"/></radialGradient>
<radialGradient id="oilbaked"><stop offset="0" stop-color="#A87A10" stop-opacity=".75"/><stop offset=".7" stop-color="#C6951F" stop-opacity=".5"/><stop offset="1" stop-color="#D9A93B" stop-opacity="0"/></radialGradient>
<radialGradient id="clay" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".8" stop-color="#E9E6DE"/><stop offset="1" stop-color="#BDB8AB"/></radialGradient>
<radialGradient id="hollow"><stop offset=".6" stop-color="#E4E0D5"/><stop offset="1" stop-color="#B3AD9E"/></radialGradient>
<filter id="bumps" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".034" numOctaves="3" seed="12" result="n"/><feDiffuseLighting in="n" surfaceScale="3" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1=".95" k2=".24" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in"/></filter>
<filter id="silk" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="3" seed="4" result="n"/><feDiffuseLighting in="n" surfaceScale="3.2" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1=".75" k2=".38" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in"/></filter>
<filter id="toast" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="21" result="n"/><feColorMatrix in="n" values="0 0 0 0 .4  0 0 0 0 .17  0 0 0 0 .02  2.8 0 0 0 -1.2" result="c"/><feComposite in="c" in2="SourceGraphic" operator="in"/></filter>
<filter id="soft" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="8"/></filter>
<radialGradient id="ember"><stop offset="0" stop-color="#E8832A" stop-opacity=".85"/><stop offset=".5" stop-color="#E8832A" stop-opacity=".42"/><stop offset=".75" stop-color="#E8832A" stop-opacity=".12"/><stop offset="1" stop-color="#E8832A" stop-opacity="0"/></radialGradient>
<radialGradient id="light"><stop offset="0" stop-color="#FFFBEF" stop-opacity=".95"/><stop offset="1" stop-color="#FFFBEF" stop-opacity="0"/></radialGradient>
<radialGradient id="shade"><stop offset="0" stop-color="#C9A868" stop-opacity=".5"/><stop offset="1" stop-color="#C9A868" stop-opacity="0"/></radialGradient>
<filter id="haze" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="1.1"/></filter>
</defs>`

/** A closed curve through points around a rounded box, pushed in and out a little, as dough sits. */
const blob = (cx: number, cy: number, w: number, h: number, wobble: number, seed: number, square = 3.4) => {
  const roll = dice(seed)
  const n = 30
  const at = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const r = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square) * (1 + (roll() - 0.5) * wobble)
    return [cx + (c * r * w) / 2, cy + (s * r * h) / 2] as const
  })
  const mid = (a: readonly [number, number], b: readonly [number, number]) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`
  return `M${mid(at[n - 1]!, at[0]!)}` + at.map((p, i) => `Q${f(p[0])} ${f(p[1])} ${mid(p, at[(i + 1) % n]!)}`).join('') + 'Z'
}

const bowl = (w: number, h: number, s: Extract<Scene, { kind: 'bowl' }>) => {
  const cx = w / 2
  const cy = h / 2
  const R = h * 0.42
  const r = R * (0.58 + 0.29 * s.progress)
  const roll = dice(41)
  const body = blob(cx, cy, r * 2, r * 2, 0.05, 11, 2.15)
  // Each fold leaves a soft crease towards the middle. They close as the dough rises.
  const count = s.folds > 0 ? 6 : 0
  const creases = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + 0.4
    const at = (angle: number, share: number) => `${f(cx + Math.cos(angle) * r * share)} ${f(cy + Math.sin(angle) * r * share)}`
    return `<path d="M${at(a, 0.96)}Q${at(a + 0.75, 0.72)} ${at(a + 1.25, 0.16)}" fill="none" stroke="#A88B4F" stroke-width="5" stroke-linecap="round"/><path d="M${at(a + 0.09, 0.95)}Q${at(a + 0.84, 0.71)} ${at(a + 1.34, 0.17)}" fill="none" stroke="#FFF8E6" stroke-width="4" stroke-linecap="round"/>`
  }).join('')
  const bubbles = Array.from({ length: Math.round(26 * s.progress) }, () => {
    const a = roll() * Math.PI * 2
    const d = Math.sqrt(roll()) * r * 0.84
    const q = 1.6 + roll() ** 2 * 6
    const x = f(cx + Math.cos(a) * d)
    const y = f(cy + Math.sin(a) * d)
    return `<ellipse cx="${f(x + 0.8)}" cy="${f(y + 1.2)}" rx="${f(q)}" ry="${f(q * 0.9)}" fill="#B39863" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="${f(q)}" ry="${f(q * 0.9)}" fill="#FBF3DF"/>`
  }).join('')
  return `<ellipse cx="${cx + 9}" cy="${f(cy + 13)}" rx="${f(R * 1.02)}" ry="${f(R)}" fill="#000" opacity=".55" filter="url(#soft)"/>
<circle cx="${cx}" cy="${cy}" r="${f(R)}" fill="url(#clay)"/><circle cx="${cx}" cy="${cy}" r="${f(R * 0.94)}" fill="url(#hollow)"/>
<path d="${blob(cx + 4, cy + 7, r * 2, r * 2, 0.05, 11, 2.15)}" fill="#5F5338" opacity=".5" filter="url(#soft)"/>
<path d="${body}" fill="url(#raw)" filter="url(#silk)"/><g filter="url(#haze)" opacity="${f(0.8 - s.progress * 0.6)}">${creases}</g><g opacity=".8" filter="url(#haze)">${bubbles}</g>`
}

const tray = (w: number, h: number, s: Extract<Scene, { kind: 'tray' }>) => {
  const roll = dice(97)
  const tw = Math.min(w - 2 * M, h * 1.62)
  const th = h - 32
  const x0 = (w - tw) / 2
  const y0 = 16
  // One dimple is one portion. The slab grows with them until the tray is full.
  let cols = 1
  let rows = s.portions
  for (let c = 2; c <= 10; c++) {
    const r = Math.ceil(s.portions / c)
    if (Math.abs(c / r - 1.5) < Math.abs(cols / rows - 1.5)) [cols, rows] = [c, r]
  }
  const cell = Math.min((tw - 34) / (cols + 0.45), (th - 34) / (rows + 0.45), h * 0.21)
  // While it rests on the tray the dough has no dimples yet: it only spreads, and bubbles rise.
  const rise = s.rise
  const puff = rise === undefined ? 1 : 0.9 + 0.1 * rise
  const sw = (cols + 0.45) * cell * puff
  const sh = (rows + 0.45) * cell * puff
  const cx = w / 2
  const cy = h / 2
  const isBaked = s.bake >= 0.5
  const shape = blob(cx, cy, sw, sh, 0.022, 5, 5.5)
  const pits: string[] = []
  const pools: string[] = []
  const shine: string[] = []
  const bubbles =
    rise === undefined
      ? ''
      : Array.from({ length: Math.round(34 * rise) }, () => {
          const x = cx + (roll() - 0.5) * sw * 0.84
          const y = cy + (roll() - 0.5) * sh * 0.82
          const q = 1.8 + roll() ** 2 * 8
          return `<ellipse cx="${f(x + 0.9)}" cy="${f(y + 1.5)}" rx="${f(q)}" ry="${f(q * 0.85)}" fill="#B39863" opacity=".55"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(q)}" ry="${f(q * 0.85)}" fill="#FBF3DF"/>`
        }).join('')
  for (let i = 0; i < (rise === undefined ? s.portions : 0); i++) {
    const r = Math.floor(i / cols)
    const inRow = r === rows - 1 ? s.portions - cols * (rows - 1) : cols
    const step = (cols * cell) / inRow
    const x = cx - (cols * cell) / 2 + step * ((i % cols) + 0.5) + (roll() - 0.5) * cell * 0.2
    const y = cy - (rows * cell) / 2 + cell * (r + 0.5) + (roll() - 0.5) * cell * 0.2
    const q = cell * (0.3 + roll() * 0.07)
    const seed = 200 + i * 17
    pits.push(`<path d="${blob(x, y, q * 2.3, q * 2, 0.3, seed, 2)}" fill="url(#${isBaked ? 'pitbaked' : 'pit'})"/>`)
    // A lit lower rim makes the dimple read as a hollow.
    pits.push(`<path d="M${f(x - q * 0.75)} ${f(y + q * 0.62)}Q${f(x)} ${f(y + q * 1.12)} ${f(x + q * 0.78)} ${f(y + q * 0.55)}" fill="none" stroke="${isBaked ? '#FFDF9C' : '#FFFAEC'}" stroke-width="${f(cell * 0.06)}" stroke-linecap="round" opacity=".6"/>`)
    if (s.oil > i / s.portions) {
      pools.push(`<path d="${blob(x + q * 0.05, y + q * 0.1, q * 1.7, q * 1.3, 0.35, seed + 5, 2)}" fill="url(#${isBaked ? 'oilbaked' : 'oilraw'})"/>`)
      shine.push(`<path d="M${f(x - q * 0.45)} ${f(y - q * 0.05)}Q${f(x - q * 0.25)} ${f(y - q * 0.36)} ${f(x + q * 0.12)} ${f(y - q * 0.34)}" fill="none" stroke="#FFFDEB" stroke-width="${f(Math.max(1, cell * 0.035))}" stroke-linecap="round" opacity=".85"/>`)
    }
  }
  const flakes = isBaked
    ? Array.from({ length: Math.round(s.portions * 5) }, () => {
        const x = cx + (roll() - 0.5) * sw * 0.88
        const y = cy + (roll() - 0.5) * sh * 0.86
        const q = 0.7 + roll() ** 2 * 1.7
        return `<path d="M${f(x - q)} ${f(y)}L${f(x - q * 0.2)} ${f(y - q * 0.9)}L${f(x + q)} ${f(y - q * 0.2)}L${f(x + q * 0.3)} ${f(y + q * 0.8)}Z" fill="#FFFDF6" opacity="${f(0.55 + roll() * 0.4)}"/>`
      }).join('')
    : ''
  return `<rect x="${f(x0 + 6)}" y="${y0 + 8}" width="${f(tw)}" height="${f(th)}" rx="12" fill="#000" opacity=".6" filter="url(#soft)"/>
<rect x="${f(x0)}" y="${y0}" width="${f(tw)}" height="${f(th)}" rx="12" fill="#63615A"/><rect x="${f(x0 + 3)}" y="${y0 + 3}" width="${f(tw - 6)}" height="${f(th - 6)}" rx="9" fill="url(#steel)"/><rect x="${f(x0 + 9)}" y="${y0 + 9}" width="${f(tw - 18)}" height="${f(th - 18)}" rx="5" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>
<path d="${blob(cx + 4, cy + 6, sw * 1.01, sh * 1.02, 0.022, 5, 5.5)}" fill="#000" opacity=".65" filter="url(#soft)"/>
<g filter="url(#${isBaked ? 'bumps' : 'silk'})"><path d="${shape}" fill="url(#${isBaked ? 'crust' : 'raw'})"/>${pits.join('')}</g>${isBaked ? `<path d="${shape}" filter="url(#toast)" opacity=".7"/>` : ''}${bubbles ? `<g opacity=".85" filter="url(#haze)">${bubbles}</g>` : ''}<g filter="url(#haze)">${pools.join('')}</g>${shine.join('')}${flakes}`
}

/** The second voice: dough in the shape of a heart, lit from within. It breathes, four seconds in and six out. */
const heart = (w: number, h: number, s: Extract<Scene, { kind: 'heart' }>) => {
  const cx = w / 2
  const k = (h * 0.74) / 100
  const at = (x: number, y: number) => `${f(cx + x * k)} ${f(h * 0.52 + y * k)}`
  const d = `M${at(0, 46)}C${at(-18, 32)} ${at(-58, 8)} ${at(-54, -22)}C${at(-51, -48)} ${at(-14, -52)} ${at(0, -24)}C${at(14, -52)} ${at(51, -48)} ${at(54, -22)}C${at(58, 8)} ${at(18, 32)} ${at(0, 46)}Z`
  const style = s.breath
    ? `<style>.b,.g{transform-box:fill-box;transform-origin:center;animation:b 10s ease-in-out infinite}.i{animation:i 10s linear infinite}.o{animation:o 10s linear infinite}@keyframes b{0%{transform:scale(.72)}40%{transform:scale(1.06)}100%{transform:scale(.72)}}@keyframes i{0%{opacity:0}6%{opacity:1}34%{opacity:1}40%{opacity:0}100%{opacity:0}}@keyframes o{0%{opacity:0}40%{opacity:0}46%{opacity:1}92%{opacity:1}100%{opacity:0}}@keyframes e{0%{opacity:.35}40%{opacity:1}100%{opacity:.35}}@media (prefers-reduced-motion:reduce){.b{animation:none}.g{animation:e 10s ease-in-out infinite}}</style>`
    : ''
  const words = s.breath
    ? `<g class="i">${text(cx, h * 0.53, s.breath.in, { size: 30, weight: 700, color: '#6B4A12', anchor: 'middle', italic: true })}</g><g class="o">${text(cx, h * 0.53, s.breath.out, { size: 30, weight: 700, color: '#6B4A12', anchor: 'middle', italic: true })}</g>`
    : ''
  // No filter on what moves: it would be worked out anew for every frame, for as long as the bread bakes.
  const soft = (x: number, y: number, rx: number, ry: number, fill: string) => `<ellipse cx="${f(cx + x * k)}" cy="${f(h * 0.52 + y * k)}" rx="${f(rx * k)}" ry="${f(ry * k)}" fill="url(#${fill})"/>`
  const dough = [soft(-27, -24, 24, 16, 'light'), soft(22, -27, 20, 12, 'light'), soft(6, 4, 26, 15, 'light'), soft(-14, 12, 22, 12, 'shade'), soft(32, -4, 18, 16, 'shade'), soft(2, -14, 12, 14, 'shade'), soft(8, 28, 14, 12, 'shade')].join('')
  return `${style}<g class="g">${soft(0, -4, 104, 82, 'ember')}</g><g class="b"><path d="${d}" fill="url(#raw)"/>${dough}</g>${words}`
}

const badge = (x: number, y: number, n: number) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="20" fill="#17150F"/>${text(x, y + 8.5, String(n), { size: 25, weight: 700, color: '#FFFFFF', anchor: 'middle' })}`

/** Numbers on panels side by side, and a frame that walks through them three times and then rests. */
const order = (w: number, h: number, n: number) => {
  const pw = w / n
  const each = 100 / n
  const style = `<style>.f{opacity:0;animation:f ${n * 2.5}s ease-in-out 3}@keyframes f{0%{opacity:0}${f(each * 0.14)}%{opacity:1}${f(each * 0.86)}%{opacity:1}${f(each)}%{opacity:0}100%{opacity:0}}@media (prefers-reduced-motion:reduce){.f{animation:none}}</style>`
  return (
    style +
    Array.from({ length: n }, (_, i) =>
      `<rect class="f" style="animation-delay:${f(i * 2.5)}s" x="${f(i * pw + 6)}" y="6" width="${f(pw - 12)}" height="${f(h - 12)}" rx="10" fill="none" stroke="#6F7412" stroke-width="7"/>${badge(i * pw + 36, 36, i + 1)}`,
    ).join('')
  )
}

/**
 * A slideshow that runs by itself: hands full of dough press no button. Each
 * slide stays for three and a half seconds. Where nothing moves, the first one
 * shows. Under reduced motion it goes on: only the opacity changes, and the
 * steps are in it.
 */
const SLIDE = 3.5
const FADE = 0.25
const slideshow = (w: number, h: number, slides: readonly string[]) => {
  const n = slides.length
  const each = 100 / n
  const fade = (FADE / (n * SLIDE)) * 100
  const style = `<rect width="${w}" height="${h}" fill="#FDF6E5"/><style>.s{opacity:0;animation:s ${n * SLIDE}s linear infinite}.s0{opacity:1}@keyframes s{0%{opacity:1}${f(each - fade)}%{opacity:1}${f(each)}%{opacity:0}${f(100 - fade)}%{opacity:0}100%{opacity:1}}</style>`
  const x0 = w / 2 - ((n - 1) * 22) / 2
  const pill = `<rect x="${f(x0 - 16)}" y="${f(h - 34)}" width="${f((n - 1) * 22 + 32)}" height="28" rx="14" fill="#FDF6E3" opacity=".92"/>`
  const dots = (isOn: (i: number) => boolean) =>
    Array.from({ length: n }, (_, i) => `<circle cx="${f(x0 + i * 22)}" cy="${f(h - 20)}" r="6" fill="#17150F" opacity="${isOn(i) ? 1 : 0.22}"/>`).join('')
  return (
    style +
    slides
      .map((svg, k) => `<g class="s s${k}" style="animation-delay:${f((k - n) * SLIDE)}s">${svg}${badge(40, 40, k + 1)}${k === n - 1 ? text(w - 26, h - 26, '4×', { size: 54, weight: 700, color: '#17150F', anchor: 'end' }) : ''}${pill}${dots(i => i === k)}</g>`)
      .join('')
  )
}

/** How tall a picture stands, as a share of the page's width. A guide keeps its own shape. */
const ratioOf = (scene: Scene, ratio: number) => {
  const g = scene.kind === 'guide' ? GUIDES[scene.id] : undefined
  return g ? g.h / g.w : ratio
}
const paint = (w: number, h: number, scene: Scene): string => {
  if (scene.kind !== 'guide') return stage(w, h, scene)
  const g = GUIDES[scene.id]
  return g ? `<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 ${g.w} ${g.h}" preserveAspectRatio="xMidYMid slice">${g.slides ? slideshow(g.w, g.h, g.slides) : g.svg + order(g.w, g.h, 2)}</svg>` : stage(w, h, scene.id === 'salamoia' ? { kind: 'tray', portions: 10, bake: 0, oil: 1, rise: 1 } : { kind: 'bowl', progress: 0.9, folds: 1 })
}
const stage = (w: number, h: number, scene: Exclude<Scene, { kind: 'guide' }>) =>
  `<rect width="${w}" height="${h}" fill="${scene.kind === 'heart' ? '#0B0A08' : 'url(#table)'}"/>` +
  (scene.kind === 'bowl' ? bowl(w, h, scene) : scene.kind === 'tray' ? tray(w, h, scene) : heart(w, h, scene))

// ---- The page ----

export type Block =
  | { kind: 'kicker'; text: string }
  | { kind: 'title'; text: string }
  | { kind: 'figure'; text: string; after: string }
  | { kind: 'lead'; text: string }
  | { kind: 'body'; text: string }
  | { kind: 'notice'; text: string; after?: string }
  | { kind: 'table'; head: string; note?: string; rows: Row[] }
  | { kind: 'plan'; head: string; rows: { time: string; name: string; state: 'past' | 'now' | 'next' }[] }
  | { kind: 'fine'; text: string }
  | { kind: 'leak'; text: string }
  | { kind: 'plea'; lines: { text: string; isStrong: boolean }[]; end: string }

/** A guide on its own: it keeps running while the page below it is drawn again, minute by minute. */
export const picture = (width: number, scene: Scene) => {
  const W = Math.round(width)
  const H = Math.round(W * ratioOf(scene, 0.5))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${scene.kind === 'guide' && GUIDES[scene.id] ? '' : DEFS}${paint(W, H, scene)}</svg>`
}

export function page(width: number, ratio: number, scene: Scene | null, blocks: Block[], isNight = false) {
  const { INK, GRAY, RULE, PAPER, OIL } = isNight ? NIGHT : DAY
  const put = (x: number, y: number, s: string, o: TextStyle = {}) => text(x, y, s, { color: INK, ...o })
  const W = Math.round(width)
  const ph = scene ? Math.round(W * ratioOf(scene, ratio)) : 0
  const right = W - M
  const room = W - 2 * M
  const out: string[] = []
  let y = ph + (scene ? 8 : 4)
  const rule = (color = RULE, w = 1) => out.push(`<rect x="${M}" y="${f(y)}" width="${room}" height="${w}" fill="${color}"/>`)
  for (const b of blocks) {
    if (b.kind === 'plea') {
      y += 6
      for (const { text: part, isStrong } of b.lines) {
        const size = isStrong ? 27 : 18.5
        y += isStrong ? 10 : 8
        // A strong line gives each of its sentences a line of its own.
        const sentences = isStrong ? part.split(/(?<=[.!?。])\s+/) : [part]
        for (const line of sentences.flatMap(one => wrap(one, room, isStrong ? size * 1.08 : size))) {
          y += size * (isStrong ? 1.2 : 1.46)
          out.push(put(M, y, line, { size, weight: isStrong ? 700 : 400 }))
        }
        y += isStrong ? 10 : 6
      }
      y += 14
      for (const line of b.end.split(/(?<=[.!?。])\s+/).flatMap(one => wrap(one, room, 33))) {
        y += 36
        out.push(put(M, y, line, { size: 30, weight: 700, color: OIL }))
      }
    } else if (b.kind === 'leak') {
      // The dark page of the second voice, seeping into the white one from edge to edge.
      const lines = wrap(b.text, room, 18)
      y += 18
      const h = lines.length * 26 + 38
      out.push(`<rect x="0" y="${f(y)}" width="${W}" height="${h}" fill="${NIGHT.PAPER}"/>`)
      lines.forEach((line, i) => out.push(put(M, y + 38 + i * 26, line, { size: 18, color: NIGHT.INK })))
      y += h
    } else if (b.kind === 'kicker') {
      y += 26
      out.push(put(M, y, b.text, { size: 13, weight: 600, color: OIL, face: SANS }))
    } else if (b.kind === 'title') {
      const size = b.text.length > 18 ? 30 : b.text.length > 12 ? 36 : 46
      y += 4
      for (const line of wrap(b.text, room, size * 1.12)) {
        y += size * 1.04
        out.push(put(M - 1, y, line, { size, weight: 700, track: -0.6 }))
      }
      y += 4
    } else if (b.kind === 'figure') {
      const size = Math.min(72, room / (b.text.length * 0.53))
      y += size * 0.86 + 8
      out.push(put(M - 2, y, b.text, { size, weight: 700, track: -1.5 }))
      y += 4
      for (const line of wrap(b.after, room, 18)) {
        y += 24
        out.push(put(M, y, line, { size: 18, italic: true, color: GRAY }))
      }
      y += 4
    } else if (b.kind === 'lead' || b.kind === 'body') {
      const size = b.kind === 'lead' ? 19 : 17
      y += 4
      // Italics run narrower than the upright.
      for (const line of wrap(b.text, room, b.kind === 'lead' ? size * 0.92 : size)) {
        y += size * 1.42
        out.push(put(M, y, line, { size, italic: b.kind === 'lead', color: b.kind === 'lead' ? GRAY : INK }))
      }
      y += 6
    } else if (b.kind === 'notice') {
      y += 18
      const h = b.after ? 62 : 42
      out.push(`<rect x="${M}" y="${f(y)}" width="${room}" height="${h}" fill="${INK}"/>`, put(M + 14, y + 27, b.text, { size: 17, weight: 700, color: PAPER }))
      if (b.after) out.push(put(M + 14, y + 48, b.after, { size: 13, color: '#CFCBBE', face: SANS }))
      y += h + 2
    } else if (b.kind === 'table') {
      y += 22
      rule(INK, 2)
      y += 26
      out.push(put(M, y, b.head, { size: 18, weight: 700 }))
      if (b.note) out.push(put(right, y, b.note, { size: 14, italic: true, color: GRAY, anchor: 'end' }))
      y += 11
      for (const row of b.rows) {
        rule()
        const h = row.hint ? 48 : 32
        out.push(put(M, y + 22, row.name, { size: 17 }))
        if (row.pct) out.push(put(right - 92, y + 22, row.pct, { size: 13, color: GRAY, face: SANS, anchor: 'end' }))
        out.push(put(right, y + 22, row.amount, { size: 17, weight: 700, anchor: 'end' }))
        if (row.hint) out.push(put(M, y + 39, row.hint, { size: 13, color: GRAY, face: SANS }))
        y += h
      }
    } else if (b.kind === 'plan') {
      y += 22
      rule(INK, 2)
      y += 26
      out.push(put(M, y, b.head, { size: 18, weight: 700 }))
      y += 11
      for (const row of b.rows) {
        rule()
        const color = row.state === 'past' ? GRAY : INK
        // Name and time share the line: where it is short, both get smaller.
        const size = Math.max(12, Math.min(17, room / ((row.name.length + row.time.length + 2) * 0.52)))
        out.push(put(M, y + 22, row.name, { size, weight: row.state === 'now' ? 700 : 400, color }))
        out.push(put(right, y + 22, row.time, { size, weight: row.state === 'now' ? 700 : 400, color, anchor: 'end' }))
        y += 32
      }
    } else {
      y += 10
      for (const line of wrap(b.text, room, 12.5)) {
        y += 18
        out.push(put(M, y, line, { size: 12.5, color: GRAY, face: SANS }))
      }
    }
  }
  const H = Math.round(y + 22)
  const art = scene
    ? `<svg x="0" y="0" width="${W}" height="${ph}" viewBox="0 0 ${W} ${ph}">${paint(W, ph, scene)}</svg>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="${PAPER}"/>${art}${out.join('')}</svg>`
}

/** The small form: the picture behind, the next clock time in front. */
export const glance = (scene: Scene, big: string, small: string) => {
  const longest = Math.max(...big.split(' ').map(w => w.length))
  // As large as it goes with every word on at most three lines.
  let size = Math.min(42, 132 / (Math.min(big.length, Math.max(longest, 9)) * 0.55))
  while (size > 13 && wrap(big, 132, size * 1.1).length > 3) size -= 1
  const head = wrap(big, 132, size * 1.1).slice(0, 3)
  const top = [78, 60, 50][head.length - 1] ?? 50
  return `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="150" viewBox="0 0 260 150">${DEFS}<rect width="260" height="150" fill="${PAPER}"/><svg x="0" y="0" width="104" height="150" viewBox="52 0 104 150">${paint(208, 150, scene)}</svg>${head.map((l, i) => text(118, top + i * size * 1.02, l, { size, weight: 700, track: -0.6 })).join('')}${wrap(small, 130, 14).slice(0, 2).map((l, i) => text(119, top + (head.length - 1) * size * 1.02 + 22 + i * 18, l, { size: 14, italic: true, color: GRAY })).join('')}</svg>`
}

/** The same page as plain lines, for a terminal and for a reader that cannot see it. */
export const plain = (blocks: Block[]): { text: string; isStrong: boolean; isDim: boolean }[] =>
  blocks.flatMap(b => {
    const line = (s: string, isStrong = false, isDim = false) => ({ text: s, isStrong, isDim })
    if (b.kind === 'table')
      return [line(''), line(b.head, true), ...b.rows.map(r => line(`${r.name}  ${r.amount}${r.pct ? `  (${r.pct})` : ''}${r.hint ? `  ${r.hint}` : ''}`))]
    if (b.kind === 'plan') return [line(''), line(b.head, true), ...b.rows.map(r => line(`${r.time}  ${r.name}`, r.state === 'now', r.state === 'past'))]
    if (b.kind === 'plea') return [...b.lines.map(l => line(l.text, l.isStrong)), line(b.end, true)]
    if (b.kind === 'leak') return [line(''), line(b.text, true), line('')]
    if (b.kind === 'figure') return [line(b.text, true), line(b.after)]
    if (b.kind === 'notice') return [line(b.text, true), ...(b.after ? [line(b.after)] : [])]
    return [line(b.text, b.kind === 'title', b.kind === 'fine' || b.kind === 'kicker')]
  })
