import { ApiError } from '../core/errors.js';
import { MediaModel } from './media.model.js';
import { isNonEmptyString, isNonNegativeNumber, isPositiveInt } from './validators.js';

/**
 * Exercise = exercício de um treino.
 * App:   { id, workoutId, name, sets, reps, load, rest, notes, mediaId, media, order }
 * Banco: exercises (workout_id, media_id, position)
 * reps é texto para aceitar "12", "10-12", "40s", "até a falha".
 */
export class ExerciseModel {
  static validate(input, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || input.name !== undefined) {
      if (!isNonEmptyString(input.name)) errors.name = 'Nome é obrigatório.';
      else data.name = input.name.trim().slice(0, 80);
    }
    if (!partial || input.sets !== undefined) {
      const sets = Number(input.sets);
      if (!isPositiveInt(sets) || sets > 20) errors.sets = 'Séries deve ser inteiro entre 1 e 20.';
      else data.sets = sets;
    }
    if (!partial || input.reps !== undefined) {
      const reps = String(input.reps ?? '').trim();
      if (!reps) errors.reps = 'Repetições são obrigatórias.';
      else data.reps = reps.slice(0, 20);
    }
    if (input.load !== undefined && input.load !== null && input.load !== '') {
      const load = Number(input.load);
      if (!isNonNegativeNumber(load) || load > 1000) errors.load = 'Carga inválida (0 a 1000 kg).';
      else data.load = Math.round(load * 10) / 10;
    }
    if (input.rest !== undefined && input.rest !== null && input.rest !== '') {
      const rest = Number(input.rest);
      if (!Number.isInteger(rest) || rest < 0 || rest > 900) errors.rest = 'Descanso inválido (0 a 900 s).';
      else data.rest = rest;
    }
    if (input.notes !== undefined) {
      if (typeof input.notes !== 'string') errors.notes = 'Observação deve ser texto.';
      else data.notes = input.notes.trim().slice(0, 300);
    }
    if (input.mediaId !== undefined) {
      if (input.mediaId === null || input.mediaId === '') data.mediaId = null;
      else if (!isNonEmptyString(input.mediaId)) errors.mediaId = 'Execução inválida.';
      else data.mediaId = input.mediaId;
    }
    if (input.order !== undefined) {
      if (!Number.isInteger(input.order)) errors.order = 'Ordem deve ser inteiro.';
      else data.order = input.order;
    }

    if (Object.keys(errors).length) throw ApiError.validation(errors);
    return data;
  }

  static defaults() {
    return { load: 0, rest: 60, notes: '', mediaId: null };
  }

  static fromRow(r) {
    return {
      id: r.id,
      workoutId: r.workout_id,
      name: r.name,
      sets: r.sets,
      reps: r.reps,
      load: Number(r.load) || 0,
      rest: r.rest,
      notes: r.notes ?? '',
      mediaId: r.media_id ?? null,
      media: r.media ? MediaModel.fromRow(r.media) : null,
      order: r.position,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  static toRow(d) {
    const map = { workoutId: 'workout_id', mediaId: 'media_id', order: 'position' };
    const row = {};
    for (const key of ['workoutId', 'name', 'sets', 'reps', 'load', 'rest', 'notes', 'mediaId', 'order']) {
      if (d[key] !== undefined) row[map[key] ?? key] = d[key];
    }
    return row;
  }
}
