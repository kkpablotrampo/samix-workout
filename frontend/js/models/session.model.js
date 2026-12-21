/**
 * Session = um treino concluído (histórico), com o registro de CADA série.
 * A validação completa e a "foto" do planejado são feitas no banco (função finish_session).
 *
 * App: { id, workoutId, workoutName, workoutColor, date, durationMin, notes,
 *        totalExercises, totalSets, doneSets, completedExerciseIds[],
 *        exercises: [{ exerciseId, name, target:{sets,reps,load,rest},
 *                      sets:[{ number, load, reps, restSec, completedAt }] }] }
 */
export const SESSION_SUMMARY_COLUMNS = [
  'id', 'workout_id', 'workout_name', 'workout_color', 'date', 'duration_min', 'notes',
  'total_exercises', 'total_sets', 'done_sets', 'completed_exercise_ids',
].join(',');

export class SessionModel {
  static fromRow(r) {
    const s = {
      id: r.id,
      workoutId: r.workout_id,
      workoutName: r.workout_name,
      workoutColor: r.workout_color,
      date: r.date,
      durationMin: r.duration_min ?? null,
      notes: r.notes ?? '',
      totalExercises: r.total_exercises ?? 0,
      totalSets: r.total_sets ?? 0,
      doneSets: r.done_sets ?? 0,
      completedExerciseIds: r.completed_exercise_ids ?? [],
    };
    if (r.exercises !== undefined) s.exercises = r.exercises ?? [];
    return s;
  }
}
