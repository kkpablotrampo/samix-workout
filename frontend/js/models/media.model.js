import { ApiError } from '../core/errors.js';
import { storage } from '../core/supabase.js';
import { isNonEmptyString } from './validators.js';

const MAX_TIPS = 8;

/**
 * Media = item da biblioteca de execuções (GIF, vídeo curto ou imagem).
 * App:   { id, name, tips[], mime, kind, size, path, url, createdAt }
 * Banco: media (o arquivo fica no Storage, bucket "media", em <path>)
 */
export class MediaModel {
  static validate(input, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || input.name !== undefined) {
      if (!isNonEmptyString(input.name)) errors.name = 'Nome é obrigatório.';
      else data.name = input.name.trim().slice(0, 80);
    }

    if (input.tips !== undefined) {
      // aceita lista ou texto com uma dica por linha
      const list = Array.isArray(input.tips) ? input.tips : String(input.tips ?? '').split(/\r?\n/);
      const tips = list.map((t) => String(t).trim()).filter(Boolean);
      if (tips.length > MAX_TIPS) errors.tips = `Máximo de ${MAX_TIPS} dicas.`;
      else data.tips = tips.map((t) => t.slice(0, 160));
    }

    if (Object.keys(errors).length) throw ApiError.validation(errors);
    return data;
  }

  static fromRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      tips: r.tips ?? [],
      mime: r.mime,
      kind: r.kind,
      size: Number(r.size) || 0,
      path: r.path,
      url: storage.publicUrl(r.path),
      createdAt: r.created_at,
    };
  }
}
