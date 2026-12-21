import { db, storage } from '../core/supabase.js';
import { MediaModel } from '../models/media.model.js';

/** Biblioteca de execuções: metadados na tabela "media" + arquivos no Storage. */
export const mediaRepository = {
  async findAllSorted() {
    const rows = await db.select('media', { select: '*', order: 'name.asc' });
    return rows.map(MediaModel.fromRow);
  },

  async findById(id) {
    const rows = await db.select('media', { select: '*', id: `eq.${id}` });
    return rows[0] ? MediaModel.fromRow(rows[0]) : null;
  },

  async create(row) {
    const [created] = await db.insert('media', row);
    return MediaModel.fromRow(created);
  },

  async update(id, data) {
    const rows = await db.update('media', { id: `eq.${id}` }, data);
    return rows[0] ? MediaModel.fromRow(rows[0]) : null;
  },

  /** Exclui o registro (os exercícios ficam sem execução: ON DELETE SET NULL no banco). */
  async delete(id) {
    const rows = await db.remove('media', { id: `eq.${id}` });
    return rows.length > 0;
  },

  saveFile: (path, file, mime) => storage.upload(path, file, mime),
  deleteFile: (path) => storage.remove([path]),
};
