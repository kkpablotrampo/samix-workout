import { ApiError } from '../core/errors.js';
import { isHexColor, isNonEmptyString } from './validators.js';

export const WEEK_DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

/**
 * Workout = um treino da divisão (ex.: "Treino A - Inferiores").
 * App:   { id, name, focus, color, days[], order, createdAt, updatedAt }
 * Banco: workouts (order → position)
 */
export class WorkoutModel {
  static validate(input, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || input.name !== undefined) {
      if (!isNonEmptyString(input.name)) errors.name = 'Nome é obrigatório.';
      else data.name = input.name.trim().slice(0, 60);
    }
    if (input.focus !== undefined) {
      if (typeof input.focus !== 'string') errors.focus = 'Foco deve ser texto.';
      else data.focus = input.focus.trim().slice(0, 120);
    }
    if (input.color !== undefined) {
      if (!isHexColor(input.color)) errors.color = 'Cor deve estar no formato #RRGGBB.';
      else data.color = input.color;
    }
    if (input.days !== undefined) {
      if (!Array.isArray(input.days) || input.days.some((d) => !WEEK_DAYS.includes(d))) {
        errors.days = `Dias válidos: ${WEEK_DAYS.join(', ')}.`;
      } else data.days = [...new Set(input.days)];
    }
    if (input.order !== undefined) {
      if (!Number.isInteger(input.order)) errors.order = 'Ordem deve ser inteiro.';
      else data.order = input.order;
    }

    if (Object.keys(errors).length) throw ApiError.validation(errors);
    return data;
  }

  static defaults() {
    return { focus: '', color: '#ec4899', days: [] };
  }

  static fromRow(r) {
    return {
      id: r.id,
      name: r.name,
      focus: r.focus ?? '',
      color: r.color,
      days: r.days ?? [],
      order: r.position,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  static toRow(d) {
    const row = {};
    if (d.name !== undefined) row.name = d.name;
    if (d.focus !== undefined) row.focus = d.focus;
    if (d.color !== undefined) row.color = d.color;
    if (d.days !== undefined) row.days = d.days;
    if (d.order !== undefined) row.position = d.order;
    return row;
  }
}
