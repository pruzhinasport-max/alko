// Собирает все тексты для озвучки: фразы (voice/phrases.json) + тосты из index.html.
// Результат: voice/texts.json — [{lang, sex, kind, text}]
import fs from 'node:fs';
const dir = new URL('.', import.meta.url).pathname;
const html = fs.readFileSync(dir + '../index.html', 'utf8');
const P = JSON.parse(fs.readFileSync(dir + 'phrases.json', 'utf8'));
const LANGS = ['ru', 'uk'];
// фирменные тосты: в index.html по порядку ru.toastsF, ru.toasts, uk.toastsF, uk.toasts (как в словаре L)
const firm = { ru: {}, uk: {} };
for (const lang of LANGS) {
  const start = html.indexOf(lang + ":{loc:'");
  if (start < 0) throw new Error('нет словаря ' + lang);
  const part = html.slice(start, start + 400000);
  for (const [key, sex] of [['toasts', 'm'], ['toastsF', 'f']]) {
    const m = part.match(new RegExp('[,{]' + key + ':(\\[[^\\]]*\\])'));
    if (!m) throw new Error('нет ' + key + ' для ' + lang);
    firm[lang][sex] = Function('return ' + m[1])();
  }
}
const toc = JSON.parse(html.match(/const TOC=(\{.*?\});\n/)[1].replace(/\\u003c/g, '<'));
const out = [], seen = new Set();
// Что реально произносит ElevenLabs v3: пьяная подача через теги (в приложении текст без тегов)
const tts = (sex, kind, t) => {
  let s = t.replace(/(^|[\s.…!])ик!\s*/gi, '$1[hiccups] ');
  if (kind === 'toast') { const i = s.search(/[.!?…]\s+\S/); if (i > 0) s = s.slice(0, i + 1) + ' [hiccups]' + s.slice(i + 1); }
  return (sex === 'm' ? '[drunk] ' : '[drunk] [giggles] ') + s;
};
const push = (lang, sex, kind, text) => {
  const k = lang + sex + text; if (!text || seen.has(k)) return; seen.add(k); out.push({ lang, sex, kind, text, tts: tts(sex, kind, text) });
};
for (const lang of LANGS) for (const sex of ['m', 'f']) {
  // фразы подходов не озвучиваем — голос только в тостах
  // for (const arr of Object.values(P[lang][sex])) for (const t of arr) push(lang, sex, 'phrase', t);
  for (const t of firm[lang][sex]) push(lang, sex, 'toast', t);
  for (const [, arr] of toc[lang]) for (const t of arr) push(lang, sex, 'toast', t);
}
fs.writeFileSync(dir + 'texts.json', JSON.stringify(out, null, 0));
const chars = k => out.filter(x => x.kind === k).reduce((n, x) => n + x.tts.length, 0);
console.log(`Текстов: ${out.length}. Символов: фразы ${chars('phrase')}, тосты ${chars('toast')}`);
