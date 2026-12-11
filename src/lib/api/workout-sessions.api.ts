import { apiFetch } from './client'
import { offlineMutate } from '@/lib/offline/mutate'
import { syncBus } from '@/lib/sync/sync-bus'
import { useAuthStore } from '@/stores/auth.store'
import type { OfflineResult } from '@/types/offline.types'
import type { WorkoutSession, ExerciseHistory, StartSessionInput, SessionExercise } from '@/types/workout-session.types'

export async function startWorkoutSession(input: StartSessionInput): Promise<WorkoutSession> {
  const result = await startWorkoutSessionWithStatus(input)
  return result.queued ? result.optimistic : result.data
}

export async function startWorkoutSessionWithStatus(
  input: StartSessionInput,
): Promise<OfflineResult<WorkoutSession>> {
  const result = await offlineMutate<WorkoutSession>('workout_start', 'POST', '/v1/workout-sessions', input, (item) => {
    const now = new Date().toISOString()
    return {
      id: `pending-${item.id}`,
      user_id: useAuthStore.getState().user?.id ?? '',
      plan_id: input.plan_id ?? null,
      plan_day_index: input.plan_day_index ?? null,
      day_name: input.day_name ?? 'Workout',
      status: 'in_progress',
      started_at: now,
      completed_at: null,
      exercises: (input.exercises ?? []).map((exercise) => ({
        name: exercise.name,
        muscle_group: exercise.muscle_group ?? null,
        planned_sets: exercise.planned_sets ?? 3,
        planned_reps: exercise.planned_reps ?? 10,
        rest_seconds: exercise.rest_seconds ?? 90,
        status: 'pending',
        sets: [],
      })),
      total_volume_kg: null,
      duration_minutes: null,
      notes: null,
      created_at: now,
    }
  })
  if (!result.queued) syncBus.emit('workout:session-updated')
  return result
}

export async function getWorkoutSession(id: string): Promise<WorkoutSession> {
  return apiFetch<WorkoutSession>(`/v1/workout-sessions/${id}`)
}

export async function updateWorkoutSession(
  id: string,
  data: { exercises?: SessionExercise[]; notes?: string; started_at?: string; version?: number }
): Promise<WorkoutSession> {
  const result = await updateWorkoutSessionWithStatus(id, data)
  return result.queued ? result.optimistic : result.data
}

export async function updateWorkoutSessionWithStatus(
  id: string,
  data: { exercises?: SessionExercise[]; notes?: string; started_at?: string; version?: number },
): Promise<OfflineResult<WorkoutSession>> {
  return offlineMutate(
    'workout_patch',
    'PATCH',
    `/v1/workout-sessions/${id}`,
    data,
    () => ({ id, ...data } as unknown as WorkoutSession),
  )
}

/** `current`: the session on screen, which stands in (marked completed) when the finish is queued offline. */
export async function completeWorkoutSession(id: string, current: WorkoutSession): Promise<WorkoutSession> {
  const result = await completeWorkoutSessionWithStatus(id, current)
  return result.queued ? result.optimistic : result.data
}

export async function completeWorkoutSessionWithStatus(
  id: string,
  current: WorkoutSession,
): Promise<OfflineResult<WorkoutSession>> {
  const result = await offlineMutate<WorkoutSession>(
    'workout_complete',
    'POST',
    `/v1/workout-sessions/${id}/complete`,
    undefined,
    () => ({ ...current, id, status: 'completed', completed_at: new Date().toISOString() }),
  )
  if (!result.queued) syncBus.emit('workout:session-updated')
  return result
}

export async function abandonWorkoutSession(id: string): Promise<WorkoutSession> {
  const session = await apiFetch<WorkoutSession>(`/v1/workout-sessions/${id}/abandon`, { method: 'POST' })
  syncBus.emit('workout:session-updated')
  return session
}

export async function getExerciseHistory(exercise: string, limit = 4): Promise<ExerciseHistory[]> {
  const res = await apiFetch<{ history: ExerciseHistory[] }>(
    `/v1/workout-sessions/history?exercise=${encodeURIComponent(exercise)}&limit=${limit}`
  )
  return res.history ?? []
}

export async function getInProgressSession(): Promise<WorkoutSession | null> {
  const res = await apiFetch<{ session: WorkoutSession | null }>('/v1/workout-sessions/in-progress')
  return res.session
}

export async function getWorkoutHistory(limit = 10): Promise<WorkoutSession[]> {
  const res = await apiFetch<{ sessions: WorkoutSession[] }>(`/v1/workout-sessions/history?limit=${limit}`)
  return res.sessions ?? []
}
