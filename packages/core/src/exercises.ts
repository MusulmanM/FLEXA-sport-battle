/**
 * Exercises are data, not code branches (spec §4). Phase 1 only needs the registry
 * for navigation; phase 2 adds landmarks, angle thresholds, voice cues and MET values
 * to each config without changing callers.
 */
export const EXERCISE_IDS = ["push_up", "squat", "sit_up", "pull_up", "run"] as const
export type ExerciseId = (typeof EXERCISE_IDS)[number]

export type ExerciseKind = "camera" | "gps"

export interface ExerciseConfig {
  id: ExerciseId
  kind: ExerciseKind
  /** Delivery phase that makes it playable (spec §12). */
  phase: number
}

export const EXERCISES: Readonly<Record<ExerciseId, ExerciseConfig>> = {
  push_up: { id: "push_up", kind: "camera", phase: 2 },
  squat: { id: "squat", kind: "camera", phase: 2 },
  sit_up: { id: "sit_up", kind: "camera", phase: 2 },
  pull_up: { id: "pull_up", kind: "camera", phase: 2 },
  run: { id: "run", kind: "gps", phase: 5 },
}

/** The phase currently deployed. Features from later phases render a "coming soon" state. */
export const CURRENT_PHASE = 1

export function isExerciseAvailable(id: ExerciseId, currentPhase: number = CURRENT_PHASE): boolean {
  return EXERCISES[id].phase <= currentPhase
}
