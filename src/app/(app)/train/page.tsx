'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { CalendarDays } from 'lucide-react'

import { formatDashboardDate } from '@/components/dashboard/dashboard-helpers'
import { LargeTitleHeader } from '@/components/layout/screen-header'
import { OfflineBand } from '@/components/shared/offline-band'
import { BottomSheet } from '@/components/ui/bottom-sheet'
import { ErrorState } from '@/components/ui/fiqr/error-state'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/fiqr/icons'
import { RoundButton } from '@/components/ui/fiqr/round-button'
import { SecondaryButton } from '@/components/ui/fiqr/secondary-button'
import { Enter, HistoryCard, NextUpCard, ProgramCard, SectionTitle, TrainSkeleton, VolumeCard } from '@/components/workout/train-cards'
import { OFFLINE_START, completedSessions, plannedDays, startedOnText, weekVolume } from '@/components/workout/train-data'
import { UnfinishedWorkoutSheet } from '@/components/workout/unfinished-workout-sheet'
import { WeekStrip, addDays, weekDays } from '@/components/ui/fiqr/week-strip'
import { useSetGeoScreen } from '@/contexts/geo-screen-context'
import { useCachedQuery } from '@/hooks/use-cached-query'
import { useSyncRefetch } from '@/hooks/use-sync-refetch'
import { useUserTimezone } from '@/hooks/useUserTimezone'
import { getPlans } from '@/lib/api/plans.api'
import { abandonWorkoutSession, getInProgressSession, getWorkoutHistory, startWorkoutSessionWithStatus } from '@/lib/api/workout-sessions.api'
import { todayLocalISO } from '@/lib/timezone'
import { useFirstPaint } from '@/lib/use-first-paint'
import { plural } from '@/lib/utils'
import { deriveWorkoutEntryLabel, nextWorkoutDayIndex } from '@/lib/workout-session'
import { useUIStore } from '@/stores/ui.store'
import type { WorkoutPlan } from '@/types/plans.types'
import type { WorkoutSession } from '@/types/workout-session.types'

interface TrainData {
  workoutPlan: WorkoutPlan | null
  inProgress: WorkoutSession | null
  history: WorkoutSession[]
}

const EMPTY_HISTORY: WorkoutSession[] = []
const shortDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'narrow', timeZone: 'UTC' })

