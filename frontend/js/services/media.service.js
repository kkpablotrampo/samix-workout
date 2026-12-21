import { config } from '../config.js';
import { ApiError } from '../core/errors.js';
import { MediaModel } from '../models/media.model.js';
import { mediaRepository } from '../repositories/media.repository.js';
import { exerciseRepository } from '../repositories/exercise.repository.js';
import { ACCEPTED_FORMATS, detectFileType } from '../utils/fileType.js';
import { newId } from '../utils/id.js';

/** Regras de negócio da biblioteca de execuções (somente admin). */
export const mediaService = {
  async list() {
    const [items, usage] = await Promise.all([mediaRepository.findAllSorted(), exerciseRepository.countByMedia()]);
    return items.map((m) => ({ ...m, usedBy: usage[m.id] ?? 0 }));
  },

  /**
   * Confere o formato pelos bytes, envia o arquivo ao Storage e registra na biblioteca.
   * Se o registro falhar, apaga o arquivo enviado (não deixa lixo).
   */
  async upload(file, { name, tips = '' } = {}) {
    if (!file?.size) throw ApiError.validation({ file: 'Nenhum arquivo enviado.' });
    if (file.size > config.MAX_UPLOAD_MB * 1024 * 1024) {
      throw ApiError.validation({ file: `Arquivo muito grande (máx. ${config.MAX_UPLOAD_MB} MB).` });
    }
    const type = await detectFileType(file);
    if (!type) throw ApiError.validation({ file: `Formato não suportado. Use ${ACCEPTED_FORMATS}.` });

    const data = MediaModel.validate({ name, tips });
    const id = newId();
    const path = `${id}.${type.ext}`;

    await mediaRepository.saveFile(path, file, type.mime);
    try {
      return await mediaRepository.create({
        id, name: data.name, tips: data.tips ?? [], path, mime: type.mime, kind: type.kind, size: file.size,
      });
    } catch (err) {
      await mediaRepository.deleteFile(path).catch(() => {});
      throw err;
    }
  },

  async update(id, input) {
    const data = MediaModel.validate(input, { partial: true });
    const updated = await mediaRepository.update(id, data);
    if (!updated) throw ApiError.notFound('Execução');
    return updated;
  },

  /** Exclui da biblioteca (desvincula dos exercícios) e apaga o arquivo. */
  async remove(id) {
    const media = await mediaRepository.findById(id);
    if (!media) throw ApiError.notFound('Execução');
    await mediaRepository.delete(id);
    await mediaRepository.deleteFile(media.path).catch(() => {});
  },
};
