import { formatMacroGrams, formatMacroKcal } from '@/lib/macros'
import type { FoodMacros, FoodPayload } from '@/types/logs.types'

/** kcal with the app's rounding and a thousands separator: "1,420". */
export const kcalText = (n: number | null | undefined) => Number(formatMacroKcal(n)).toLocaleString('en-AU')

/** "24 P · 34 C · 8 F" (mock row subtitle: grams without the unit, so the line fits at 360). */
export const macroLine = (m: FoodMacros | undefined) =>
  `${formatMacroGrams(m?.protein ?? 0).slice(0, -1)} P · ${formatMacroGrams(m?.carbs ?? 0).slice(0, -1)} C · ${formatMacroGrams(m?.fat ?? 0).slice(0, -1)} F`

export type DayKind = 'today' | 'past' | 'future'

const fmt = (n: number) => Math.round(n).toLocaleString('en-AU')

export const dayKind = (date: string, today: string): DayKind => (date === today ? 'today' : date < today ? 'past' : 'future')

/** YYYY-MM-DD plus `n` days, at local noon so a DST change never skips a day. */
export function shiftISO(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA')
}

export interface SummaryCopy {
  /** The number in the ring centre. */
  value: number
  /** Under the number: "kcal left", "kcal over", "kcal eaten", "kcal planned". */
  unit: string
  /** The line under the card. `strong` is the bold lead, `rest` follows it. */
  strong: string | null
  rest: string
}

/**
 * The day summary's words (mock journey-food A1 Ring): today leads with what is left, other days never show a "left"
 * figure (past = eaten against target, future = planned), and no target shows the eaten total only.
 */
export function summaryCopy({ eaten, target, kind, logged, dayLabel }: { eaten: number; target: number; kind: DayKind; logged: boolean; dayLabel: string }): SummaryCopy {
  if (target <= 0) return { value: eaten, unit: 'kcal eaten', strong: null, rest: 'No daily target set' }
  if (kind === 'future') return { value: eaten, unit: 'kcal planned', strong: null, rest: `Planned so far, of your ${fmt(target)} target` }
  if (kind === 'past') {
    if (!logged) return { value: 0, unit: 'kcal eaten', strong: null, rest: `Nothing logged on ${dayLabel}` }
    const over = eaten > target
    return { value: eaten, unit: 'kcal eaten', strong: fmt(Math.abs(eaten - target)), rest: ` ${over ? 'over' : 'under'} your ${fmt(target)} target` }
  }
  const left = target - eaten
  return { value: Math.abs(left), unit: left >= 0 ? 'kcal left' : 'kcal over', strong: fmt(eaten), rest: ` eaten of ${fmt(target)}` }
}

/** Days a food or a meal can be copied to: today and the week ahead (the backend takes logs preset up to 7 days forward). */
export function copyDays(today: string): string[] {
  return Array.from({ length: 8 }, (_, index) => shiftISO(today, index))
}

/** The copy's default day: tomorrow for something on today, else today. */
export const defaultCopyDay = (date: string, today: string) => (date === today ? shiftISO(today, 1) : today)

export type MacroHue = 'protein' | 'carbs' | 'fat'

/** The macro that carries most of the row's energy (4/4/9 kcal per g), or null for a 0 kcal row. */
export function dominantMacro(m: FoodMacros | undefined): MacroHue | null {
  const kcal = { protein: (m?.protein ?? 0) * 4, carbs: (m?.carbs ?? 0) * 4, fat: (m?.fat ?? 0) * 9 }
  const top = (Object.keys(kcal) as MacroHue[]).reduce((a, b) => (kcal[b] > kcal[a] ? b : a))
  return kcal[top] > 0 ? top : null
}

/**
 * The log's own photo, when its payload carries one. Food logs have no photo field today (no backend change in
 * this slice), so this is null for every current row and the row shows its meal glyph instead.
 */
export function logPhoto(payload: FoodPayload): string | null {
  const url = (payload as { photo_url?: unknown }).photo_url
  return typeof url === 'string' && /^https:\/\//.test(url) ? url : null
}

/** "Breakfast" for "breakfast" / "BREAKFAST"; anything unknown files under Snack (the diary's grouping rule). */
export function mealOf(payload: FoodPayload): 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' {
  const t = payload.meal_type?.toLowerCase()
  return t === 'breakfast' ? 'Breakfast' : t === 'lunch' ? 'Lunch' : t === 'dinner' ? 'Dinner' : 'Snack'
}

const UNIT_LABEL = /^(?:g|grams?|ml|mls|millilit(?:re|er)s?|l|litres?|liters?|servings?)$/i
const LIQUID_LABEL = /^(?:ml|mls|millilit(?:re|er)s?|l|litres?|liters?)$/i

/** "2 slices · 60 g", "500 g", "1,000 ml", "5 items, from your photo"; "1 serving" only when nothing else is known. */
export function quantityLabel(payload: FoodPayload): string {
  // Geo's itemised logs carry items; a Log-food photo (log-from-estimate) keeps them under estimate.items.
  const items = payload.items?.length || (payload as { estimate?: { items?: unknown[] } }).estimate?.items?.length
  if (items) return `${items} item${items === 1 ? '' : 's'}, from your photo`
  const servings = typeof payload.servings === 'number' ? payload.servings : undefined
  const label = typeof payload.serving_label === 'string' ? payload.serving_label.trim() : ''
  const grams = payload.quantity_g || (servings !== undefined && payload.serving_size_g ? servings * payload.serving_size_g : 0)
  const amount = grams ? `${(Math.round(grams * 10) / 10).toLocaleString('en-AU')} ${LIQUID_LABEL.test(label) ? 'ml' : 'g'}` : ''
  if (servings !== undefined && label && !UNIT_LABEL.test(label)) {
    const noun = servings === 1 ? label : /s$/i.test(label) ? label : /(?:ch|sh|x|z)$/i.test(label) ? `${label}es` : `${label}s`
    return amount ? `${servings} ${noun} · ${amount}` : `${servings} ${noun}`
  }
  if (amount) return amount
  if (servings !== undefined) return `${servings} serving${servings === 1 ? '' : 's'}`
  return '1 serving'
}
