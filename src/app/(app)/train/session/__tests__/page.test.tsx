import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ getWorkoutSession: vi.fn(), updateWorkoutSession: vi.fn(), completeWorkoutSession: vi.fn(), searchExercises: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), useSearchParams: () => new URLSearchParams('id=s-old') }))
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }) }))
vi.mock('@/contexts/geo-screen-context', () => ({ useSetGeoScreen: () => {} }))
vi.mock('@/hooks/useUserTimezone', () => ({ useUserTimezone: () => 'UTC' }))
vi.mock('@/lib/platform/app', () => ({ haptic: vi.fn() }))
vi.mock('@/lib/platform/health', () => ({ writeWorkoutToHealth: vi.fn() }))
vi.mock('@/lib/api/exercises.api', () => ({ searchExercises: mocks.searchExercises }))
vi.mock('@/lib/api/workout-sessions.api', () => ({
  getWorkoutSession: mocks.getWorkoutSession, updateWorkoutSession: mocks.updateWorkoutSession,
  completeWorkoutSession: mocks.completeWorkoutSession, abandonWorkoutSession: vi.fn(),
}))
// The number as it is, so a NaN shows instead of the count's first frame.
vi.mock('@/components/ui/fiqr/count-up', () => ({ CountUp: ({ value }: { value: number }) => <span>{String(value)}</span> }))

import WorkoutFollowPage from '../page'
import { toast } from 'sonner'
import { ApiException } from '@/types/api.types'

// Mirrors workout-sessions.controller.ts getSession (a workout_sessions row, select *): an old finished session whose
// sets hold a rep range in actual_reps, so completeSession's volume came out NaN and was stored as null.
const oldSession = {
  id: 's-old', user_id: 'u', plan_id: 'p1', plan_day_index: 0, day_name: 'Push A', status: 'completed',
  started_at: '2026-10-20T07:00:00.000Z', completed_at: '2026-10-20T08:00:00.000Z',
  total_volume_kg: null, duration_minutes: 60, notes: null, created_at: '2026-10-20T07:00:00.000Z', deleted_at: null,
  exercises: [{
    name: 'Cable Fly', muscle_group: 'chest', planned_sets: 3, planned_reps: 10, rest_seconds: 90, instructions: [], notes: null, status: 'completed',
    sets: [
      { completed: true, set_number: 1, actual_reps: '10-12', actual_weight_kg: 1, planned_reps: 10, planned_weight_kg: null, completed_at: '2026-10-20T07:10:00.000Z' },
      { completed: true, set_number: 2, actual_reps: '10-12', actual_weight_kg: null, planned_reps: 10, planned_weight_kg: null, completed_at: '2026-10-20T07:12:00.000Z' },
      { completed: false, set_number: 3, actual_reps: null, actual_weight_kg: null, planned_reps: 10, planned_weight_kg: null, completed_at: null },
    ],
  }],
}

describe('Opening a past workout', () => {
  it('keeps its start time and shows a real volume', async () => {
    mocks.getWorkoutSession.mockResolvedValue(oldSession)
    mocks.updateWorkoutSession.mockResolvedValue(oldSession)
    render(<WorkoutFollowPage />)
    expect(await screen.findByText('Session done')).toBeInTheDocument()
    // A finished session has no clock to reset (it is far past the 6-hour stale mark).
    expect(mocks.updateWorkoutSession).not.toHaveBeenCalled()
    const totals = screen.getByRole('region', { name: 'Session totals' })
    expect(totals.textContent).not.toContain('NaN')
    expect(totals.textContent).toContain('10kg')
    expect(screen.getByRole('list', { name: 'Cable Fly sets' }).textContent).toBe('1 kg × 10BW × 10')
  })
})

// startSession's row for a session under way: carried-forward sets hold last time's numbers in previous_*.
const set = (n: number, extra: Record<string, unknown> = {}) => ({
  set_number: n, planned_reps: 10, planned_weight_kg: null, actual_reps: null, actual_weight_kg: null, completed: false, completed_at: null, ...extra,
})
const liveSession = (exercises: Record<string, unknown>[]) => ({
  id: 's-old', version: 1, user_id: 'u', plan_id: 'p1', plan_day_index: 1, day_name: 'Pull', status: 'in_progress',
  started_at: new Date(Date.now() - 20 * 60_000).toISOString(), completed_at: null,
  total_volume_kg: null, duration_minutes: null, notes: null, created_at: new Date().toISOString(), deleted_at: null,
  exercises: exercises.map((exercise) => ({ muscle_group: 'back', planned_sets: 2, planned_reps: 10, rest_seconds: 90, instructions: [], notes: null, status: 'pending', ...exercise })),
})

