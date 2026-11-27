import { describe, expect, it } from 'vitest'
import { compareExercise, deltaText, formatKg, formatLast, nextOpenSet, receiptLine, setTexts, stepReps, stepWeight, upNextText } from '../train-data'
import type { SessionExercise, SetData } from '@/types/workout-session.types'

const s = (done: boolean, kg: number | null, reps: number, prev?: [number | null, number]): SetData => ({
  set_number: 1, planned_reps: reps, planned_weight_kg: kg, actual_reps: done ? reps : null, actual_weight_kg: done ? kg : null,
  completed: done, completed_at: null, previous_weight_kg: prev?.[0] ?? null, previous_reps: prev?.[1] ?? null,
})
const ex = (name: string, sets: SetData[]): SessionExercise => ({ name, muscle_group: null, planned_sets: sets.length, planned_reps: 8, rest_seconds: 90, status: 'pending', sets })

describe('live session helpers', () => {
  it('a timed exercise counts seconds: the up-next line, the best set, and no reps-based last time', () => {
    // A plank from the plan (startSession: duration_seconds 60, planned_reps its default 10, previous_reps carried as 10).
    const plank: SessionExercise = { ...ex('Plank', [{ ...s(true, null, 10, [null, 10]), actual_seconds: 45 }, s(false, null, 10, [null, 10])]), duration_seconds: 60 }
    expect(upNextText([plank], 0)).toBe('set 2 · 60 s')
    const c = compareExercise(plank)
    expect(setTexts(c)).toEqual(['45 s'])
    // An old plank's carried-forward "10 reps" isn't a last time for seconds.
    expect(deltaText(c).text).toBe('First time')
    expect(formatLast(plank.sets[0], true)).toBe('—')
  })

  it('a timed exercise compares against last time\'s seconds', () => {
    const plank: SessionExercise = { ...ex('Plank', [{ ...s(true, null, 10), actual_seconds: 75, previous_seconds: 60 }]), duration_seconds: 60 }
    expect(formatLast(plank.sets[0], true)).toBe('60 s')
    expect(formatLast({ previous_weight_kg: 10, previous_seconds: 45 }, true)).toBe('10 × 45 s')
    expect(deltaText(compareExercise(plank))).toEqual({ text: '+15 s', up: true })
  })

  it('formats the Last column as kg × reps', () => {
    expect(formatLast({ previous_weight_kg: 72.5, previous_reps: 8 })).toBe('72.5 × 8')
    expect(formatLast({ previous_weight_kg: null, previous_reps: 12 })).toBe('BW × 12')
    expect(formatLast({ previous_weight_kg: 60, previous_reps: null })).toBe('—')
  })

  it('steps weight by 2.5 kg and reps by 1 within bounds', () => {
    expect(formatKg(28.75)).toBe('28.75')
    expect(formatKg(28.8)).toBe('28.8')
    expect(formatKg(30)).toBe('30')
    expect(stepWeight(28.75, 1)).toBe(31.25)
    expect(stepWeight(72.5, 1)).toBe(75)
    expect(stepWeight(1, -1)).toBe(0)
    expect(stepWeight(null, 1)).toBe(2.5)
    expect(stepReps(0, -1)).toBe(0)
    expect(stepReps(200, 1)).toBe(200)
  })

  it('finds the next open set on this exercise, then later, then earlier ones', () => {
    const list = [ex('A', [s(false, 20, 8)]), ex('B', [s(true, 20, 8), s(false, 20, 8)]), ex('C', [s(true, 20, 8)])]
    expect(nextOpenSet(list, 1)).toEqual({ exercise: 1, set: 1 })
    expect(nextOpenSet(list, 2)).toEqual({ exercise: 0, set: 0 })
    expect(nextOpenSet([ex('C', [s(true, 20, 8)])], 0)).toBeNull()
    expect(upNextText(list, 1)).toBe('set 2 · 20 kg × 8')
    expect(upNextText(list, 2)).toBe('A, set 1 · 20 kg × 8')
    expect(upNextText(list, 0)).toBe('A, set 1 · 20 kg × 8')
  })

  it('compares the best set with last time', () => {
    const up = compareExercise(ex('Bench', [s(true, 75, 8, [72.5, 8]), s(true, 72.5, 8, [72.5, 8]), s(false, 72.5, 8, [72.5, 7])]))
    expect(up.best).toEqual({ kg: 75, reps: 8 })
    expect(up.last).toEqual({ kg: 72.5, reps: 8 })
    expect(up.volume).toBe(75 * 8 + 72.5 * 8)
    expect(up.lastVolume).toBe(72.5 * 8 * 2 + 72.5 * 7)
    expect(deltaText(up)).toEqual({ text: '+2.5 kg', up: true })
    expect(setTexts(up)).toEqual(['75 kg × 8', '72.5 kg × 8'])

    expect(deltaText(compareExercise(ex('Row', [s(true, 50, 10, [50, 8])])))).toEqual({ text: '+2 reps', up: true })
    expect(deltaText(compareExercise(ex('Row', [s(true, 50, 8, [50, 8])])))).toEqual({ text: 'Matched', up: false })
    expect(deltaText(compareExercise(ex('Row', [s(true, 47.5, 8, [50, 8])])))).toEqual({ text: '−2.5 kg', up: false })
    expect(deltaText(compareExercise(ex('New', [s(true, 20, 8)])))).toEqual({ text: 'First time', up: false })
    expect(deltaText(compareExercise(ex('Skip', [s(false, 20, 8, [20, 8])])))).toEqual({ text: 'Skipped', up: false })
  })

  // George, 24 Nov: same weights, more reps on later sets; the old best-set check called both "same as last".
  const george = [
    ex('Dumbbell Bench Press', [s(true, 47.5, 8, [47.5, 8]), s(true, 47.5, 8, [47.5, 7]), s(true, 47.5, 6, [47.5, 5])]),
    ex('Incline Dumbbell Fly', [s(true, 25, 12, [25, 12]), s(true, 25, 10, [25, 10]), s(true, 25, 10, [25, 10])]),
    ex('iso-lateral shoulder press', [s(true, 47.5, 8, [47.5, 8]), s(true, 47.5, 7, [47.5, 6]), s(true, 47.5, 6, [47.5, 6])]),
    ex('Overhead Dumbbell Extension', [s(true, 30, 10, [30, 10]), s(true, 30, 10, [30, 10]), s(false, 30, 10, [30, 9])]),
  ].map(compareExercise)

  it('counts reps gained set for set at the same weight', () => {
    expect(george.map((c) => deltaText(c).text)).toEqual(['+2 reps', 'Matched', '+1 rep', 'Matched'])
    expect(deltaText(compareExercise(ex('Row', [s(true, 50, 8, [50, 8]), s(true, 50, 6, [50, 8])])))).toEqual({ text: '−2 reps', up: false })
  })

  it('writes Geo’s receipt line from every lift that went up', () => {
    expect(receiptLine(george)).toBe('You beat last time: Dumbbell Bench Press +2 reps and iso-lateral shoulder press +1 rep.')
    const a = compareExercise(ex('Bench', [s(true, 75, 8, [72.5, 8])]))
    const b = compareExercise(ex('Squat', [s(true, 105, 5, [100, 5])]))
    const c = compareExercise(ex('Row', [s(true, 50, 10, [50, 8])]))
    const same = compareExercise(ex('Row', [s(true, 50, 8, [50, 8])]))
    expect(receiptLine([a, b, same])).toBe('You beat last time: Bench +2.5 kg and Squat +5 kg. Volume up 45 kg on last time.')
    expect(receiptLine([a, b, c])).toBe('Every lift went up: Bench +2.5 kg, Squat +5 kg and 1 more. Volume up 145 kg on last time.')
    expect(receiptLine([same])).toBe('You matched last time on every lift. Add a rep or 2.5 kg next time.')
    expect(receiptLine([compareExercise(ex('New', [s(true, 20, 8)]))])).toMatch(/^First time/)
  })
})
