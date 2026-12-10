/**
 * FE-RCA F3 — createLogs batch surface regression lock.
 *
 * The batch surface is the user-intent atomicity fix: George wants to
 * commit a multi-item meal as one action, not N sequential opens. Today
 * the BE plural endpoint (Phase 6a) hasn't shipped, so createLogs fans
 * out N parallel createLog calls — but the function is the single seam
 * a future patch will swap to `/v1/logs/batch` without touching callers.
 *
 * These tests lock in:
 *   - empty input → no calls, clean result
 *   - all-success → created.length matches input
 *   - partial-success → created + failures with correct indices
 *   - all-fail → failures.length === input.length, created empty
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/api/client', () => ({
  apiFetch: vi.fn(),
}))

import { apiFetch } from '@/lib/api/client'
import { createLogs, createLog, deleteLog, getLogs, updateLog } from '@/lib/api/logs.api'
import { syncBus } from '@/lib/sync/sync-bus'
import { useOfflineQueue } from '@/lib/offline/queue.store'
import * as network from '@/lib/platform/network'
import * as timezone from '@/lib/timezone'
import { backendGetLogs, logRow, shiftDay } from '@/test/backend-logs'
import type { CreateLogInput } from '@/types/logs.types'

const mockedApiFetch = vi.mocked(apiFetch)
const emitSpy = vi.spyOn(syncBus, 'emit')

function foodLogInput(name: string): CreateLogInput {
  return {
    type: 'food',
    payload: {
      food_name: name,
      quantity_g: 100,
      est_macros: { calories: 100, protein: 10, carbs: 10, fat: 1 },
      meal_type: 'breakfast',
    },
    source: 'manual',
  }
}

describe('FE-RCA F3 — createLogs batch surface', () => {
  beforeEach(() => {
    mockedApiFetch.mockReset()
  })

  it('returns an empty result for an empty input (no API calls)', async () => {
    const result = await createLogs([])
    expect(result.created).toEqual([])
    expect(result.failures).toEqual([])
    expect(mockedApiFetch).not.toHaveBeenCalled()
  })

  it('on full success, returns all created Logs in input order', async () => {
    mockedApiFetch
      .mockResolvedValueOnce({ id: 'log-1' })
      .mockResolvedValueOnce({ id: 'log-2' })
      .mockResolvedValueOnce({ id: 'log-3' })

    const result = await createLogs([
      foodLogInput('Oats'),
      foodLogInput('Whey'),
      foodLogInput('Banana'),
    ])

    expect(result.failures).toEqual([])
    expect(result.created).toHaveLength(3)
    expect(result.created.map((l) => l.id)).toEqual(['log-1', 'log-2', 'log-3'])
    expect(mockedApiFetch).toHaveBeenCalledTimes(3)
  })

  it('on partial failure, returns the successes and failures with their input indices', async () => {
    mockedApiFetch
      .mockResolvedValueOnce({ id: 'log-1' })
      .mockRejectedValueOnce(new Error('food not found: maca'))
      .mockResolvedValueOnce({ id: 'log-3' })

    const result = await createLogs([
      foodLogInput('Oats'),
      foodLogInput('Maca'),
      foodLogInput('Banana'),
    ])

    expect(result.created.map((l) => l.id)).toEqual(['log-1', 'log-3'])
    expect(result.failures).toHaveLength(1)
    expect(result.failures[0].index).toBe(1)
    expect(result.failures[0].error).toContain('maca')
  })

  it('on total failure, returns empty created and one failure per input', async () => {
    mockedApiFetch
      .mockRejectedValueOnce(new Error('500'))
      .mockRejectedValueOnce(new Error('500'))

    const result = await createLogs([foodLogInput('Oats'), foodLogInput('Whey')])

    expect(result.created).toEqual([])
    expect(result.failures).toHaveLength(2)
    expect(result.failures.map((f) => f.index)).toEqual([0, 1])
  })

  it('handles non-Error rejection reasons gracefully', async () => {
    mockedApiFetch.mockRejectedValueOnce('string-reason' as unknown as Error)
    const result = await createLogs([foodLogInput('Oats')])
    expect(result.failures[0].error).toBe('Failed to create log')
  })
})

describe('FE-RCA F3 — createLog singleton remains unchanged', () => {
  beforeEach(() => mockedApiFetch.mockReset())

  it('still POSTs a single item to /v1/logs', async () => {
    mockedApiFetch.mockResolvedValueOnce({ id: 'log-1' })
    await createLog(foodLogInput('Oats'))
    expect(mockedApiFetch).toHaveBeenCalledWith('/v1/logs', {
      method: 'POST',
      body: { ...foodLogInput('Oats'), local_date: timezone.todayLocalISO(timezone.detectIanaTimezone()) },
      idempotencyKey: expect.any(String),
    })
  })

  it('queues the local creation day offline when local_date is omitted', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-17T23:30:00.000Z'))
    const timezoneSpy = vi.spyOn(timezone, 'detectIanaTimezone').mockReturnValue('Asia/Kolkata')
    const onlineSpy = vi.spyOn(network, 'isOnline').mockResolvedValue(false)
    useOfflineQueue.setState({ items: [], dead: [] })
    try {
      const date = timezone.todayLocalISO(timezone.detectIanaTimezone())
      const log = await createLog(foodLogInput('Oats'))
      expect(date).toBe('2026-11-18')
      expect(useOfflineQueue.getState().items).toHaveLength(1)
      expect(useOfflineQueue.getState().items[0].body).toEqual({ ...foodLogInput('Oats'), local_date: date })
      expect(log.local_date).toBe(date)
      expect(mockedApiFetch).not.toHaveBeenCalled()
    } finally {
      timezoneSpy.mockRestore()
      onlineSpy.mockRestore()
      vi.useRealTimers()
      useOfflineQueue.setState({ items: [], dead: [] })
    }
  })

  it('preserves an explicitly selected local_date in the queued body and optimistic log', async () => {
    const onlineSpy = vi.spyOn(network, 'isOnline').mockResolvedValue(false)
    useOfflineQueue.setState({ items: [], dead: [] })
    try {
      const input = { ...foodLogInput('Oats'), local_date: '2026-11-10' }
      const log = await createLog(input)
      expect(useOfflineQueue.getState().items[0].body).toEqual(input)
      expect(log.local_date).toBe(input.local_date)
    } finally {
      onlineSpy.mockRestore()
      useOfflineQueue.setState({ items: [], dead: [] })
    }
  })
})

describe('log sync events', () => {
  beforeEach(() => {
    mockedApiFetch.mockReset()
    emitSpy.mockClear()
  })

  it('emits once after creating one log', async () => {
    mockedApiFetch.mockResolvedValueOnce({ id: 'log-1' })
    await createLog(foodLogInput('Oats'))
    expect(emitSpy).toHaveBeenCalledTimes(1)
    expect(emitSpy).toHaveBeenCalledWith('logs:created')
  })

  it('emits once after creating three logs', async () => {
    mockedApiFetch
      .mockResolvedValueOnce({ id: 'log-1' })
      .mockResolvedValueOnce({ id: 'log-2' })
      .mockResolvedValueOnce({ id: 'log-3' })
    await createLogs([foodLogInput('Oats'), foodLogInput('Whey'), foodLogInput('Banana')])
    expect(emitSpy).toHaveBeenCalledTimes(1)
    expect(emitSpy).toHaveBeenCalledWith('logs:created')
  })

  it('emits after deleting a log', async () => {
    mockedApiFetch.mockResolvedValueOnce(undefined)
    await deleteLog('log-1')
    expect(emitSpy).toHaveBeenCalledWith('logs:deleted')
  })

  it('does not emit when updating a log fails', async () => {
    mockedApiFetch.mockRejectedValueOnce(new Error('500'))
    await expect(updateLog('log-1', {})).rejects.toThrow('500')
    expect(emitSpy).not.toHaveBeenCalled()
  })
})

describe('getLogs over a days window', () => {
  const TODAY = '2026-11-17'
  // Six food rows a day for 60 days.
  const rows = Array.from({ length: 60 * 6 }, (_, i) => {
    const date = shiftDay(TODAY, -Math.floor(i / 6))
    return logRow(`log-${i}`, 'food', date, `${date}T12:00:${String(59 - (i % 6)).padStart(2, '0')}.000Z`, {
      food_name: `Food ${i}`, quantity_g: 100, est_macros: { calories: 100, protein: 10, carbs: 10, fat: 1 }, meal_type: 'lunch',
    })
  })

  beforeEach(() => {
    mockedApiFetch.mockReset()
    mockedApiFetch.mockImplementation(backendGetLogs(rows, TODAY) as typeof apiFetch)
  })

  it('returns a diary day five weeks back, not just the newest 50 rows', async () => {
    // The Food page on a day 30 days back asks for 37 days.
    const logs = await getLogs({ type: 'food', days: 37 })
    expect(logs).toHaveLength(37 * 6)
    expect(logs.filter((log) => log.local_date === shiftDay(TODAY, -30))).toHaveLength(6)
  })

  it('keeps one page when the caller sets a limit', async () => {
    expect(await getLogs({ type: 'food', days: 37, limit: 10 })).toHaveLength(10)
    expect(mockedApiFetch).toHaveBeenCalledTimes(1)
  })
})
