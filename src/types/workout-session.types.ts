export type SessionStatus = 'in_progress' | 'completed' | 'abandoned'
export type ExerciseStatus = 'pending' | 'in_progress' | 'completed' | 'skipped'

export interface SetData {
  set_number: number
  /** A number or a range such as "6-8". */
  planned_reps: number | string
  planned_weight_kg: number | null
  actual_reps: number | null
  actual_weight_kg: number | null
  /** Seconds held on a timed exercise's set (the exercise has duration_seconds); its reps stay unset. */
  actual_seconds?: number | null
  completed: boolean
  completed_at: string | null
  previous_reps?: number | null
  previous_weight_kg?: number | null
  /** A timed set's seconds last time, carried forward like previous_reps. */
  previous_seconds?: number | null
}

export interface SessionExercise {
  name: string
  muscle_group: string | null
  planned_sets: number
  /** A number or a range such as "6-8". */
  planned_reps: number | string
  rest_seconds: number
  /** A timed exercise (a plank), copied from the plan; planned_reps then holds only startSession's default. */
  duration_seconds?: number | null
  instructions?: string[]
  notes?: string | null
  status: ExerciseStatus
  sets: SetData[]
}

export interface WorkoutSession {
  id: string
  version?: number
  user_id: string
  plan_id: string | null
  plan_day_index: number | null
  day_name: string
  status: SessionStatus
  started_at: string
  completed_at: string | null
  exercises: SessionExercise[]
  total_volume_kg: number | null
  duration_minutes: number | null
  notes: string | null
  created_at: string
}

export interface ExerciseHistory {
  session_id: string
  date: string
  day_name: string
  exercise: SessionExercise
}

export interface StartSessionInput {
  plan_id?: string
  plan_day_index?: number
  day_name?: string
  exercises?: Array<{
    name: string
    muscle_group?: string
    planned_sets?: number
    planned_reps?: number | string
    rest_seconds?: number
  }>
}
