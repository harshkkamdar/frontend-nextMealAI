import { apiFetch } from './client'
import { offlineMutate } from '@/lib/offline/mutate'
import { syncBus } from '@/lib/sync/sync-bus'
import { detectIanaTimezone, todayLocalISO } from '@/lib/timezone'
import type { Log, LogsSummary, CreateLogInput } from '@/types/logs.types'
import type { OfflineResult } from '@/types/offline.types'

type LogsParams = { type?: string; days?: number; limit?: number; offset?: number }

async function getLogsPage(params?: LogsParams): Promise<{ logs: Log[]; hasMore: boolean }> {
  const query = new URLSearchParams()
  if (params?.type) query.set('type', params.type)
  if (params?.days) query.set('days', String(params.days))
  if (params?.limit) query.set('limit', String(params.limit))
  if (params?.offset) query.set('offset', String(params.offset))
  const qs = query.toString()
  const res = await apiFetch<{ logs: Log[]; pagination?: { hasMore?: boolean } } | Log[]>(`/v1/logs${qs ? `?${qs}` : ''}`)
  return Array.isArray(res) ? { logs: res, hasMore: false } : { logs: res.logs ?? [], hasMore: !!res.pagination?.hasMore }
}

/**
 * A `days` window without a limit returns every log in it: the API sends 50 a page by default and rejects more
 * than 100, so a diary day two weeks back used to come up empty.
 * shortcut: the API reads at most 500 rows of a window, so a heavy logger's oldest days in a long window can still
 * be cut; upgrade when GET /v1/logs takes a date range.
 */
export async function getLogs(params?: LogsParams): Promise<Log[]> {
  if (!params?.days || params.limit) return (await getLogsPage(params)).logs
  const logs: Log[] = []
  for (let offset = 0; ; offset += 100) {
    const page = await getLogsPage({ ...params, limit: 100, offset })
    logs.push(...page.logs)
    if (!page.hasMore || !page.logs.length) return logs
  }
}

export async function getLogsSummary(period: 'day' | 'week' | 'month'): Promise<LogsSummary> {
  return apiFetch<LogsSummary>(`/v1/logs/summary?period=${period}`)
}

export async function createLog(data: CreateLogInput): Promise<Log> {
  const result = await createLogWithStatus(data)
  return result.queued ? result.optimistic : result.data
}

async function createLogQuiet(data: CreateLogInput): Promise<OfflineResult<Log>> {
  const body = { ...data, local_date: data.local_date ?? todayLocalISO(detectIanaTimezone()) }
  return offlineMutate(
    data.type === 'food' ? 'food_log' : 'log',
    'POST',
    '/v1/logs',
    body,
    (item) => {
      const now = new Date().toISOString()
      return {
        ...body,
        id: `pending-${item.id}`,
        pending: true,
        created_at: now,
        local_date: body.local_date,
      } as unknown as Log
    },
  )
}

export async function createLogWithStatus(data: CreateLogInput): Promise<OfflineResult<Log>> {
  const result = await createLogQuiet(data)
  syncBus.emit('logs:created')
  return result
}

/**
 * FE-RCA F3 — batch create. The FE wants to commit a multi-item meal as
 * one user-intent unit instead of N sequential one-food sheet opens.
 *
 * Backend status: the plural `/v1/logs/batch` endpoint (BE Phase 6a) is
 * pending. Until it ships, we fan out N parallel `createLog` calls — the
 * UX win (one tap to commit the whole meal) is independent of the
 * server-side atomicity win, and this function is the single seam to
 * swap in `/v1/logs/batch` later without touching any caller.
 *
 * Failure semantics: returns the array of successfully-created Log rows.
 * Failures are surfaced via `failures.length` so the caller can render a
 * partial-success toast ("Logged 3 of 4 items — couldn't find 'maca'").
 */
export interface BatchCreateLogResult {
  created: Log[]
  queued: number
  failures: Array<{ index: number; error: string }>
}

export async function createLogs(items: CreateLogInput[]): Promise<BatchCreateLogResult> {
  if (items.length === 0) return { created: [], queued: 0, failures: [] }

  const settled = await Promise.allSettled(items.map(createLogQuiet))
  let queued = 0
  const created: Log[] = []
  const failures: BatchCreateLogResult['failures'] = []
  settled.forEach((res, index) => {
    if (res.status === 'fulfilled') {
      if (res.value.queued) queued++
      created.push(res.value.queued ? res.value.optimistic : res.value.data)
    } else {
      const error = res.reason instanceof Error ? res.reason.message : 'Failed to create log'
      failures.push({ index, error })
    }
  })
  if (created.length > 0) syncBus.emit('logs:created')
  return { created, queued, failures }
}

/** A PATCH payload: merged over the stored one. Send null to remove a key; undefined never reaches the server (JSON drops it). */
export type LogPayloadPatch<T = Log['payload']> = { [K in keyof T]?: T[K] | null }

export async function updateLog(
  id: string,
  payload: LogPayloadPatch
): Promise<Log> {
  const log = await apiFetch<Log>(`/v1/logs/${id}`, { method: 'PATCH', body: { payload } })
  syncBus.emit('logs:updated')
  return log
}

export async function deleteLog(id: string): Promise<void> {
  await apiFetch(`/v1/logs/${id}`, { method: 'DELETE' })
  syncBus.emit('logs:deleted')
}

export async function bulkDeleteLogs(ids: string[]): Promise<{ deleted: number }> {
  const result = await apiFetch<{ deleted: number }>('/v1/logs/bulk-delete', { method: 'POST', body: { ids } })
  syncBus.emit('logs:deleted')
  return result
}
