import { describe, expect, it, vi } from 'vitest'
import { formatSleep, geoAction, logDate, mealRows, shiftDate, sleepTile, stepsTile, waterGlassesToday, weekSeries, weightJourney, weightTile } from '@/components/dashboard/home-data'
import * as timezone from '@/lib/timezone'
import type { Log } from '@/types/logs.types'

const TODAY = '2026-10-26'

function log(type: string, date: string, payload: Record<string, unknown>, at = `${date}T08:00:00.000Z`): Log {
  return { id: `${type}-${date}-${at}`, user_id: 'u1', type, payload, source: 'manual', local_date: date, created_at: at, updated_at: at } as Log
}

describe('home-data', () => {
  it('counts legacy logs on 11 December in Australia/Sydney, matching Food', () => {
    const tz = 'Australia/Sydney'
    const today = '2026-12-11'
    const legacy = (type: string, payload: Record<string, unknown>) => ({ ...log(type, '2026-12-10', payload, '2026-12-10T20:00:00Z'), local_date: null }) as Log
    const logs = [legacy('steps', { steps: 5000 }), legacy('sleep', { hours: 7 }), legacy('weight', { weight_kg: 80 }), legacy('water', { glasses: 2 }), legacy('food', { food_name: 'Oats', calories: 300 })]
    expect(logDate(logs[0], tz)).toBe(today)
    expect(stepsTile(logs, today, tz).today).toBe(5000)
    expect(sleepTile(logs, today, tz).hours).toBe(7)
    expect(weightTile(logs, null, today, tz).date).toBe(today)
    expect(weightJourney(logs, { kg: null, date: null }, tz)).toEqual([{ date: today, kg: 80 }])
    expect(waterGlassesToday(logs, today, tz)).toBe(2)
    expect(mealRows(logs, today, tz)).toEqual([{ meal: 'Snack', kcal: 300, items: ['Oats'] }])
    expect(weekSeries(logs, 'steps', today, tz)[6].value).toBe(5000)
    expect(stepsTile(logs, '2026-12-10', tz).today).toBeNull()
    const detected = vi.spyOn(timezone, 'detectIanaTimezone').mockReturnValue(tz)
    try {
      expect(stepsTile(logs, today).today).toBe(5000)
    } finally {
      detected.mockRestore()
    }
    expect(logDate({ ...logs[0], local_date: '2026-12-09' }, tz)).toBe('2026-12-09')
  })

  it('shifts calendar dates across month ends', () => {
    expect(shiftDate('2026-11-01', -1)).toBe('2026-10-31')
    expect(shiftDate(TODAY, 6)).toBe('2026-11-01')
  })

  it('takes the newest steps log per day and keeps yesterday for the no-data state', () => {
    const logs = [
      log('steps', TODAY, { steps: 3000 }, `${TODAY}T08:00:00.000Z`),
      log('steps', TODAY, { steps: 8412 }, `${TODAY}T12:00:00.000Z`),
      log('steps', '2026-10-25', { steps: 6210 }),
    ]
    expect(stepsTile(logs, TODAY)).toEqual({ today: 8412, yesterday: 6210 })
    expect(stepsTile(logs.slice(2), TODAY)).toEqual({ today: null, yesterday: 6210 })
  })

  it('reports weight, a week delta and a day-ordered series', () => {
    const logs = [
      log('weight', '2026-10-19', { weight_kg: 79 }),
      log('weight', '2026-10-23', { weight_kg: 78.6 }),
      log('weight', TODAY, { weight_kg: 78.2 }),
    ]
    expect(weightTile(logs, 80, TODAY)).toEqual({ kg: 78.2, weekDelta: -0.8, series: [79, 78.6, 78.2], date: TODAY })
  })

  it('falls back to the profile weight with no delta when nothing is logged', () => {
    expect(weightTile([], 81.5, TODAY)).toEqual({ kg: 81.5, weekDelta: null, series: [], date: null })
    expect(weightTile([], null, TODAY).kg).toBeNull()
  })

  it('charts the journey from the joining weight through each day weighed, keeping two decimals', () => {
    const logs = [log('weight', '2026-11-08', { weight_kg: 72.75 }), log('weight', '2026-11-10', { weight_kg: 72.5 }), log('weight', '2026-11-10', { weight_kg: 73 }, '2026-11-10T06:00:00.000Z')]
    expect(weightJourney(logs, { kg: 82, date: '2026-05-06T03:00:00Z' })).toEqual([
      { date: '2026-05-06', kg: 82 }, { date: '2026-11-08', kg: 72.75 }, { date: '2026-11-10', kg: 72.5 },
    ])
    expect(weightJourney([], { kg: null, date: null })).toEqual([])
  })

  it('builds a seven-night sleep strip; last night is only what was logged today', () => {
    const tile = sleepTile([log('sleep', '2026-10-25', { hours: 7.2 }), log('sleep', '2026-10-21', { hours: 6 })], TODAY)
    expect(tile.nights).toEqual([null, 6, null, null, null, 7.2, null])
    expect(tile.hours).toBeNull()
    expect(sleepTile([log('sleep', TODAY, { hours: 6.5 })], TODAY).hours).toBe(6.5)
    expect(formatSleep(7.2)).toBe('7h 12m')
    expect(formatSleep(8)).toBe('8h')
  })

  it('sums only today’s water', () => {
    expect(waterGlassesToday([log('water', TODAY, { glasses: 2 }), log('water', TODAY, { glasses: 1 }), log('water', '2026-10-25', { glasses: 5 })], TODAY)).toBe(3)
  })

  it('groups today’s food by meal in day order', () => {
    const rows = mealRows([
      log('food', TODAY, { food_name: 'Chicken wrap', meal_type: 'lunch', est_macros: { calories: 540.4, protein: 38 } }),
      log('food', TODAY, { food_name: 'Oats', meal_type: 'Breakfast', est_macros: { calories: 310 } }),
      log('food', TODAY, { food_name: 'Banana', meal_type: 'breakfast', calories: 105 }),
      log('food', '2026-10-25', { food_name: 'Pizza', meal_type: 'dinner', calories: 900 }),
    ], TODAY)
    expect(rows).toEqual([
      { meal: 'Breakfast', kcal: 415, items: ['Oats', 'Banana'] },
      { meal: 'Lunch', kcal: 540, items: ['Chicken wrap'] },
    ])
  })
  it('lays out seven days of steps or sleep, oldest first, with gaps as null', () => {
    const logs = [log('steps', TODAY, { steps: 8412 }), log('steps', '2026-10-22', { steps: 6000 }), log('sleep', '2026-10-25', { hours: 7.5 })]
    expect(weekSeries(logs, 'steps', TODAY).map((day) => day.value)).toEqual([null, null, 6000, null, null, null, 8412])
    expect(weekSeries(logs, 'sleep', TODAY)[5]).toEqual({ date: '2026-10-25', value: 7.5 })
  })

  describe('geoAction', () => {
    const yoghurt = log('food', '2026-10-24', { food_name: 'Greek yoghurt', meal_type: 'snack', quantity_g: 170, est_macros: { calories: 100, protein: 17 } })
    const steak = log('food', '2026-10-23', { food_name: 'Steak', est_macros: { calories: 900, protein: 60 } })
    const toast = log('food', '2026-10-23', { food_name: 'Toast', est_macros: { calories: 200, protein: 6 } })

    it('opens the log sheet when nothing was eaten all week', () => {
      expect(geoAction([log('water', TODAY, { glasses: 1 })], TODAY, { kcal: 2000, protein: 140 })).toEqual({ kind: 'log-meal' })
    })

    it('re-logs the highest-protein past food that fits the calories left, as a snack today', () => {
      const action = geoAction([yoghurt, steak, toast], TODAY, { kcal: 500, protein: 60 })
      expect(action).toEqual({
        kind: 'relog',
        name: 'Greek yoghurt',
        protein: 17,
        input: { type: 'food', source: 'quick_log', local_date: TODAY, payload: { food_name: 'Greek yoghurt', quantity_g: 170, est_macros: { calories: 100, protein: 17 }, meal_type: 'snack' } },
      })
      expect(geoAction([yoghurt, steak], TODAY, { kcal: 1000, protein: 60 })).toMatchObject({ name: 'Steak' })
    })

    it('stays a sentence when protein is met, calories are gone, or the food is already in today', () => {
      expect(geoAction([yoghurt], TODAY, { kcal: 500, protein: 5 })).toBeNull()
      expect(geoAction([yoghurt], TODAY, { kcal: -100, protein: 60 })).toBeNull()
      expect(geoAction([yoghurt, log('food', TODAY, { food_name: 'greek yoghurt', est_macros: { calories: 100, protein: 17 } })], TODAY, { kcal: 500, protein: 60 })).toBeNull()
      expect(geoAction([toast], TODAY, { kcal: 500, protein: 60 })).toBeNull()
    })
  })
})