export default function ActivityPage() {
  const router = useRouter()
  const tz = useUserTimezone()
  const first = useFirstPaint('train')
  const [selectedDate, setSelectedDate] = useState(() => todayLocalISO(tz))
  const [starting, setStarting] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  // Read once per visit: the in-progress card's minutes need not tick.
  const [mountedAt] = useState(() => Date.now())
  const programRef = useRef<HTMLElement>(null)

  const todayAtMountRef = useRef<string | null>(null)
  if (todayAtMountRef.current === null) todayAtMountRef.current = todayLocalISO(tz)
  useEffect(() => {
    const newToday = todayLocalISO(tz)
    if (selectedDate === todayAtMountRef.current && newToday !== todayAtMountRef.current) {
      setSelectedDate(newToday)
      todayAtMountRef.current = newToday
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional stale selectedDate comparison
  }, [tz])

  useSetGeoScreen('activity', { selectedDate })

  const fetchData = useCallback(async (): Promise<TrainData> => {
    const failures: unknown[] = []
    const fail = <T,>(fallback: T) => (error: unknown) => { failures.push(error); return fallback }
    const [plansRes, inProgress, history] = await Promise.all([
      getPlans({ type: 'workout', active_only: true }).catch(fail([])),
      getInProgressSession().catch(fail(null)),
      getWorkoutHistory(50).catch(fail([])),
    ])
    // All three failing means there is nothing true to show; report it instead of "No program yet".
    if (failures.length === 3) throw failures[0]
    const workoutPlan = (plansRes.find((plan) => plan.type === 'workout') as WorkoutPlan | undefined) ?? null
    return { workoutPlan, inProgress, history }
  }, [])

  const { data, loading, refetch } = useCachedQuery('train', fetchData, [])
  const refresh = useCallback(() => { void refetch() }, [refetch])

  useEffect(() => {
    window.addEventListener('workout:plan-deactivated', refresh)
    window.addEventListener('workout:session-updated', refresh)
    return () => {
      window.removeEventListener('workout:plan-deactivated', refresh)
      window.removeEventListener('workout:session-updated', refresh)
    }
  }, [refresh])
  useSyncRefetch(['plans:*', 'workout:advanced', 'workout:session-updated'], refresh)

  const today = todayLocalISO(tz)
  const workoutPlan = data?.workoutPlan ?? null
  const inProgress = data?.inProgress ?? null
  const history = data?.history ?? EMPTY_HISTORY
  const nextIdx = useMemo(() => nextWorkoutDayIndex(workoutPlan), [workoutPlan])
  const days = workoutPlan?.content?.days ?? []
  const nextWorkout = nextIdx >= 0 ? days[nextIdx] ?? null : null
  const isRestDay = nextWorkout?.is_rest_day === true
  const entryLabel = deriveWorkoutEntryLabel(inProgress, nextIdx >= 0 ? nextIdx : null)
  const isResume = entryLabel === 'Resume Workout'

  const doneDates = useMemo(() => {
    const set = new Set<string>()
    for (const session of history) if (session.completed_at) set.add(todayLocalISO(tz, new Date(session.completed_at)))
    return set
  }, [history, tz])

  const plannedByDate = useMemo(() => plannedDays(workoutPlan?.content?.days ?? [], nextIdx, today, doneDates.has(today)), [workoutPlan, nextIdx, today, doneDates])
  const planned = useMemo(() => new Set(plannedByDate.keys()), [plannedByDate])
  const plannedOn = plannedByDate.get(selectedDate)

  const selectedDateHistory = useMemo(() => history.filter((session) => (
    Boolean(session.completed_at) && todayLocalISO(tz, new Date(session.completed_at!)) === selectedDate
  )), [history, selectedDate, tz])

  const completedHistory = useMemo(() => completedSessions(history), [history])
  const week = useMemo(() => weekDays(today, 1), [today])
  const perDay = useMemo(() => weekVolume(completedHistory, week, tz), [completedHistory, week, tz])
  const sessionsThisWeek = useMemo(() => completedHistory.filter((session) => week.includes(todayLocalISO(tz, new Date(session.completed_at!)))).length, [completedHistory, week, tz])

  const handleStartWorkout = async (discard?: WorkoutSession) => {
    if (starting) return
    setStarting(true)
    setAskOpen(false)
    try {
      if (discard) await abandonWorkoutSession(discard.id)
      const result = await startWorkoutSessionWithStatus({ plan_id: workoutPlan?.id, plan_day_index: nextIdx >= 0 ? nextIdx : undefined, day_name: nextWorkout?.name })
      // A start queued offline has no session to open yet (its pending id never loads), so Train stays put.
      if (result.queued) { toast.success(OFFLINE_START); return }
      if (!result.data?.id) throw new Error('No session id')
      router.push(`/train/session?id=${result.data.id}`)
    } catch {
      toast.error("Couldn't start the workout. Try again.")
      void refetch()
    } finally {
      setStarting(false)
    }
  }

  const handleResume = () => {
    if (inProgress) router.push(`/train/session?id=${inProgress.id}`)
  }

  // A tap opens that day's workouts; a swipe moves the strip a whole week and only changes the selection.
  const selectDay = (iso: string) => {
    const weekShift = Math.abs(new Date(`${iso}T12:00:00Z`).getTime() - new Date(`${selectedDate}T12:00:00Z`).getTime()) === 7 * 86400000
    setSelectedDate(iso)
    if (!weekShift) setCalendarOpen(true)
  }
  // The calendar goes back any number of weeks, and forward only into weeks with a planned day.
  const nextWeekStart = weekDays(addDays(selectedDate, 7), 1)[0]
  const canNextWeek = nextWeekStart <= today || [...planned].some((day) => day >= nextWeekStart)
  const plannedSessions = workoutPlan ? days.filter((day) => !day.is_rest_day).length : null
  const exerciseCount = nextWorkout?.exercises?.length ?? 0
  const liveSets = inProgress ? inProgress.exercises.flatMap((exercise) => exercise.sets) : []
  const liveMinutes = inProgress?.started_at ? Math.max(0, Math.floor((mountedAt - new Date(inProgress.started_at).getTime()) / 60000)) : 0
  const afterRest = isRestDay ? days.slice(nextIdx + 1).concat(days.slice(0, nextIdx)).find((day) => !day.is_rest_day) : undefined
  const nextName = nextWorkout?.name || `Day ${nextIdx + 1}`

  const hero = !workoutPlan ? (
    <NextUpCard
      eyebrow="Next up"
      title="No program yet"
      meta="Geo can build one around your goals and kit."
      action={<SecondaryButton onNavy arrow type="button" onClick={() => useUIStore.getState().openSheet('geo-companion')}>Ask Geo for a program</SecondaryButton>}
    />
  ) : isRestDay ? (
    <NextUpCard
      eyebrow="Today"
      title="Rest day"
      meta={afterRest ? `Recover today. ${afterRest.name || 'Your next session'} is up next.` : 'Recover today.'}
      action={<SecondaryButton onNavy arrow type="button" onClick={() => programRef.current?.scrollIntoView({ behavior: 'smooth' })}>See program</SecondaryButton>}
    />
  ) : (
    <NextUpCard
      eyebrow={isResume ? (liveMinutes < 120 ? `In progress · ${liveMinutes} min` : `Unfinished since ${startedOnText(inProgress!.started_at)}`) : 'Today'}
      title={(isResume ? inProgress?.day_name : nextWorkout?.name) || `Day ${nextIdx + 1}`}
      meta={isResume ? `${liveSets.filter((set) => set.completed).length} of ${liveSets.length} sets` : `${plural(exerciseCount, 'exercise')} · ${Math.max(15, Math.round((exerciseCount * 7.5) / 5) * 5)} min`}
      action={(
        <>
          <SecondaryButton onNavy arrow type="button" disabled={starting} data-testid="activity-start-workout-button" onClick={() => (isResume ? handleResume() : inProgress ? setAskOpen(true) : void handleStartWorkout())}>
            {starting ? 'Starting…' : isResume ? 'Resume workout' : 'Start workout'}
          </SecondaryButton>
          {isResume && liveMinutes >= 720 ? (
            <button type="button" onClick={() => void abandonWorkoutSession(inProgress!.id).then(() => { toast.success('Workout ended'); void refetch() }).catch(() => toast.error("Couldn't end the workout. Try again."))} className="-mb-2 mt-2 flex min-h-11 w-full items-center justify-center text-[15px] font-semibold text-cream-60 active:opacity-60">End it and start fresh</button>
          ) : null}
        </>
      )}
    />
  )

  return (
    <div className="mx-auto w-full max-w-md px-gutter">
      <LargeTitleHeader
        title="Train"
        subtitle={formatDashboardDate(today)}
        actions={(
          <RoundButton aria-label="Open workout calendar" onClick={() => setCalendarOpen(true)}><CalendarDays strokeWidth={1.75} /></RoundButton>
        )}
      >
        <WeekStrip className="mt-4" selected={selectedDate} today={today} onSelect={selectDay} marked={doneDates} markLabel="workout done" planned={planned} weekStartsOn={1} />
      </LargeTitleHeader>

      <div className="-mx-gutter mt-3"><OfflineBand /></div>

      {!data && loading ? (
        <TrainSkeleton />
      ) : !data ? (
        <div className="mt-6"><ErrorState onRetry={refresh}>I couldn&apos;t load your training. Check your connection and try again.</ErrorState></div>
      ) : (
        <div className="mt-5 flex flex-col gap-3">
          <Enter first={first} layer="hero">{hero}</Enter>

          <Enter first={first} layer="tile">
            <SectionTitle>This week</SectionTitle>
            <VolumeCard perDay={perDay} labels={week.map(shortDay)} todayIndex={week.indexOf(today)} sessions={sessionsThisWeek} planned={plannedSessions} first={first} />
          </Enter>

          <section ref={programRef} className="scroll-mt-24">
            <SectionTitle trailing={days.length ? `Day ${nextIdx + 1} of ${days.length}` : undefined}>Program</SectionTitle>
            {workoutPlan ? (
              <>
                <ProgramCard days={days} nextIdx={nextIdx} first={first} />
                <button type="button" onClick={() => router.push(`/plans/view?id=${workoutPlan.id}`)} className="mt-1 flex min-h-11 items-center gap-1 px-2 text-[15px] font-semibold text-ink active:opacity-60">
                  View full plan <ChevronRightIcon className="size-4" />
                </button>
              </>
            ) : null}
            <button type="button" onClick={() => router.push('/plans/new/workout')} className="mt-1 flex min-h-11 items-center gap-1 px-2 text-[15px] font-semibold text-ink active:opacity-60">
              {workoutPlan ? 'Build a new plan' : 'Build a plan'} <ChevronRightIcon className="size-4" />
            </button>
          </section>

          <section>
            <SectionTitle>History</SectionTitle>
            <HistoryCard sessions={completedHistory} tz={tz} first={first} onOpen={(id) => router.push(`/train/session?id=${id}`)} onLog={() => router.push('/logs/new/workout')} />
          </section>
        </div>
      )}

      <BottomSheet open={calendarOpen} onClose={() => setCalendarOpen(false)} ariaLabel="Workout history calendar">
        <div className="px-4 pb-6 pt-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <RoundButton aria-label="Previous week" onClick={() => setSelectedDate(addDays(selectedDate, -7))}><ChevronLeftIcon /></RoundButton>
            <p aria-live="polite" className="truncate text-body font-semibold text-ink">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <RoundButton aria-label="Next week" onClick={() => setSelectedDate(addDays(selectedDate, 7))} disabled={!canNextWeek} className="disabled:opacity-40"><ChevronRightIcon /></RoundButton>
          </div>
          <WeekStrip selected={selectedDate} today={today} onSelect={setSelectedDate} marked={doneDates} markLabel="workout done" planned={planned} weekStartsOn={1} />
          <div className="mt-4 overflow-hidden rounded-card bg-[var(--surface-card,var(--color-card))] shadow-[var(--shadow-card)]">
            {selectedDateHistory.length === 0 ? <p className="px-5 py-5 text-[14px] text-ink-65">{plannedOn ? `${plannedOn.name || 'A workout'} is planned` : 'No workout on this day'}</p> : selectedDateHistory.map((session) => (
              <button key={session.id} type="button" onClick={() => router.push(`/train/session?id=${session.id}`)} className="flex min-h-16 w-full items-center gap-3 border-b border-ink-06 px-5 py-3 text-left last:border-b-0 active:bg-ink-04">
                <span className="min-w-0 flex-1"><span className="block truncate text-[15.5px] font-semibold text-ink">{session.day_name}</span><span className="block text-[13px] text-ink-65">{session.duration_minutes ?? 0} min</span></span>
                <ChevronRightIcon className="size-4 shrink-0 text-ink-35" />
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>

      <UnfinishedWorkoutSheet open={askOpen} session={inProgress} nextName={nextName} onClose={() => setAskOpen(false)} onResume={handleResume} onDiscard={() => void handleStartWorkout(inProgress ?? undefined)} />
    </div>
  )
}
