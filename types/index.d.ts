export type Method = 'today' | 'night'
export type Town = { name: string; lat: number; lon: number }
export type Settings = {
  asked: number
  method: Method
  imperial: boolean
  /** The language as the person typed it. */
  lang: string
  feel: number
  /** Minutes the oven needs to get hot. */
  heat: number
  sound: boolean
  town: Town | null
  outside: number | null
  outsideAt: number
}
export type Rest = { from: number; until: number }
export type Bake = {
  id: number
  g: number
  portions: number
  method: Method
  factor: number
  step: number
  rest: Rest | null
  times: number[]
  /** The second voice: null when it sleeps, 0 while it seeps through and speaks, 1 when it has gone again. */
  wild: 0 | 1 | null
  heat: number
  /** When the person said the oven is on. */
  ovenOn: number | null
}
export type Data = { settings: Settings; bake: Bake | null; past: Bake[]; note: string; count: number; isWildNext: boolean; /** A translation, by the keys of hooks/words.ts. Null is English. */ words: Record<string, string> | null }

declare module 'claude-code' {
  interface PluginState {
    focaccia: { data: Shaped<Data | null>; now: number; isOpen: boolean; isTuned: boolean }
  }
}
