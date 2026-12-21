// 重新打包单文件应用（相对路径，不依赖外部项目）
// 用法：在 source 目录执行  node build.mjs
// 输出：../index.html，素材位于 ../assets/（与 index.html 同级）
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const read = p => fs.readFileSync(path.join(here, p), 'utf8');

const zh = JSON.parse(read('vendor/locale-zh.json'));
const bundle = read('vendor/shared.iife.js');
const css = read('src/style.css');

// 素材清单：只列出真实存在的文件，界面据此决定用图片还是回退
const images = fs.readdirSync(path.join(root, 'assets/images')).sort();
const icons = fs.readdirSync(path.join(root, 'assets/icons')).sort();

// 模块顺序：素材层先于业务模块，业务模块依赖 App 全局对象
const files = ['core.js', 'gm-core.js', 'log.js', 'assets.js', 'tasks.js', 'character.js', 'shop.js', 'realgoods.js', 'quests.js', 'achievements.js', 'settings.js', 'storage-ui.js', 'teaching.js', 'flip-data.js', 'flip.js', 'game.js', 'gm.js', 'instrument.js', 'app.js'];
const js = files.map(f => '/* --- ' + f + ' --- */\n' + read(path.join('src', f))).join('\n');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/x-icon" href="assets/favicon.ico">
<title>习惯冒险 · 离线单机版</title>
<style>
${css}
</style>
</head>
<body>
<noscript><p style="padding:24px">需要启用 JavaScript 才能运行。</p></noscript>
<script>
window.process = window.process || { env: { NODE_ENV: 'production' } };
window.ZH_STRINGS = ${JSON.stringify(zh)};
window.ASSET_IMAGES = ${JSON.stringify(images)};
window.ASSET_ICONS = ${JSON.stringify(icons)};
</script>
<script>
${bundle}
</script>
<script>
${js}
</script>
</body>
</html>`;

const out = path.join(root, 'index.html');
fs.writeFileSync(out, html, 'utf8');
console.log('written', out, (Buffer.byteLength(html, 'utf8') / 1048576).toFixed(2) + ' MB', 'images', images.length, 'icons', icons.length);
