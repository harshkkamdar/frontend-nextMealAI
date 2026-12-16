import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ online: true, toast: vi.fn() }))
vi.mock('@/lib/platform/network', () => ({ useOnline: () => mocks.online }))
vi.mock('@/lib/offline/sync', () => ({ drainQueue: vi.fn() }))
vi.mock('sonner', () => ({ toast: mocks.toast }))

import type { QueueItem } from '@/types/offline.types'
import { useAuthStore } from '@/stores/auth.store'
import { OfflineBand } from '@/components/shared/offline-band'
import { moveToDead, useOfflineQueue } from '@/lib/offline/queue.store'

const item = (id: string): QueueItem => ({ id, kind: 'food_log', method: 'POST', path: '/v1/logs', body: {}, createdAt: '', attempts: 0 })

beforeEach(() => {
  mocks.online = true
  useAuthStore.setState({ user: null })
  mocks.toast.mockReset()
  useOfflineQueue.setState({ items: [], dead: [] })
})

describe('OfflineBand (status capsule)', () => {
  it('says offline and stays hidden when online with nothing waiting', () => {
    const { rerender } = render(<OfflineBand />)
    expect(screen.queryByRole('status')).toBeNull()
    mocks.online = false
    rerender(<OfflineBand />)
    expect(screen.getByRole('status')).toHaveTextContent('Offline. Showing what you last synced.')
  })

  it('hands over to one toast when waiting changes sync after being offline', () => {
    mocks.online = false
    useOfflineQueue.setState({ items: [item('a'), item('b'), item('c')] })
    const { rerender } = render(<OfflineBand />)
    mocks.online = true
    rerender(<OfflineBand />)
    expect(screen.getByRole('status')).toHaveTextContent('3 changes waiting to sync')
    act(() => useOfflineQueue.setState({ items: [] }))
    expect(mocks.toast).toHaveBeenCalledWith('Back online. 3 changes synced', { id: 'fiqr-synced' })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('does not count changes that failed for good as synced', () => {
    useOfflineQueue.setState({ items: [item('a'), item('b')] })
    render(<OfflineBand />)
    act(() => moveToDead('a'))
    act(() => useOfflineQueue.setState({ items: [] }))
    expect(mocks.toast).toHaveBeenCalledWith('1 change synced', { id: 'fiqr-synced' })
  })

  it('scopes waiting, failed and dismissed changes to the account, including legacy items', () => {
    useAuthStore.setState({ user: { id: 'a', email: 'a@example.com' } })
    const other = { ...item('other'), ownerId: 'a' }
    useOfflineQueue.setState({
      items: [{ ...item('waiting'), ownerId: 'a' }],
      dead: [other, { ...item('mine'), ownerId: 'b' }, item('legacy')],
    })
    render(<OfflineBand />)
    expect(screen.getByRole('status')).toHaveTextContent('1 change waiting to sync')
    act(() => useAuthStore.setState({ user: { id: 'b', email: 'b@example.com' } }))
    expect(screen.getByRole('status')).toHaveTextContent("2 changes couldn't be saved")
    expect(mocks.toast).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(useOfflineQueue.getState().dead).toEqual([other])
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows dead changes when online and dismisses them', () => {
    useOfflineQueue.setState({ dead: [item('a')] })
    render(<OfflineBand />)
    expect(screen.getByRole('status')).toHaveTextContent("1 change couldn't be saved. Please redo it.")
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(useOfflineQueue.getState().dead).toEqual([])
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('on a screen whose save is queued offline, says the save waits on the phone', () => {
    mocks.online = false
    render(<OfflineBand queuesSaves />)
    expect(screen.getByRole('status')).toHaveTextContent('Offline. This saves on your phone and sends later.')
  })
})
