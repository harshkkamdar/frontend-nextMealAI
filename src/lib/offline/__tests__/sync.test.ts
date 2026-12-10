import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api/client', () => ({
  apiFetch: vi.fn(),
  OfflineError: class OfflineError extends Error {},
}))

import { apiFetch, OfflineError } from '@/lib/api/client'
import { enqueueWithId, useOfflineQueue } from '@/lib/offline/queue.store'
import { drainQueue, startSyncListeners } from '@/lib/offline/sync'
import { useAuthStore } from '@/stores/auth.store'
import { ApiException } from '@/types/api.types'

describe('drainQueue', () => {
  beforeEach(() => {
    vi.mocked(apiFetch).mockReset()
    useOfflineQueue.setState({ items: [], dead: [] })
    useAuthStore.setState({ user: null })
  })

  afterEach(() => {
    vi.useRealTimers()
    useAuthStore.setState({ user: null })
  })

  it('stamps the enqueueing account and skips its items until that account returns', async () => {
    useAuthStore.setState({ user: { id: 'account-a', email: 'a@example.com' } })
    const first = enqueueWithId({ kind: 'food_log', method: 'POST', path: '/v1/logs', body: {} }, 'first')
    expect(first.ownerId).toBe('account-a')

    useAuthStore.setState({ user: { id: 'account-b', email: 'b@example.com' } })
    const second = enqueueWithId({ kind: 'food_log', method: 'POST', path: '/v1/logs', body: {} }, 'second')
    const legacy = useOfflineQueue.getState().enqueue({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} })
    vi.mocked(apiFetch).mockResolvedValue({})

    expect(await drainQueue()).toEqual({ sent: 2, failed: 0 })
    expect(useOfflineQueue.getState().items).toEqual([first])
    expect(vi.mocked(apiFetch).mock.calls.map(([, options]) => options?.idempotencyKey)).toEqual([second.id, legacy.id])

    useAuthStore.setState({ user: { id: 'account-a', email: 'a@example.com' } })
    expect(await drainQueue()).toEqual({ sent: 1, failed: 0 })
    expect(useOfflineQueue.getState().items).toEqual([])
  })

  it('does not send the remaining owned items after an account switch during replay', async () => {
    useAuthStore.setState({ user: { id: 'account-a', email: 'a@example.com' } })
    enqueueWithId({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} }, 'first')
    const second = enqueueWithId({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} }, 'second')
    vi.mocked(apiFetch).mockImplementationOnce(async () => {
      useAuthStore.setState({ user: { id: 'account-b', email: 'b@example.com' } })
    })

    expect(await drainQueue()).toEqual({ sent: 1, failed: 0 })
    expect(useOfflineQueue.getState().items).toEqual([second])
    expect(apiFetch).toHaveBeenCalledTimes(1)
  })

  it.each([503, 429])('keeps an item pending after five %s responses and stops each drain', async (status) => {
    const item = useOfflineQueue.getState().enqueue({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} })
    const next = useOfflineQueue.getState().enqueue({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} })
    vi.mocked(apiFetch).mockRejectedValue(new ApiException(status, 'temporary'))

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await drainQueue()).toEqual({ sent: 0, failed: 1 })
    }

    expect(apiFetch).toHaveBeenCalledTimes(5)
    expect(useOfflineQueue.getState().items).toEqual([
      { ...item, attempts: 5, lastError: 'temporary' },
      next,
    ])
    expect(useOfflineQueue.getState().dead).toEqual([])
  })

  it.each([new ApiException(400, 'invalid'), new Error('unknown')])('moves other errors to dead after five attempts: %s', async (error) => {
    vi.useFakeTimers()
    const item = useOfflineQueue.getState().enqueue({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} })
    vi.mocked(apiFetch).mockRejectedValue(error)

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const draining = drainQueue()
      await vi.runAllTimersAsync()
      expect(await draining).toEqual({ sent: 0, failed: 1 })
    }

    expect(useOfflineQueue.getState().items).toEqual([])
    expect(useOfflineQueue.getState().dead).toEqual([{ ...item, attempts: 5, lastError: error.message }])
  })

  it.each(['online', 'fiqr:online', 'fiqr:resume'])('replays on %s and removes the listener on cleanup', async (event) => {
    vi.useFakeTimers()
    const stop = startSyncListeners()
    try {
      useOfflineQueue.getState().enqueue({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} })
      vi.mocked(apiFetch).mockResolvedValue({})
      window.dispatchEvent(new Event(event))
      await vi.runAllTimersAsync()
      expect(useOfflineQueue.getState().items).toEqual([])
      expect(apiFetch).toHaveBeenCalledTimes(1)

      useOfflineQueue.getState().enqueue({ kind: 'log', method: 'POST', path: '/v1/logs', body: {} })
      window.dispatchEvent(new Event(event))
      stop()
      await vi.runAllTimersAsync()
      window.dispatchEvent(new Event(event))
      await vi.runAllTimersAsync()
      expect(apiFetch).toHaveBeenCalledTimes(1)
      expect(useOfflineQueue.getState().items).toHaveLength(1)
    } finally {
      stop()
    }
  })

  it('keeps an offline item, then delivers it once with the same idempotency key', async () => {
    const item = useOfflineQueue.getState().enqueue({
      kind: 'food_log',
      method: 'POST',
      path: '/v1/logs',
      body: { type: 'food' },
    })
    vi.mocked(apiFetch)
      .mockRejectedValueOnce(new OfflineError('offline'))
      .mockResolvedValueOnce({ id: 'server-log' })

    expect(await drainQueue()).toEqual({ sent: 0, failed: 0 })
    expect(useOfflineQueue.getState().items).toHaveLength(1)

    expect(await drainQueue()).toEqual({ sent: 1, failed: 0 })
    expect(useOfflineQueue.getState().items).toHaveLength(0)
    expect(apiFetch).toHaveBeenCalledTimes(2)
    expect(apiFetch).toHaveBeenNthCalledWith(1, '/v1/logs', {
      method: 'POST',
      body: { type: 'food' },
      idempotencyKey: item.id,
    })
    expect(apiFetch).toHaveBeenNthCalledWith(2, '/v1/logs', {
      method: 'POST',
      body: { type: 'food' },
      idempotencyKey: item.id,
    })
  })
})
