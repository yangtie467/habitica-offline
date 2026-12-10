// 只读数据提取器：加载厂商数据包，供调查脚本使用。
// 用法： const {content, t} = require('./_hv.js');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'source/vendor/shared.iife.js'), 'utf8');

const ctx = {
  console,
  process: { env: { NODE_ENV: 'production' } },
  structuredClone: (o) => {
    if (o instanceof Date) return new Date(o);
    if (Array.isArray(o)) return o.map((x) => ctx.structuredClone(x));
    if (o && typeof o === 'object') {
      const r = {};
      for (const k in o) r[k] = ctx.structuredClone(o[k]);
      return r;
    }
    return o;
  },
  Object, Array, JSON, Math, String, Number, Date, Boolean, Error, RegExp,
  Map, Set, Promise, parseInt, parseFloat, isNaN,
  encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout,
};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(code + '\n;globalThis.__HV=HV;', ctx);

const HV = ctx.__HV;
const content = HV.default.content;
const zh = JSON.parse(fs.readFileSync(path.join(root, 'source/vendor/locale-zh.json'), 'utf8'));

// 与游戏 core.js 保持一致：把 i18n 指向中文表，否则 text()/notes() 会报 stringNotFound
try { HV.i18n.strings = zh; } catch (e) { /* 忽略 */ }
try { HV.i18n.translations.zh = zh; } catch (e) { /* 忽略 */ }

/** 取中文文案；找不到就原样返回 key，便于发现缺失 */
function t(key, fallback) {
  if (!key) return fallback || '';
  const v = zh[key];
  return typeof v === 'string' ? v : (fallback !== undefined ? fallback : key);
}

module.exports = { HV, content, zh, t };
