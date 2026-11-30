/* Перевірка зв'язків між ES-модулями без браузера.
   Сайт вантажить src/js напряму (без збирача), тож помилка в імені імпорту чи шляху
   ламає всю сторінку лише в браузері. Скрипт ловить це заздалегідь (локально і в CI):
   - кожен відносний import веде на файл, що існує;
   - кожне іменоване ім'я в import { … } справді експортується цим файлом;
   - кожен <script type="module" src> у HTML-сторінках веде на файл, що існує.
   Запуск: npm run check */

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const errors = [];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : entry.name.endsWith('.js') ? [full] : [];
  });
}

const stripQuery = (spec) => spec.split('?')[0];
const rel = (file) => path.relative(root, file).replaceAll('\\', '/');

/** Імена, які експортує модуль */
function exportsOf(file) {
  const source = fs.readFileSync(file, 'utf8');
  const names = new Set();
  for (const m of source.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => names.add(s.split(/\s+as\s+/).pop()));
  }
  return names;
}

for (const file of walk(path.join(root, 'src/js'))) {
  const source = fs.readFileSync(file, 'utf8');
  for (const m of source.matchAll(/import\s+(?:\{([^}]*)\}\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
    const target = path.resolve(path.dirname(file), stripQuery(m[2]));
    if (!fs.existsSync(target)) {
      errors.push(`${rel(file)}: модуль «${m[2]}» не знайдено`);
      continue;
    }
    if (!m[1]) continue;
    const available = exportsOf(target);
    m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((spec) => {
      const name = spec.split(/\s+as\s+/)[0];
      if (!available.has(name)) errors.push(`${rel(file)}: «${name}» не експортується з ${rel(target)}`);
    });
  }
}

for (const page of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  for (const m of html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)) {
    if (!fs.existsSync(path.join(root, stripQuery(m[1])))) errors.push(`${page}: скрипт «${m[1]}» не знайдено`);
  }
}

if (errors.length) {
  console.error('Знайдено проблеми з модулями:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log('Модулі: усі імпорти й скрипти сторінок на місці.');
