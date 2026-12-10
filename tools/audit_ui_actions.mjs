// 只读静态审计：比对界面渲染出的 data-act / data-gm 与事件处理分支。
// 用法：node tools/audit_ui_actions.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '..', 'source', 'src');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));

const rendered = new Map();
const handled = new Map();
const gmRendered = new Map();
const gmHandled = new Map();

function add(map, key, file) {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(file);
}

for (const file of files) {
  const src = fs.readFileSync(path.join(dir, file), 'utf8');
  for (const m of src.matchAll(/data-act=\s*["']([A-Za-z0-9_-]+)["']/g)) add(rendered, m[1], file);
  for (const m of src.matchAll(/\bact\s*===\s*["']([A-Za-z0-9_-]+)["']/g)) add(handled, m[1], file);
  for (const m of src.matchAll(/data-gm=\s*["']([A-Za-z0-9_-]+)["']/g)) add(gmRendered, m[1], file);
  for (const m of src.matchAll(/case\s+["']([A-Za-z0-9_-]+)["']/g)) add(gmHandled, m[1], file);
}

function dump(title, keys, map) {
  console.log('\n' + title + ':');
  if (!keys.length) return console.log('  (none)');
  for (const key of keys) console.log('  ' + key + '  <- ' + [...map.get(key)].join(', '));
}

const onlyRendered = [...rendered.keys()].filter(k => !handled.has(k)).sort();
const onlyHandled = [...handled.keys()].filter(k => !rendered.has(k)).sort();
const onlyGmRendered = [...gmRendered.keys()].filter(k => !gmHandled.has(k)).sort();
const onlyGmHandled = [...gmHandled.keys()].filter(k => !gmRendered.has(k)).sort();

console.log(`files=${files.length} rendered=${rendered.size} handled=${handled.size} gmRendered=${gmRendered.size} gmHandled=${gmHandled.size}`);
dump('RENDERED BUT NO HANDLER', onlyRendered, rendered);
dump('HANDLED BUT NEVER RENDERED (may be dynamic)', onlyHandled, handled);
dump('GM RENDERED BUT NO CASE', onlyGmRendered, gmRendered);
dump('GM CASE BUT NEVER RENDERED (may be dynamic)', onlyGmHandled, gmHandled);
