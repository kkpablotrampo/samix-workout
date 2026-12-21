/**
 * Atualiza o frontend/sw.js com a lista de arquivos do app e uma versão nova.
 * Uso: node tools/build-sw.mjs [versao]
 * (O GitHub Actions roda isto automaticamente a cada publicação.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend');
const version = (process.argv[2] || `local-${Date.now()}`).slice(0, 40);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(root)
  .map((f) => path.relative(root, f).split(path.sep).join('/'))
  .filter((f) => f !== 'sw.js' && !f.startsWith('.'))
  .sort();

const list = ['./', ...files];
const swPath = path.join(root, 'sw.js');
let sw = fs.readFileSync(swPath, 'utf8');
sw = sw.replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`);
sw = sw.replace(/^const PRECACHE = .*$/m, `const PRECACHE = ${JSON.stringify(list)};`);
fs.writeFileSync(swPath, sw);
console.log(`sw.js atualizado: versão ${version}, ${list.length} arquivos no cache.`);