describe('A workout under way', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.updateWorkoutSession.mockImplementation(async (id: string, data: object) => ({ ...liveSession([]), id, ...data }))
  })

  it('shows a timed exercise\'s target in seconds', async () => {
    // A plank from the plan: startSession copies duration_seconds and still fills planned_reps with its default 10.
    mocks.getWorkoutSession.mockResolvedValue(liveSession([{ name: 'Plank', planned_sets: 3, rest_seconds: 60, duration_seconds: 60, sets: [set(1), set(2), set(3)] }]))
    render(<WorkoutFollowPage />)
    expect(await screen.findByText(/^3 × 60 s/)).toBeInTheDocument()
    expect(screen.queryByText(/3 × 10/)).not.toBeInTheDocument()
  })

  it('a timed set records seconds, not reps, and the receipt shows them', async () => {
    const session = liveSession([{ name: 'Plank', planned_sets: 1, rest_seconds: 60, duration_seconds: 60, sets: [set(1)] }])
    mocks.getWorkoutSession.mockResolvedValue(session)
    // completeSession as the backend runs it: a completed set with no actual_reps is backfilled from planned_reps.
    mocks.completeWorkoutSession.mockImplementation(async () => {
      const saved = mocks.updateWorkoutSession.mock.lastCall![1].exercises
      const exercises = saved.map((exercise: { sets: Record<string, unknown>[] }) => ({ ...exercise, sets: exercise.sets.map((s) => (s.completed ? { ...s, actual_reps: s.actual_reps ?? s.planned_reps } : s)) }))
      return { ...session, exercises, status: 'completed', completed_at: new Date().toISOString(), total_volume_kg: 0, duration_minutes: 5 }
    })
    render(<WorkoutFollowPage />)

    expect(await screen.findByLabelText('seconds')).toHaveValue('60')
    expect(screen.queryByLabelText('reps')).toBeNull()
    expect(screen.queryByLabelText('weight')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'More seconds' }))
    expect(screen.getByLabelText('seconds')).toHaveValue('65')
    fireEvent.click(screen.getByRole('button', { name: 'Complete set 1' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0])

    await waitFor(() => expect(mocks.completeWorkoutSession).toHaveBeenCalled())
    expect(mocks.updateWorkoutSession.mock.lastCall![1].exercises[0].sets[0]).toMatchObject({ completed: true, actual_seconds: 65, actual_reps: null })
    expect((await screen.findByRole('list', { name: 'Plank sets' })).textContent).toBe('65 s')
    expect(screen.queryByText(/reps/)).toBeNull()
  })

  it('saves the set ticked just before Finish, then finishes', async () => {
    const session = liveSession([{ name: 'Lat Pulldown', planned_sets: 1, sets: [set(1, { planned_weight_kg: 50, previous_reps: 10, previous_weight_kg: 50 })] }])
    mocks.getWorkoutSession.mockResolvedValue(session)
    mocks.completeWorkoutSession.mockImplementation(async () => ({ ...session, status: 'completed', completed_at: new Date().toISOString(), total_volume_kg: 500, duration_minutes: 20 }))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Complete set 1' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0])

    await waitFor(() => expect(mocks.completeWorkoutSession).toHaveBeenCalled())
    expect(mocks.updateWorkoutSession).toHaveBeenCalledWith('s-old', { version: 1, exercises: [expect.objectContaining({ sets: [expect.objectContaining({ completed: true, actual_weight_kg: 50, actual_reps: 10 })] })] })
    expect(mocks.updateWorkoutSession.mock.invocationCallOrder[0]).toBeLessThan(mocks.completeWorkoutSession.mock.invocationCallOrder[0])
  })

  it('uses the returned version for a chained save and keeps edits made during the first save', async () => {
    const session = liveSession([{ name: 'Row', planned_sets: 1, sets: [set(1)] }])
    mocks.getWorkoutSession.mockResolvedValue(session)
    let resolveFirst!: (value: object) => void
    mocks.updateWorkoutSession
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
      .mockImplementationOnce(async (_id, data) => ({ ...session, ...data, version: 3 }))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'More weight' }))
    await waitFor(() => expect(mocks.updateWorkoutSession).toHaveBeenCalledTimes(1))
    expect(mocks.updateWorkoutSession.mock.calls[0][1].version).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'More weight' }))
    // Finish queues the latest edit behind the still-running first save.
    fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0])
    mocks.completeWorkoutSession.mockImplementation(async (_id, current) => ({ ...current, status: 'completed' }))
    await act(async () => { resolveFirst({ ...session, version: 2 }) })
    await waitFor(() => expect(mocks.updateWorkoutSession).toHaveBeenCalledTimes(2))
    expect(mocks.updateWorkoutSession.mock.calls[1][1]).toMatchObject({ version: 2, exercises: [{ sets: [{ actual_weight_kg: 5 }] }] })
    await waitFor(() => expect(mocks.completeWorkoutSession).toHaveBeenCalled())
    expect(mocks.completeWorkoutSession.mock.calls[0][1].version).toBe(3)
  })

  it('stops Finish once after a background STALE_SESSION and then finishes Geo’s version', async () => {
    const session = liveSession([{ name: 'Row', planned_sets: 1, sets: [set(1)] }])
    const latest = { ...liveSession([{ name: 'Geo Row', planned_sets: 1, sets: [set(1, { actual_weight_kg: 70 })] }]), version: 7 }
    mocks.getWorkoutSession.mockResolvedValue(session)
    mocks.updateWorkoutSession.mockRejectedValueOnce(new ApiException(409, 'Conflict', 'STALE_SESSION', undefined, { session: latest }))
    mocks.completeWorkoutSession.mockImplementation(async (_id, current) => ({ ...current, status: 'completed' }))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'More weight' }))
    const card = (await screen.findByRole('heading', { name: 'Geo Row' })).closest('article')!
    expect(within(card).getByLabelText('weight')).toHaveValue('70')
    expect(toast.info).toHaveBeenCalledWith('Geo changed this workout. Check your last set.')
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0]) })
    expect(mocks.completeWorkoutSession).not.toHaveBeenCalled()
    expect(toast.info).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0])
    await waitFor(() => expect(mocks.completeWorkoutSession).toHaveBeenCalledWith('s-old', latest))
    expect(mocks.updateWorkoutSession).toHaveBeenCalledTimes(1)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('stops an immediate Finish when its last set conflicts and allows the second tap', async () => {
    const session = liveSession([{ name: 'Row', planned_sets: 1, sets: [set(1)] }])
    const latest = { ...session, version: 2 }
    mocks.getWorkoutSession.mockResolvedValue(session)
    mocks.updateWorkoutSession.mockRejectedValueOnce(new ApiException(409, 'Conflict', 'STALE_SESSION', undefined, { session: latest }))
    mocks.completeWorkoutSession.mockImplementation(async (_id, current) => ({ ...current, status: 'completed' }))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Complete set 1' }))
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0]) })
    expect(toast.info).toHaveBeenCalledWith('Geo changed this workout. Check your last set.')
    expect(mocks.completeWorkoutSession).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0])
    await waitFor(() => expect(mocks.completeWorkoutSession).toHaveBeenCalledWith('s-old', latest))
    expect(mocks.updateWorkoutSession).toHaveBeenCalledTimes(1)
  })

  it('only promises saved sets on exit once the debounced write or its retry succeeds', async () => {
    const session = liveSession([{ name: 'Row', planned_sets: 1, sets: [set(1)] }])
    mocks.getWorkoutSession.mockResolvedValue(session)
    let rejectSave!: (error: Error) => void
    mocks.updateWorkoutSession.mockImplementationOnce(() => new Promise((_, reject) => { rejectSave = reject }))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'More weight' }))
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }))
    const pending = 'Saving your sets. Wait a moment before you leave.'
    expect(await screen.findByText(pending)).toBeInTheDocument()
    expect(mocks.updateWorkoutSession).not.toHaveBeenCalled()
    await waitFor(() => expect(mocks.updateWorkoutSession).toHaveBeenCalledTimes(1))
    expect(screen.getByText(pending)).toBeInTheDocument()
    await act(async () => { rejectSave(new Error('offline')) })
    expect(screen.getByText(pending)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save and exit' }))
    expect(await screen.findByText('Your sets are saved. Pick it up again from Train.')).toBeInTheDocument()
    expect(mocks.updateWorkoutSession).toHaveBeenCalledTimes(2)
  })

  it('keeps the workout open and does not complete when its last save fails', async () => {
    mocks.getWorkoutSession.mockResolvedValue(liveSession([{ name: 'Lat Pulldown', planned_sets: 1, sets: [set(1)] }]))
    mocks.updateWorkoutSession.mockRejectedValue(new Error('Save failed'))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Complete set 1' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Finish workout' })[0])

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to complete workout'))
    expect(mocks.updateWorkoutSession).toHaveBeenCalled()
    expect(mocks.completeWorkoutSession).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Finish workout' })).toBeEnabled()
    expect(screen.getByRole('heading', { name: 'Lat Pulldown' })).toBeInTheDocument()
    expect(screen.queryByText('Session done')).not.toBeInTheDocument()
  })

  it('+ Add set starts from the weight of the last set, done or typed', async () => {
    // First time on Bench Press: startSession left planned_weight_kg null; set 1 was done at 60 kg.
    mocks.getWorkoutSession.mockResolvedValue(liveSession([{ name: 'Bench Press', planned_sets: 1, status: 'completed', sets: [set(1, { actual_reps: 10, actual_weight_kg: 60, completed: true, completed_at: new Date().toISOString() })] }]))
    const { unmount } = render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: '+ Add set' }))
    expect(screen.getByLabelText('weight')).toHaveValue('60')
    unmount()

    // Set 2 has 62.5 typed but isn't done yet.
    mocks.getWorkoutSession.mockResolvedValue(liveSession([{ name: 'Bench Press', status: 'in_progress', sets: [set(1, { actual_reps: 10, actual_weight_kg: 60, completed: true, completed_at: new Date().toISOString() }), set(2, { actual_weight_kg: 62.5 })] }]))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: '+ Add set' }))
    expect(screen.getByRole('button', { name: 'Set 3 62.5 kilograms, edit' })).toBeInTheDocument()
  })

  it('reports a rejected set save before Finish', async () => {
    mocks.getWorkoutSession.mockResolvedValue(liveSession([{ name: 'Row', planned_sets: 1, sets: [set(1)] }]))
    mocks.updateWorkoutSession.mockRejectedValueOnce(new Error('Save failed'))
    render(<WorkoutFollowPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Complete set 1' }))

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      "Couldn't save your last set. Finish will try again.", { id: 'fiqr-set-save' },
    ))
  })

  it('keeps the completed bench set when swapping the two remaining sets', async () => {
    const completed = set(1, {
      actual_reps: 10, actual_weight_kg: 60, completed: true,
      completed_at: new Date().toISOString(), previous_reps: 10,
    })
    const session = liveSession([{
      name: 'Bench Press', muscle_group: 'chest', planned_sets: 3, status: 'in_progress',
      sets: [
        completed,
        set(2, { actual_reps: 8, actual_weight_kg: 55, planned_weight_kg: 60, previous_reps: 10, previous_weight_kg: 60 }),
        set(3),
      ],
    }])
    mocks.getWorkoutSession.mockResolvedValue(session)
    mocks.searchExercises.mockResolvedValue([{ id: 'x1', name: 'Dumbbell Press', primary_muscles: ['chest'], equipment: 'dumbbell', category: 'strength' }])
    render(<WorkoutFollowPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Swap Bench Press' }))
    fireEvent.change(await screen.findByPlaceholderText('Search exercises…'), { target: { value: 'dumbbell' } })
    fireEvent.click(await screen.findByText('Dumbbell Press'))
    fireEvent.click(screen.getByRole('button', { name: 'Swap' }))

    const card = await screen.findByRole('article', { name: 'Exercise 2 of 2', current: 'step', hidden: true })
    expect(within(card).getByText('Dumbbell Press', { selector: 'h2' })).toBeInTheDocument()
    expect(within(card).getByText(/^Set 1 · last time/)).toHaveTextContent('Set 1 · last time —')
    expect(mocks.updateWorkoutSession).toHaveBeenCalledWith('s-old', {
      exercises: [
        { ...session.exercises[0], planned_sets: 1, status: 'completed', sets: [completed] },
        {
          ...session.exercises[0], name: 'Dumbbell Press', planned_sets: 2, status: 'pending',
          sets: [1, 2].map((number) => set(number, { previous_reps: null, previous_weight_kg: null })),
        },
      ],
    })
  })

  it('restores the exercise on screen when removal is rejected', async () => {
    mocks.getWorkoutSession.mockResolvedValue(liveSession([
      { name: 'Row', sets: [set(1)] },
      { name: 'Bench Press', sets: [set(1)] },
    ]))
    let rejectRemove!: (error: Error) => void
    mocks.updateWorkoutSession.mockImplementationOnce(() => new Promise((_, reject) => { rejectRemove = reject }))
    render(<WorkoutFollowPage />)

    await screen.findByRole('heading', { name: 'Row' })
    fireEvent.click(screen.getByRole('button', { name: 'Workout options' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Row' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    const afterRemove = await screen.findByRole('article', { name: 'Exercise 1 of 1', current: 'step', hidden: true })
    expect(within(afterRemove).getByText('Bench Press', { selector: 'h2' })).toBeInTheDocument()

    await act(async () => { rejectRemove(new Error('Remove failed')) })
    const restored = await screen.findByRole('article', { name: 'Exercise 1 of 2', current: 'step', hidden: true })
    expect(within(restored).getByText('Row', { selector: 'h2' })).toBeInTheDocument()
    expect(toast.error).toHaveBeenCalledWith('Failed to remove exercise')
    expect(toast.success).not.toHaveBeenCalled()
  })
})
