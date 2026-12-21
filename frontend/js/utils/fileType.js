/**
 * Descobre o tipo REAL do arquivo pelos primeiros bytes ("assinatura"),
 * sem confiar na extensão. Retorna { ext, mime, kind } ou null se não for aceito.
 */
export async function detectFileType(file) {
  const buf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (buf.length < 12) return null;
  const ascii = (start, end) => String.fromCharCode(...buf.slice(start, end));

  if (ascii(0, 4) === 'GIF8') return { ext: 'gif', mime: 'image/gif', kind: 'image' };
  if (buf[0] === 0x89 && ascii(1, 4) === 'PNG') return { ext: 'png', mime: 'image/png', kind: 'image' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg', kind: 'image' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp', kind: 'image' };
  if (ascii(4, 8) === 'ftyp') return { ext: 'mp4', mime: 'video/mp4', kind: 'video' };
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { ext: 'webm', mime: 'video/webm', kind: 'video' };
  }
  return null;
}

export const ACCEPTED_FORMATS = 'GIF, MP4, WebM, PNG, JPG ou WebP';
