// Types for publish-core.js (plain JavaScript, also loaded as-is by the website editor).
export type Who = 'you' | 'claude' | 'nobody'
export type Reason = { who: Who; what: string; todo: string; lines: string[]; step: string }
export const REPO: string
export const API: string
export const ACTIONS: string
export const SLOW: number
export const FAILED: string[]
export const WHO: Record<Who, string>
export function explain(input: { run?: unknown; job?: unknown; annotations?: unknown }): Reason
export function place(branch: string): { live: boolean; name: string; workflow: string; minutes: number; after: string }
export function assess(input: unknown): unknown
export function describe(status: unknown, now: number): { label: string; tone: string; detail: string; who?: Who; todo?: string; ticking?: boolean }
export const clock: (ms: number) => string
